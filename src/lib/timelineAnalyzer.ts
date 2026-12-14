import type {
  CommitFile,
  RawCommitInput,
  StructuralTag,
  TimelineCommit,
  TurningPoint,
  TurningSignals,
} from "../types";

const HOUR = 3_600_000;
const BURST_WINDOW_MS = 72 * HOUR;
const ROOT_MODULE = "(root)";

const TEST_PATH = /(^|\/)(__tests__|tests?|spec|e2e|cypress|fixtures)\//i;
const TEST_FILE = /\.(test|spec)\.[cm]?[jt]sx?$/i;
const DOC_PATH = /(^|\/)(docs?|documentation|examples?)\//i;
const DOC_FILE = /\.(md|mdx|rst|txt)$/i;
const SCHEMA_PATH = /(^|\/)(schema|schemas|migrations?|db)\//i;
const CONFIG_PATH =
  /(^|\/)(\.github\/workflows|config|configs|scripts|build|tooling)\//i;
const CONFIG_FILE =
  /(^|\/)(package\.json|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|tsconfig[^/]*\.json|jsconfig[^/]*\.json|vite\.config\.[cm]?[jt]s|rollup\.config\.[cm]?[jt]s|webpack\.config\.[cm]?[jt]s|vitest\.config\.[cm]?[jt]s|jest\.config\.[cm]?[jt]s|turbo\.json|nx\.json|lerna\.json|Cargo\.toml|go\.mod|go\.sum|pyproject\.toml|requirements[^/]*\.txt|Pipfile|Dockerfile|docker-compose[^/]*\.ya?ml|Makefile|\.[a-z]+rc(\.[a-z]+)?|[^/]+\.(config|conf)\.[cm]?[jt]s)$/i;
const MANIFEST_FILE =
  /(^|\/)(package\.json|tsconfig[^/]*\.json|vite\.config\.[cm]?[jt]s|pyproject\.toml|Cargo\.toml|go\.mod|schema\.(prisma|sql)|turbo\.json)$/i;

const REFACTOR_WORD =
  /\b(refactor|restructure|consolidat|extract|rename|relocate|move|dedup|simplif|split|inlin|reorganis|reorganiz)/i;
const TEST_WORD = /\b(test|tests|testing|spec|coverage|assert|fixture|harness)\b/i;
const CONFIG_WORD =
  /\b(bump|upgrade|dependenc|deps|config|build|toolchain|pipeline|ci|lint|format|workflow|migrat|schema)\b/i;
const DOCS_WORD = /\b(docs?|readme|changelog|typo|comment|housekeeping|chore|licen[cs]e)\b/i;
const FEATURE_WORD =
  /\b(add|adds|added|implement|introduce|support|create|build|enable|expose|allow|new)\b/i;

export const clamp01 = (value: number): number =>
  Math.max(0, Math.min(1, value));

export const median = (values: number[]): number => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
};

