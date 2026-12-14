import { describe, expect, it } from "vitest";
import type { CommitFile, RawCommitInput } from "../../types";
import {
  buildArchitecture,
  detectTurningPoints,
  inferStructuralTag,
  median,
  normalizeTimeline,
  summarizeRepository,
} from "../timelineAnalyzer";

const DAY = 86_400_000;
const START = 1_700_000_000_000;

const makeRaw = (
  sha: string,
  timestamp: number,
  files: CommitFile[] = [],
  subject = "Tune runtime",
): RawCommitInput => ({ sha, subject, timestamp, files, source: "sample" });

const quiet = (sha: string, timestamp: number): RawCommitInput =>
  makeRaw(sha, timestamp, [
    { path: "packages/runtime/src/loop.ts", additions: 8, deletions: 0 },
  ]);

const broad = (sha: string, timestamp: number): RawCommitInput =>
  makeRaw(
    sha,
    timestamp,
    [
      { path: "src/compiler/parse.ts", additions: 180, deletions: 20 },
      { path: "lib/router/match.ts", additions: 210, deletions: 30 },
      { path: "tests/compiler/parse.test.ts", additions: 200, deletions: 0 },
      { path: "docs/architecture.md", additions: 40, deletions: 2 },
      { path: "package.json", additions: 20, deletions: 12 },
      { path: "schema/events.sql", additions: 30, deletions: 0 },
    ],
    "Rework build and dependency contracts",
  );

const history = (): RawCommitInput[] => {
  const commits: RawCommitInput[] = [];
  for (let day = 0; day < 21; day += 1) {
    const timestamp = START + day * DAY;
    commits.push(
      day === 9 || day === 20 ? broad(`b${day}`, timestamp) : quiet(`q${day}`, timestamp),
    );
  }
  return commits;
};

describe("normalizeTimeline", () => {
  it("returns an empty timeline for no commits", () => {
    expect(normalizeTimeline([])).toEqual([]);
  });

  it("orders commits by timestamp and reindexes them", () => {
    const timeline = normalizeTimeline([
      makeRaw("c", START + 2 * DAY),
      makeRaw("a", START),
      makeRaw("b", START + DAY),
    ]);
    expect(timeline.map((commit) => commit.sha)).toEqual(["a", "b", "c"]);
    expect(timeline.map((commit) => commit.index)).toEqual([0, 1, 2]);
  });

  it("keeps the first copy of a duplicate sha", () => {
    const timeline = normalizeTimeline([
      makeRaw("same", START, [], "First version"),
      makeRaw("same", START, [], "Second version"),
    ]);
    expect(timeline).toHaveLength(1);
    expect(timeline[0].subject).toBe("First version");
  });

  it("sorts commits without a readable timestamp first", () => {
    const timeline = normalizeTimeline([
      makeRaw("later", START + DAY),
      makeRaw("broken", Number.NaN),
    ]);
    expect(timeline[0].sha).toBe("broken");
    expect(timeline[0].timestamp).toBe(0);
  });

  it("aggregates additions, deletions and churn", () => {
    const timeline = normalizeTimeline([
      makeRaw("c0", START, [
        { path: "src/a.ts", additions: 10, deletions: 2 },
        { path: "src/b.ts", additions: 4, deletions: 6 },
      ]),
    ]);
    expect(timeline[0].additions).toBe(14);
    expect(timeline[0].deletions).toBe(8);
    expect(timeline[0].churn).toBe(22);
    expect(timeline[0].breadth).toBe(1);
    expect(timeline[0].shortSha).toBe("c0");
  });

  it("clamps negative counts and defaults a missing message", () => {
    const timeline = normalizeTimeline([
      {
        sha: "c0",
        subject: "   ",
        timestamp: START,
        files: [{ path: "src/a.ts", additions: -5, deletions: Number.NaN }],
      },
    ]);
    expect(timeline[0].additions).toBe(0);
    expect(timeline[0].deletions).toBe(0);
    expect(timeline[0].subject).toBe("Untitled change");
    expect(timeline[0].source).toBe("sample");
  });

  it("records new modules only on the commit that introduces them", () => {
    const timeline = normalizeTimeline([
      makeRaw("c0", START, [{ path: "src/a.ts", additions: 1, deletions: 0 }]),
      makeRaw("c1", START + DAY, [
        { path: "src/a.ts", additions: 1, deletions: 0 },
        { path: "lib/b.ts", additions: 2, deletions: 0 },
      ]),
      makeRaw("c2", START + 2 * DAY, [
        { path: "lib/b.ts", additions: 1, deletions: 1 },
      ]),
    ]);
    expect(timeline[0].newModules).toEqual(["src"]);
    expect(timeline[1].newModules).toEqual(["lib"]);
    expect(timeline[2].newModules).toEqual([]);
  });
});

