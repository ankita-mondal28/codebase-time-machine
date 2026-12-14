import type { CommitFile, FetchResult, RawCommitInput, RepoRef } from "../types";

const API_BASE = "https://api.github.com";
const MAX_LISTED_DEFAULT = 200;
const MAX_DETAILS_DEFAULT = 48;
const DETAIL_CONCURRENCY_DEFAULT = 6;
const MAX_DETAILS_HARD_CAP = 80;

export type GitHubErrorCode =
  | "invalid-input"
  | "not-found"
  | "rate-limit"
  | "unauthorized"
  | "network"
  | "unknown";

export class GitHubApiError extends Error {
  readonly code: GitHubErrorCode;
  readonly status?: number;
  readonly resetAt?: number;
  readonly remaining?: number;

  constructor(
    code: GitHubErrorCode,
    message: string,
    details: { status?: number; resetAt?: number; remaining?: number } = {},
  ) {
    super(message);
    this.name = "GitHubApiError";
    this.code = code;
    this.status = details.status;
    this.resetAt = details.resetAt;
    this.remaining = details.remaining;
  }
}

const OWNER_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const REPO_PATTERN = /^[A-Za-z0-9._-]{1,100}$/;

export const parseRepoInput = (input: string): RepoRef => {
  const raw = (input ?? "").trim();
  if (!raw) {
    throw new GitHubApiError(
      "invalid-input",
      "Enter a repository as owner/repo or paste its GitHub URL.",
    );
  }

  let candidate = raw;
  candidate = candidate.replace(/^git@github\.com:/i, "");
  candidate = candidate.replace(/^(https?:\/\/)?(www\.)?github\.com\//i, "");
  candidate = candidate.replace(/^\/+/, "");
  candidate = candidate.replace(/[?#].*$/, "");
  candidate = candidate.replace(/\/+$/, "");
  candidate = candidate.replace(/\.git$/i, "");

  const segments = candidate.split("/").filter(Boolean);
  if (segments.length < 2) {
    throw new GitHubApiError(
      "invalid-input",
      "A repository needs an owner and a name, for example vercel/next.js.",
    );
  }

  const [owner, repo] = segments;
  if (!OWNER_PATTERN.test(owner)) {
    throw new GitHubApiError(
      "invalid-input",
      `"${owner}" is not a valid GitHub owner name.`,
    );
  }
  if (!REPO_PATTERN.test(repo)) {
    throw new GitHubApiError(
      "invalid-input",
      `"${repo}" is not a valid GitHub repository name.`,
    );
  }

  return { owner, repo, slug: `${owner}/${repo}` };
};

const readRateLimit = (
  response: Response,
): { remaining?: number; resetAt?: number } => {
  const remainingHeader = response.headers.get("x-ratelimit-remaining");
  const resetHeader = response.headers.get("x-ratelimit-reset");
  const remaining =
    remainingHeader !== null && remainingHeader.trim() !== ""
      ? Number(remainingHeader)
      : undefined;
  const resetSeconds =
    resetHeader !== null && resetHeader.trim() !== ""
      ? Number(resetHeader)
      : undefined;
  return {
    remaining: Number.isFinite(remaining) ? remaining : undefined,
    resetAt: Number.isFinite(resetSeconds)
      ? (resetSeconds as number) * 1000
      : undefined,
  };
};

const isRateLimitResponse = (
  response: Response,
  rate: { remaining?: number },
): boolean => {
  if (response.status === 429) return true;
  if (response.status !== 403) return false;
  return rate.remaining === 0 || response.headers.get("retry-after") !== null;
};

const requestHeaders = (token?: string): HeadersInit => {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token && token.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
};

interface ApiCommitListItem {
  sha?: string;
  commit?: {
    message?: string;
    author?: { name?: string; date?: string } | null;
  };
}

interface ApiCommitDetail extends ApiCommitListItem {
  stats?: { additions?: number; deletions?: number };
  files?: Array<{
    filename?: string;
    additions?: number;
    deletions?: number;
    status?: string;
  }>;
}

const toTimestamp = (date?: string): number => {
  if (!date) return 0;
  const parsed = Date.parse(date);
  return Number.isFinite(parsed) ? parsed : 0;
};

const toSubject = (message?: string): string => {
  const line = (message ?? "").split("\n")[0].trim();
  return line || "Untitled change";
};

const toFiles = (files: ApiCommitDetail["files"]): CommitFile[] =>
  (files ?? []).map((file) => ({
    path: file.filename ?? "(unknown path)",
    additions: typeof file.additions === "number" ? file.additions : 0,
    deletions: typeof file.deletions === "number" ? file.deletions : 0,
  }));

const formatReset = (resetAt?: number): string => {
  if (!resetAt) return "shortly";
  const minutes = Math.max(1, Math.ceil((resetAt - Date.now()) / 60_000));
  return `${minutes} minute${minutes === 1 ? "" : "s"}`;
};

const handleFailure = async (
  response: Response,
  ref: RepoRef,
  token?: string,
): Promise<never> => {
  const rate = readRateLimit(response);
  if (isRateLimitResponse(response, rate)) {
    throw new GitHubApiError(
      "rate-limit",
      `GitHub's request limit is reached for this network. Access returns in about ${formatReset(rate.resetAt)}.`,
      { status: response.status, ...rate },
    );
  }
  if (response.status === 404) {
    throw new GitHubApiError(
      "not-found",
      `GitHub has no public repository at ${ref.slug}. Check the spelling, or the repository may be private.`,
      { status: response.status, ...rate },
    );
  }
  if (response.status === 401) {
    throw new GitHubApiError(
      "unauthorized",
      "GitHub did not accept the token. Remove it or paste a valid read-only token.",
      { status: response.status, ...rate },
    );
  }
  if (response.status === 403) {
    throw new GitHubApiError(
      "unauthorized",
      token
        ? "GitHub refused this request for the supplied token."
        : "GitHub refused this request. A read-only token usually lifts this limit.",
      { status: response.status, ...rate },
    );
  }
  throw new GitHubApiError(
    "unknown",
    `GitHub answered with status ${response.status}. Try again or use an offline sample.`,
    { status: response.status, ...rate },
  );
};

const requestJson = async <T,>(
  url: string,
  ref: RepoRef,
  token?: string,
): Promise<{ data: T; rate: { remaining?: number; resetAt?: number } }> => {
  let response: Response;
  try {
    response = await fetch(url, { headers: requestHeaders(token) });
  } catch {
    throw new GitHubApiError(
      "network",
      "The network request failed. GitHub may be unreachable, or your connection dropped. Offline samples still work.",
    );
  }

  const rate = readRateLimit(response);
  if (!response.ok) {
    await handleFailure(response, ref, token);
  }
  let data: T;
  try {
    data = (await response.json()) as T;
  } catch {
    throw new GitHubApiError(
      "unknown",
      "GitHub sent a response that could not be read. Try again.",
      { status: response.status, ...rate },
    );
  }
  return { data, rate };
};

export interface FetchOptions {
  token?: string;
  maxListed?: number;
  maxDetails?: number;
  concurrency?: number;
}

export const fetchRepositoryTimeline = async (
  ref: RepoRef,
  options: FetchOptions = {},
): Promise<FetchResult> => {
  const maxListed = Math.max(1, Math.min(300, options.maxListed ?? MAX_LISTED_DEFAULT));
  const maxDetails = Math.max(
    1,
    Math.min(MAX_DETAILS_HARD_CAP, options.maxDetails ?? MAX_DETAILS_DEFAULT),
  );
  const concurrency = Math.max(
    1,
    Math.min(10, options.concurrency ?? DETAIL_CONCURRENCY_DEFAULT),
  );

  const listUrl = (page: number): string =>
    `${API_BASE}/repos/${encodeURIComponent(ref.owner)}/${encodeURIComponent(
      ref.repo,
    )}/commits?per_page=100&page=${page}`;

  const listed: ApiCommitListItem[] = [];
  let rateRemaining: number | undefined;
  let resetAt: number | undefined;

  for (let page = 1; page <= 3; page += 1) {
    const { data, rate } = await requestJson<ApiCommitListItem[]>(
      listUrl(page),
      ref,
      options.token,
    );
    rateRemaining = rate.remaining ?? rateRemaining;
    resetAt = rate.resetAt ?? resetAt;
    if (!Array.isArray(data)) {
      throw new GitHubApiError(
        "unknown",
        "GitHub returned an unexpected commit list. Try another repository.",
      );
    }
    listed.push(...data);
    if (data.length < 100 || listed.length >= maxListed) break;
  }

  const unique: ApiCommitListItem[] = [];
  const seen = new Set<string>();
  for (const item of listed) {
    if (!item.sha || seen.has(item.sha)) continue;
    seen.add(item.sha);
    unique.push(item);
    if (unique.length >= maxListed) break;
  }

  if (unique.length === 0) {
    throw new GitHubApiError(
      "not-found",
      `${ref.slug} has no public commits on its default branch yet.`,
    );
  }

  const selected = unique.slice(0, maxDetails);
  const commits: RawCommitInput[] = new Array(selected.length);
  let metadataOnly = 0;
  let rateLimitError: GitHubApiError | undefined;
  let cursor = 0;

  const metadataCommit = (item: ApiCommitListItem): RawCommitInput => ({
    sha: item.sha ?? "",
    subject: toSubject(item.commit?.message),
    timestamp: toTimestamp(item.commit?.author?.date),
    author: item.commit?.author?.name,
    files: [],
    source: "github",
  });

  const worker = async (): Promise<void> => {
    while (cursor < selected.length) {
      const position = cursor;
      cursor += 1;
      const item = selected[position];
      if (!item.sha) continue;
      if (rateLimitError) {
        metadataOnly += 1;
        commits[position] = metadataCommit(item);
        continue;
      }
      try {
        const { data, rate } = await requestJson<ApiCommitDetail>(
          `${API_BASE}/repos/${encodeURIComponent(ref.owner)}/${encodeURIComponent(
            ref.repo,
          )}/commits/${encodeURIComponent(item.sha)}`,
          ref,
          options.token,
        );
        rateRemaining = rate.remaining ?? rateRemaining;
        resetAt = rate.resetAt ?? resetAt;
        commits[position] = {
          sha: data.sha ?? item.sha,
          subject: toSubject(data.commit?.message ?? item.commit?.message),
          timestamp: toTimestamp(
            data.commit?.author?.date ?? item.commit?.author?.date,
          ),
          author: data.commit?.author?.name ?? item.commit?.author?.name,
          files: toFiles(data.files),
          source: "github",
        };
      } catch (error) {
        metadataOnly += 1;
        if (error instanceof GitHubApiError && error.code === "rate-limit") {
          rateLimitError = error;
          resetAt = error.resetAt ?? resetAt;
          rateRemaining = 0;
        }
        if (error instanceof GitHubApiError && error.code === "not-found") {
          throw error;
        }
        commits[position] = metadataCommit(item);
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, selected.length) }, () => worker()),
  );

  const resolved = commits.filter((commit): commit is RawCommitInput => Boolean(commit));
  if (resolved.length === 0) {
    throw (
      rateLimitError ??
      new GitHubApiError(
        "unknown",
        "No commit details could be loaded for this repository.",
      )
    );
  }

  let warning: string | undefined;
  if (rateLimitError) {
    warning = `The request limit stopped ${metadataOnly} file-diff lookup${metadataOnly === 1 ? "" : "s"}. The timeline uses commit metadata for those points. Resets in about ${formatReset(resetAt)}.`;
  } else if (metadataOnly > 0) {
    warning = `${metadataOnly} commit detail request${metadataOnly === 1 ? "" : "s"} failed. Those commits appear with metadata only.`;
  }

  return {
    ref,
    commits: resolved,
    truncated: unique.length > maxDetails || listed.length >= maxListed,
    listedCount: unique.length,
    detailBudget: selected.length,
    rateRemaining,
    resetAt,
    warning,
  };
};