export const moduleOf = (path: string): string => {
  const clean = path.replace(/^\.?\//, "");
  const segments = clean.split("/").filter(Boolean);
  if (segments.length <= 1) return ROOT_MODULE;
  return segments[0];
};

const isTestFile = (path: string): boolean =>
  TEST_PATH.test(path) || TEST_FILE.test(path);
const isDocsFile = (path: string): boolean =>
  DOC_PATH.test(path) || DOC_FILE.test(path);
const isConfigFile = (path: string): boolean =>
  CONFIG_FILE.test(path) || CONFIG_PATH.test(path);
const isManifestFile = (path: string): boolean => MANIFEST_FILE.test(path);
const isSchemaFile = (path: string): boolean =>
  SCHEMA_PATH.test(path) || /\.(sql|prisma|graphql|avsc)$/i.test(path);

export const inferStructuralTag = (
  files: CommitFile[],
  subject: string,
): StructuralTag => {
  const paths = files.map((file) => file.path);
  const total = Math.max(1, paths.length);
  const tests = paths.filter(isTestFile).length;
  const config = paths.filter((path) => isConfigFile(path) && !isTestFile(path))
    .length;
  const docs = paths.filter((path) => isDocsFile(path)).length;
  const churn = files.reduce(
    (sum, file) =>
      sum + Math.abs(file.additions) + Math.abs(file.deletions),
    0,
  );
  const additions = files.reduce((sum, file) => sum + file.additions, 0);
  const deletions = files.reduce((sum, file) => sum + file.deletions, 0);
  const modules = new Set(paths.map(moduleOf));

  if (tests / total >= 0.5) return "tests";
  if (config / total >= 0.4 || paths.some(isManifestFile)) return "config-deps";
  if (docs / total >= 0.6 && churn < 80) return "docs-chore";
  if (
    REFACTOR_WORD.test(subject) ||
    (deletions > additions * 1.15 && modules.size >= 2)
  ) {
    return "refactor";
  }
  if (DOCS_WORD.test(subject)) return "docs-chore";
  if (TEST_WORD.test(subject)) return "tests";
  if (CONFIG_WORD.test(subject)) return "config-deps";
  if (FEATURE_WORD.test(subject)) return "feature";
  return files.length === 0 ? "docs-chore" : "feature";
};

const safeFiles = (files: CommitFile[] | undefined): CommitFile[] =>
  (files ?? []).map((file) => ({
    path: file.path,
    additions: Number.isFinite(file.additions) ? Math.max(0, file.additions) : 0,
    deletions: Number.isFinite(file.deletions) ? Math.max(0, file.deletions) : 0,
  }));

export const normalizeTimeline = (
  rawCommits: RawCommitInput[],
): TimelineCommit[] => {
  const seen = new Set<string>();
  const ordered = rawCommits
    .filter((commit) => typeof commit.sha === "string" && commit.sha.length > 0)
    .filter((commit) => {
      if (seen.has(commit.sha)) return false;
      seen.add(commit.sha);
      return true;
    })
    .map((commit, originalIndex) => ({ commit, originalIndex }))
    .sort((a, b) => {
      const delta =
        (Number.isFinite(a.commit.timestamp) ? a.commit.timestamp : 0) -
        (Number.isFinite(b.commit.timestamp) ? b.commit.timestamp : 0);
      if (delta !== 0) return delta;
      return a.commit.sha.localeCompare(b.commit.sha) || a.originalIndex - b.originalIndex;
    });

  const knownModules = new Set<string>();

  return ordered.map(({ commit }, index) => {
    const files = safeFiles(commit.files);
    const modules = Array.from(new Set(files.map((file) => moduleOf(file.path)))).sort();
    const newModules = modules.filter((module) => !knownModules.has(module));
    newModules.forEach((module) => knownModules.add(module));
    const additions = files.reduce((sum, file) => sum + file.additions, 0);
    const deletions = files.reduce((sum, file) => sum + file.deletions, 0);
    const tag = inferStructuralTag(files, commit.subject ?? "");

    return {
      index,
      sha: commit.sha,
      shortSha: commit.sha.slice(0, 7),
      subject: (commit.subject ?? "").trim() || "Untitled change",
      timestamp: Number.isFinite(commit.timestamp) ? commit.timestamp : 0,
      author: commit.author,
      files,
      additions,
      deletions,
      churn: additions + deletions,
      modules,
      breadth: modules.length,
      primaryModule: modules[0] ?? ROOT_MODULE,
      tag,
      newModules,
      testFiles: files.filter((file) => isTestFile(file.path)).length,
      configFiles: files.filter((file) => isConfigFile(file.path)).length,
      source: commit.source ?? "sample",
    };
  });
};

export const countCommitsInWindow = (
  timeline: TimelineCommit[],
  index: number,
): number => {
  const center = timeline[index]?.timestamp;
  if (center === undefined) return 0;
  let count = 0;
  for (let cursor = index; cursor >= 0; cursor -= 1) {
    if (Math.abs(center - timeline[cursor].timestamp) > BURST_WINDOW_MS) break;
    count += 1;
  }
  for (let cursor = index + 1; cursor < timeline.length; cursor += 1) {
    if (Math.abs(timeline[cursor].timestamp - center) > BURST_WINDOW_MS) break;
    count += 1;
  }
  return count;
};

export interface TurningPointOptions {
  threshold?: number;
  maxPoints?: number;
  suppressionRadius?: number;
}

const dominantSignal = (signals: TurningSignals): string => {
  const entries: Array<[string, number]> = [
    ["Module fan-out", signals.breadth],
    ["Churn surge", signals.churn],
    ["Contract shift", signals.structure],
    ["Burst window", signals.burst],
  ];
  return entries.reduce((best, current) =>
    current[1] > best[1] ? current : best,
  )[0];
};

const buildReasons = (
  commit: TimelineCommit,
  signals: TurningSignals,
  burstCount: number,
  baseline: number,
): string[] => {
  const reasons: string[] = [];
  if (signals.breadth >= 0.4) {
    reasons.push(
      `${commit.breadth} modules move together (${commit.modules.slice(0, 4).join(", ")}).`,
    );
  }
  if (signals.churn >= 0.4) {
    const ratio = baseline > 0 ? commit.churn / baseline : 1;
    reasons.push(
      `Line volume is ${ratio.toFixed(1)}× the repository median for one commit.`,
    );
  }
  if (commit.configFiles > 0) {
    reasons.push(
      `Build or dependency contracts change in ${commit.configFiles} file${commit.configFiles === 1 ? "" : "s"}.`,
    );
  }
  if (commit.newModules.length > 0) {
    reasons.push(
      `New module tree introduced: ${commit.newModules.join(", ")}.`,
    );
  }
  if (commit.testFiles >= 2) {
    reasons.push(`Test surface widens across ${commit.testFiles} files.`);
  }
  if (signals.burst >= 0.35) {
    reasons.push(
      `${burstCount} commits cluster inside a 72-hour window of system activity.`,
    );
  }
  if (reasons.length === 0) {
    reasons.push("Broad but low-volume movement across the repository surface.");
  }
  return reasons;
};

export const detectTurningPoints = (
  timeline: TimelineCommit[],
  options: TurningPointOptions = {},
): TurningPoint[] => {
  const threshold = options.threshold ?? 0.44;
  const maxPoints = options.maxPoints ?? 8;
  const radius = options.suppressionRadius ?? 3;
  if (timeline.length === 0) return [];

  const baseline = Math.max(
    1,
    median(timeline.map((commit) => commit.churn).filter((churn) => churn > 0)),
  );
  const maxBreadth = Math.max(...timeline.map((commit) => commit.breadth), 1);

  const scored = timeline.map((commit) => {
    const burstCount = countCommitsInWindow(timeline, commit.index);
    const signals: TurningSignals = {
      breadth: clamp01((commit.breadth - 1) / Math.max(2, maxBreadth - 1)),
      churn: clamp01(
        Math.log1p(commit.churn / baseline) / Math.log1p(10),
      ),
      structure: clamp01(
        (commit.configFiles > 0 ? 0.42 : 0) +
          (commit.configFiles > 1 ? 0.12 : 0) +
          (commit.testFiles > 0 ? 0.2 : 0) +
          (commit.testFiles > 2 ? 0.12 : 0) +
          Math.min(0.5, commit.newModules.length * 0.28) +
          (commit.files.some((file) => isSchemaFile(file.path)) ? 0.22 : 0),
      ),
      burst: clamp01((burstCount - 1) / 8),
    };
    const rawScore =
      signals.breadth * 0.3 +
      signals.churn * 0.26 +
      signals.structure * 0.26 +
      signals.burst * 0.18;
    const score = Math.round(rawScore * 1000) / 1000;
    return { commit, signals, score, burstCount };
  });

  const ordered = scored
    .slice()
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.commit.timestamp - b.commit.timestamp ||
        a.commit.sha.localeCompare(b.commit.sha),
    );

  const accepted: Array<(typeof ordered)[number]> = [];
  for (const candidate of ordered) {
    if (candidate.score < threshold) break;
    if (accepted.length >= maxPoints) break;
    const tooClose = accepted.some(
      (point) =>
        Math.abs(point.commit.index - candidate.commit.index) <= radius,
    );
    if (!tooClose) accepted.push(candidate);
  }

  return accepted
    .sort((a, b) => a.commit.index - b.commit.index)
    .map((point) => ({
      index: point.commit.index,
      sha: point.commit.sha,
      score: point.score,
      signals: point.signals,
      reasons: buildReasons(
        point.commit,
        point.signals,
        point.burstCount,
        baseline,
      ),
      label: dominantSignal(point.signals),
      windowStart: Math.max(0, point.commit.index - radius),
      windowEnd: Math.min(
        timeline.length - 1,
        point.commit.index + radius,
      ),
    }));
};