describe("inferStructuralTag", () => {
  it("tags a test-only change as tests", () => {
    expect(
      inferStructuralTag(
        [{ path: "tests/unit/parser.test.ts", additions: 20, deletions: 0 }],
        "Tune runtime",
      ),
    ).toBe("tests");
  });

  it("tags a manifest change as config-deps", () => {
    expect(
      inferStructuralTag(
        [{ path: "package.json", additions: 4, deletions: 1 }],
        "Tune runtime",
      ),
    ).toBe("config-deps");
  });

  it("tags a documentation-only change as docs-chore", () => {
    expect(
      inferStructuralTag(
        [
          { path: "docs/architecture.md", additions: 30, deletions: 0 },
          { path: "README.md", additions: 6, deletions: 0 },
        ],
        "Tune runtime",
      ),
    ).toBe("docs-chore");
  });

  it("tags a deletion-heavy multi-module change as refactor", () => {
    expect(
      inferStructuralTag(
        [
          { path: "src/a.ts", additions: 10, deletions: 60 },
          { path: "lib/b.ts", additions: 5, deletions: 40 },
        ],
        "Clean up",
      ),
    ).toBe("refactor");
  });

  it("falls back to feature for a plain addition", () => {
    expect(
      inferStructuralTag(
        [{ path: "src/a.ts", additions: 30, deletions: 0 }],
        "Add streaming export",
      ),
    ).toBe("feature");
  });
});

describe("detectTurningPoints", () => {
  it("returns nothing for an empty timeline", () => {
    expect(detectTurningPoints([])).toEqual([]);
  });

  it("finds structural inflections above the default threshold", () => {
    const timeline = normalizeTimeline(history());
    const points = detectTurningPoints(timeline);
    expect(points.length).toBeGreaterThan(0);
    expect(points.map((point) => point.sha)).toContain("b9");
    for (const point of points) {
      expect(point.score).toBeGreaterThanOrEqual(0.44);
      expect(point.reasons.length).toBeGreaterThan(0);
    }
  });

  it("returns points in timeline order with suppression windows", () => {
    const timeline = normalizeTimeline(history());
    const points = detectTurningPoints(timeline);
    const indices = points.map((point) => point.index);
    expect([...indices].sort((a, b) => a - b)).toEqual(indices);
    for (let cursor = 0; cursor < indices.length; cursor += 1) {
      for (let other = cursor + 1; other < indices.length; other += 1) {
        expect(Math.abs(indices[cursor] - indices[other])).toBeGreaterThan(3);
      }
    }
  });

  it("is deterministic for the same timeline", () => {
    const timeline = normalizeTimeline(history());
    expect(JSON.stringify(detectTurningPoints(timeline))).toBe(
      JSON.stringify(detectTurningPoints(timeline)),
    );
  });

  it("honours the maxPoints cap", () => {
    const timeline = normalizeTimeline(history());
    expect(detectTurningPoints(timeline).length).toBe(2);
    expect(detectTurningPoints(timeline, { maxPoints: 1 })).toHaveLength(1);
  });

  it("honours a raised threshold", () => {
    const timeline = normalizeTimeline(history());
    expect(detectTurningPoints(timeline, { threshold: 1.01 })).toEqual([]);
  });
});

describe("buildArchitecture", () => {
  const timeline = normalizeTimeline([
    makeRaw("c0", START, [
      { path: "src/a.ts", additions: 10, deletions: 2 },
      { path: "src/b.ts", additions: 4, deletions: 0 },
    ]),
    makeRaw("c1", START + DAY, [
      { path: "src/a.ts", additions: 5, deletions: 5 },
      { path: "lib/c.ts", additions: 8, deletions: 0 },
    ]),
  ]);

  it("accumulates churn per file and per module", () => {
    const model = buildArchitecture(timeline, 1);
    expect(model.totalFiles).toBe(3);
    expect(model.totalModules).toBe(2);
    expect(model.maxFileChurn).toBe(22);
    expect(model.modules.map((module) => module.name)).toEqual(["src", "lib"]);
    const source = model.modules[0];
    const file = source.files.find((entry) => entry.path === "src/a.ts");
    expect(file?.churn).toBe(22);
    expect(file?.touches).toBe(2);
  });

  it("marks the files at the playhead and heats the recent window", () => {
    const model = buildArchitecture(timeline, 1, 2);
    const files = model.modules.flatMap((module) => module.files);
    const active = files.filter((file) => file.active).map((file) => file.path);
    expect(active.sort()).toEqual(["lib/c.ts", "src/a.ts"]);
    const current = files.find((file) => file.path === "src/a.ts");
    expect(current?.heat).toBe(1);
  });

  it("leaves later files cold when the playhead is earlier", () => {
    const model = buildArchitecture(timeline, 0);
    const later = model.modules
      .flatMap((module) => module.files)
      .find((file) => file.path === "lib/c.ts");
    expect(later?.active).toBe(false);
    expect(later?.heat).toBe(0);
  });
});

describe("summarizeRepository", () => {
  it("returns zeros for an empty timeline", () => {
    expect(summarizeRepository([])).toEqual({
      commits: 0,
      files: 0,
      modules: 0,
      additions: 0,
      deletions: 0,
      spanDays: 0,
    });
  });

  it("counts commits, files, modules and line totals", () => {
    const timeline = normalizeTimeline([
      makeRaw("c0", START, [
        { path: "src/a.ts", additions: 10, deletions: 2 },
        { path: "src/b.ts", additions: 4, deletions: 0 },
      ]),
      makeRaw("c1", START + 2 * DAY, [
        { path: "src/a.ts", additions: 5, deletions: 5 },
      ]),
    ]);
    expect(summarizeRepository(timeline)).toEqual({
      commits: 2,
      files: 2,
      modules: 1,
      additions: 19,
      deletions: 7,
      spanDays: 2,
    });
  });
});

describe("median", () => {
  it("handles empty, odd and even inputs", () => {
    expect(median([])).toBe(0);
    expect(median([5])).toBe(5);
    expect(median([9, 1, 5])).toBe(5);
    expect(median([1, 2, 3, 4])).toBe(2.5);
  });
});
