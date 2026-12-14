export type StructuralTag =
  | "feature"
  | "refactor"
  | "tests"
  | "config-deps"
  | "docs-chore";

export const TAG_LABELS: Record<StructuralTag, string> = {
  feature: "Feature expansion",
  refactor: "Structural refactor",
  tests: "Test coverage",
  "config-deps": "Config / dependencies",
  "docs-chore": "Docs & housekeeping",
};

export interface CommitFile {
  path: string;
  additions: number;
  deletions: number;
}

export interface RawCommitInput {
  sha: string;
  subject: string;
  timestamp: number;
  author?: string;
  files: CommitFile[];
  source?: "github" | "sample";
}

export interface TimelineCommit {
  index: number;
  sha: string;
  shortSha: string;
  subject: string;
  timestamp: number;
  author?: string;
  files: CommitFile[];
  additions: number;
  deletions: number;
  churn: number;
  modules: string[];
  breadth: number;
  primaryModule: string;
  tag: StructuralTag;
  newModules: string[];
  testFiles: number;
  configFiles: number;
  source: "github" | "sample";
}

export interface TurningSignals {
  breadth: number;
  churn: number;
  structure: number;
  burst: number;
}

export interface TurningPoint {
  index: number;
  sha: string;
  score: number;
  signals: TurningSignals;
  reasons: string[];
  label: string;
  windowStart: number;
  windowEnd: number;
}

export interface DatasetMeta {
  id: string;
  name: string;
  repo: string;
  description: string;
  sourceLabel: string;
  commits: RawCommitInput[];
}

export interface RepoRef {
  owner: string;
  repo: string;
  slug: string;
}

export type StatusTone = "working" | "ready" | "warning" | "error";

export interface StatusBannerState {
  tone: StatusTone;
  title: string;
  detail?: string;
  hint?: string;
}

export interface FetchResult {
  ref: RepoRef;
  commits: RawCommitInput[];
  truncated: boolean;
  listedCount: number;
  detailBudget: number;
  rateRemaining?: number;
  resetAt?: number;
  warning?: string;
}
