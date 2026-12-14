import { afterEach, describe, expect, it, vi } from "vitest";
import type { RepoRef } from "../../types";
import {
  fetchRepositoryTimeline,
  GitHubApiError,
  parseRepoInput,
} from "../githubClient";

const capture = (input: string): GitHubApiError => {
  try {
    parseRepoInput(input);
  } catch (error) {
    if (error instanceof GitHubApiError) return error;
    throw error;
  }
  throw new Error(`Expected a parse failure for ${JSON.stringify(input)}`);
};

describe("parseRepoInput", () => {
  it("accepts an owner/repo slug", () => {
    expect(parseRepoInput("vercel/next.js")).toEqual({
      owner: "vercel",
      repo: "next.js",
      slug: "vercel/next.js",
    });
  });

  it("accepts a full GitHub URL", () => {
    expect(parseRepoInput("https://github.com/facebook/react").slug).toBe(
      "facebook/react",
    );
  });

  it("strips www, trailing slashes and a .git suffix", () => {
    expect(
      parseRepoInput("http://www.github.com/rust-lang/rust.git/").slug,
    ).toBe("rust-lang/rust");
  });

  it("accepts an ssh remote", () => {
    expect(parseRepoInput("git@github.com:owner/repo.git").slug).toBe(
      "owner/repo",
    );
  });

  it("drops query strings and fragments", () => {
    expect(
      parseRepoInput("https://github.com/owner/repo?tab=readme#install").slug,
    ).toBe("owner/repo");
  });

  it("ignores deep paths after the repository name", () => {
    expect(parseRepoInput("github.com/owner/repo/tree/main/src").slug).toBe(
      "owner/repo",
    );
  });

  it("trims surrounding whitespace", () => {
    expect(parseRepoInput("  owner/repo  ").slug).toBe("owner/repo");
  });

  it("rejects empty input", () => {
    const error = capture("   ");
    expect(error.code).toBe("invalid-input");
    expect(error.message).toMatch(/owner\/repo/);
  });

  it("rejects a name without an owner", () => {
    expect(capture("next.js").code).toBe("invalid-input");
  });

  it("rejects an owner that starts with a hyphen", () => {
    expect(capture("-owner/repo").code).toBe("invalid-input");
  });

  it("rejects a repository name with a space", () => {
    expect(capture("owner/re po").code).toBe("invalid-input");
  });
});

const ref: RepoRef = { owner: "acme", repo: "widgets", slug: "acme/widgets" };

const json = (
  body: unknown,
  init: { status?: number; headers?: Record<string, string> } = {},
): Response =>
  new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers: { "content-type": "application/json", ...(init.headers ?? {}) },
  });

const listItem = (sha: string) => ({
  sha,
  commit: {
    message: `Change ${sha}\n\nLonger description`,
    author: { name: "Sample Author", date: "2024-05-01T10:00:00Z" },
  },
});

const detailBody = (
  sha: string,
  files: Array<{ filename: string; additions: number; deletions: number }> = [],
) => ({
  sha,
  commit: {
    message: `Change ${sha}`,
    author: { name: "Sample Author", date: "2024-05-01T10:00:00Z" },
  },
  files,
});

const rejection = async (promise: Promise<unknown>): Promise<GitHubApiError> => {
  try {
    await promise;
  } catch (error) {
    if (error instanceof GitHubApiError) return error;
    throw error;
  }
  throw new Error("Expected the request to fail");
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchRepositoryTimeline errors", () => {
  it("reports a rate limit from a 403 with zero remaining", async () => {
    const reset = Math.floor(Date.now() / 1000) + 600;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json({ message: "API rate limit exceeded" }, {
          status: 403,
          headers: {
            "x-ratelimit-remaining": "0",
            "x-ratelimit-reset": String(reset),
          },
        }),
      ),
    );

    const error = await rejection(fetchRepositoryTimeline(ref));
    expect(error.code).toBe("rate-limit");
    expect(error.status).toBe(403);
    expect(error.remaining).toBe(0);
    expect(error.resetAt).toBe(reset * 1000);
    expect(error.message).toMatch(/request limit is reached/);
    expect(error.message).toMatch(/10 minutes/);
  });

  it("treats a 429 as a rate limit", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json({ message: "Too many requests" }, {
          status: 429,
          headers: { "retry-after": "60" },
        }),
      ),
    );

    const error = await rejection(fetchRepositoryTimeline(ref));
    expect(error.code).toBe("rate-limit");
    expect(error.status).toBe(429);
    expect(error.message).toMatch(/request limit is reached/);
  });

  it("reports a missing repository as not-found", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ message: "Not Found" }, { status: 404 })),
    );

    const error = await rejection(fetchRepositoryTimeline(ref));
    expect(error.code).toBe("not-found");
    expect(error.status).toBe(404);
    expect(error.message).toContain("acme/widgets");
  });
});

describe("fetchRepositoryTimeline results", () => {
  it("keeps metadata when one diff request fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("per_page=100")) {
          return json([listItem("aaa"), listItem("bbb")]);
        }
        if (url.endsWith("/commits/aaa")) {
          return json(
            detailBody("aaa", [
              { filename: "src/a.ts", additions: 3, deletions: 1 },
            ]),
          );
        }
        return json({ message: "server error" }, { status: 500 });
      }),
    );

    const result = await fetchRepositoryTimeline(ref);
    expect(result.commits).toHaveLength(2);
    expect(result.commits[0].sha).toBe("aaa");
    expect(result.commits[0].files).toHaveLength(1);
    expect(result.commits[1].sha).toBe("bbb");
    expect(result.commits[1].files).toEqual([]);
    expect(result.warning).toBe(
      "1 commit detail request failed. Those commits appear with metadata only.",
    );
    expect(result.truncated).toBe(false);
    expect(result.listedCount).toBe(2);
  });

  it("reports truncation, the listed count and the diff budget", async () => {
    const pageOne = Array.from({ length: 100 }, (_, item) =>
      listItem(`p1-${item}`),
    );
    const pageTwo = Array.from({ length: 5 }, (_, item) =>
      listItem(`p2-${item}`),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith("&page=1")) {
          return json(pageOne, {
            headers: { "x-ratelimit-remaining": "4999" },
          });
        }
        if (url.endsWith("&page=2")) return json(pageTwo);
        const sha = url.split("/").pop() ?? "";
        return json(detailBody(sha));
      }),
    );

    const result = await fetchRepositoryTimeline(ref, { maxDetails: 10 });
    expect(result.listedCount).toBe(105);
    expect(result.commits).toHaveLength(10);
    expect(result.truncated).toBe(true);
    expect(result.detailBudget).toBe(10);
    expect(result.rateRemaining).toBe(4999);
    expect(result.warning).toBeUndefined();
    expect(result.ref.slug).toBe("acme/widgets");
  });
});