export interface ArchitectureFile {
  path: string;
  churn: number;
  additions: number;
  deletions: number;
  touches: number;
  heat: number;
  active: boolean;
}

export interface ArchitectureModule {
  name: string;
  churn: number;
  files: ArchitectureFile[];
  active: boolean;
  heat: number;
}

export interface ArchitectureModel {
  modules: ArchitectureModule[];
  maxFileChurn: number;
  maxModuleHeat: number;
  totalFiles: number;
  totalModules: number;
}

interface FileAccumulator {
  path: string;
  churn: number;
  additions: number;
  deletions: number;
  touches: number;
  heat: number;
  active: boolean;
}

export const buildArchitecture = (
  timeline: TimelineCommit[],
  playhead: number,
  window = 8,
): ArchitectureModel => {
  const accumulators = new Map<string, FileAccumulator>();
  const windowStart = Math.max(0, playhead - window + 1);
  const current = timeline[playhead];

  for (const commit of timeline) {
    const inWindow = commit.index >= windowStart && commit.index <= playhead;
    const isCurrent = current ? commit.index === current.index : false;
    for (const file of commit.files) {
      const existing = accumulators.get(file.path) ?? {
        path: file.path,
        churn: 0,
        additions: 0,
        deletions: 0,
        touches: 0,
        heat: 0,
        active: false,
      };
      existing.churn += file.additions + file.deletions;
      existing.additions += file.additions;
      existing.deletions += file.deletions;
      existing.touches += 1;
      if (inWindow) {
        existing.heat += file.additions + file.deletions;
      }
      if (isCurrent) existing.active = true;
      accumulators.set(file.path, existing);
    }
  }

  const moduleMap = new Map<string, ArchitectureFile[]>();
  const maxHeat = Math.max(
    1,
    ...Array.from(accumulators.values()).map((file) => file.heat),
  );

  for (const file of accumulators.values()) {
    const moduleName = moduleOf(file.path);
    const bucket = moduleMap.get(moduleName) ?? [];
    bucket.push({
      path: file.path,
      churn: file.churn,
      additions: file.additions,
      deletions: file.deletions,
      touches: file.touches,
      heat: clamp01(file.heat / maxHeat),
      active: file.active,
    });
    moduleMap.set(moduleName, bucket);
  }

  const modules: ArchitectureModule[] = Array.from(moduleMap.entries())
    .map(([name, files]) => {
      const sorted = files.sort(
        (a, b) => b.churn - a.churn || a.path.localeCompare(b.path),
      );
      return {
        name,
        churn: files.reduce((sum, file) => sum + file.churn, 0),
        files: sorted,
        active: files.some((file) => file.active),
        heat: files.reduce((sum, file) => sum + file.heat, 0),
      };
    })
    .sort((a, b) => b.churn - a.churn || a.name.localeCompare(b.name));

  return {
    modules,
    maxFileChurn: Math.max(
      1,
      ...Array.from(accumulators.values()).map((file) => file.churn),
    ),
    maxModuleHeat: Math.max(1, ...modules.map((module) => module.heat)),
    totalFiles: accumulators.size,
    totalModules: modules.length,
  };
};

export interface RepositorySummary {
  commits: number;
  files: number;
  modules: number;
  additions: number;
  deletions: number;
  spanDays: number;
}

export const summarizeRepository = (
  timeline: TimelineCommit[],
): RepositorySummary => {
  if (timeline.length === 0) {
    return {
      commits: 0,
      files: 0,
      modules: 0,
      additions: 0,
      deletions: 0,
      spanDays: 0,
    };
  }
  const files = new Set<string>();
  const modules = new Set<string>();
  for (const commit of timeline) {
    for (const file of commit.files) {
      files.add(file.path);
      modules.add(moduleOf(file.path));
    }
  }
  const first = timeline[0].timestamp;
  const last = timeline[timeline.length - 1].timestamp;
  return {
    commits: timeline.length,
    files: files.size,
    modules: modules.size,
    additions: timeline.reduce((sum, commit) => sum + commit.additions, 0),
    deletions: timeline.reduce((sum, commit) => sum + commit.deletions, 0),
    spanDays: Math.max(0, Math.round((last - first) / 86_400_000)),
  };
};

const PHASES = ["Foundation", "Expansion", "Integration", "Maturation"] as const;

export const phaseAt = (
  timeline: TimelineCommit[],
  index: number,
): string => {
  const length = Math.max(1, timeline.length);
  const position = length === 1 ? 0 : index / (length - 1);
  const phaseIndex = Math.min(PHASES.length - 1, Math.floor(position * 4));
  return PHASES[phaseIndex];
};

export interface Broadcast {
  headline: string;
  detail: string;
  phase: string;
}

export const buildBroadcast = (
  timeline: TimelineCommit[],
  index: number,
  point?: TurningPoint,
): Broadcast => {
  const commit = timeline[index];
  if (!commit) {
    return {
      headline: "No signal on the wire",
      detail: "Load a repository or a sample dataset to open the broadcast.",
      phase: "Standby",
    };
  }

  const phase = phaseAt(timeline, index);
  const modules = commit.modules.slice(0, 3).join(", ") || "the repository root";
  const moduleCount = commit.breadth;

  let headline: string;
  switch (commit.tag) {
    case "tests":
      headline = `Expanding test coverage across ${modules}`;
      break;
    case "refactor":
      headline =
        moduleCount > 1
          ? `Multi-directory refactor consolidating shared utilities`
          : `Consolidating structure inside ${modules}`;
      break;
    case "config-deps":
      headline = `Re-basing build and dependency contracts`;
      break;
    case "docs-chore":
      headline = `Documenting the repository surface`;
      break;
    default:
      headline =
        moduleCount > 1
          ? `Feature work opening across ${moduleCount} modules`
          : `Expanding capability in ${modules}`;
  }

  const recent = countCommitsInWindow(timeline, index);
  const cadenceBits: string[] = [];
  cadenceBits.push(
    `${commit.additions} lines added and ${commit.deletions} removed across ${commit.files.length} file${commit.files.length === 1 ? "" : "s"}`,
  );
  cadenceBits.push(
    recent > 3
      ? `high-frequency burst window across active modules (${recent} commits in 72 hours)`
      : `${recent} commit${recent === 1 ? "" : "s"} in the surrounding 72-hour window`,
  );
  if (point) {
    cadenceBits.push(
      `flagged as a ${point.label.toLowerCase()} inflection with a score of ${point.score.toFixed(2)}`,
    );
  }

  return {
    headline,
    detail: `${cadenceBits.join("; ")}.`,
    phase: `${phase} phase`,
  };
};
