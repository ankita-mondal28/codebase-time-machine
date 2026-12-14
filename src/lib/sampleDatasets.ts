import type { CommitFile, DatasetMeta, RawCommitInput } from "../types";

type FileSpec = [path: string, additions: number, deletions: number];
type CommitSpec = [date: string, subject: string, files: FileSpec[]];

const digest = (input: string): string => {
  let output = "";
  for (let seed = 0; seed < 5; seed += 1) {
    let hash = 2166136261 ^ Math.imul(seed + 1, 16777619);
    for (let cursor = 0; cursor < input.length; cursor += 1) {
      hash ^= input.charCodeAt(cursor);
      hash = Math.imul(hash, 16777619);
    }
    output += (hash >>> 0).toString(16).padStart(8, "0");
  }
  return output;
};

const toRawCommits = (specs: CommitSpec[]): RawCommitInput[] =>
  specs.map(([date, subject, files]) => {
    const sha = digest(`${date}|${subject}|${files.length}`);
    const parsed: CommitFile[] = files.map(([path, additions, deletions]) => ({
      path,
      additions,
      deletions,
    }));
    return {
      sha,
      subject,
      timestamp: Date.parse(`${date}T12:00:00Z`),
      files: parsed,
      source: "sample",
    };
  });

const webFrameworkSpecs: CommitSpec[] = [
  ["2024-02-05", "Scaffold monorepo manifests and shared TypeScript base", [["package.json", 42, 0], ["tsconfig.base.json", 28, 0], ["turbo.json", 19, 0], ["pnpm-workspace.yaml", 8, 0]]],
  ["2024-02-06", "Create runtime package with reactive core entry", [["packages/runtime/src/index.ts", 64, 0], ["packages/runtime/src/signal.ts", 138, 0], ["packages/runtime/package.json", 24, 0]]],
  ["2024-02-09", "Add effect scheduler and dependency tracking", [["packages/runtime/src/effect.ts", 176, 4], ["packages/runtime/src/signal.ts", 22, 12]]],
  ["2024-02-13", "Introduce JSX factory and hydration entry", [["packages/runtime/src/jsx.ts", 154, 0], ["packages/runtime/src/hydrate.ts", 88, 0], ["packages/runtime/src/index.ts", 12, 2]]],
  ["2024-02-16", "Add first runtime test suite for signals and effects", [["tests/runtime/signal.test.ts", 186, 0], ["tests/runtime/effect.test.ts", 142, 0], ["vitest.config.ts", 21, 0], ["package.json", 6, 1]]],
  ["2024-02-21", "Initial compiler package with template parser", [["packages/compiler/src/index.ts", 58, 0], ["packages/compiler/src/parser.ts", 224, 0], ["packages/compiler/src/ast.ts", 96, 0], ["packages/compiler/package.json", 26, 0]]],
  ["2024-02-27", "Emit render functions for static template fragments", [["packages/compiler/src/codegen.ts", 248, 6], ["packages/compiler/src/ast.ts", 34, 2], ["tests/compiler/codegen.test.ts", 158, 0]]],
  ["2024-03-04", "Wire compiler output into runtime bundle", [["packages/compiler/src/emit.ts", 112, 18], ["packages/runtime/src/jsx.ts", 34, 8], ["turbo.json", 4, 2]]],
  ["2024-03-08", "Add router package with history adapter", [["packages/router/src/index.ts", 74, 0], ["packages/router/src/history.ts", 132, 0], ["packages/router/package.json", 22, 0], ["packages/router/src/routes.ts", 96, 0]]],
  ["2024-03-11", "Document package boundaries and render lifecycle", [["docs/architecture.md", 148, 0], ["docs/getting-started.md", 96, 0], ["README.md", 64, 2]]],
  ["2024-03-15", "Add DOM renderer with keyed list diffing", [["packages/dom/src/render.ts", 268, 0], ["packages/dom/src/diff.ts", 196, 0], ["packages/dom/package.json", 20, 0]]],
  ["2024-03-18", "Cover router transitions with integration tests", [["tests/router/history.test.ts", 164, 0], ["tests/router/transition.test.ts", 132, 0], ["tests/helpers/dom.ts", 86, 0]]],
  ["2024-03-22", "Upgrade build toolchain and lock dependency graph", [["package.json", 12, 9], ["pnpm-lock.yaml", 384, 216], ["turbo.json", 6, 3], ["tsconfig.base.json", 4, 2]]],
  ["2024-03-29", "Extract shared reactive utilities from runtime", [["packages/shared/src/scheduler.ts", 118, 0], ["packages/shared/src/index.ts", 22, 0], ["packages/runtime/src/effect.ts", 18, 86], ["packages/dom/src/render.ts", 12, 48]]],
  ["2024-04-03", "Add devtools hook and commit timeline probe", [["packages/devtools/src/index.ts", 96, 0], ["packages/devtools/src/probe.ts", 144, 0], ["packages/runtime/src/index.ts", 10, 0], ["packages/devtools/package.json", 18, 0]]],
  ["2024-04-08", "Add SSR renderer entry point", [["packages/dom/src/server.ts", 174, 0], ["packages/runtime/src/hydrate.ts", 42, 16], ["tests/dom/server.test.ts", 118, 0]]],
  ["2024-04-15", "Example app for counter and todo flows", [["examples/basic/src/main.tsx", 92, 0], ["examples/basic/src/app.tsx", 134, 0], ["examples/basic/package.json", 22, 0], ["examples/basic/vite.config.ts", 18, 0]]],
  ["2024-04-19", "Fix hydration mismatch for nested conditional slots", [["packages/dom/src/hydrate.ts", 38, 22], ["packages/runtime/src/jsx.ts", 14, 6], ["tests/dom/hydrate.test.ts", 96, 0]]],
  ["2024-04-26", "Add router code-splitting boundary support", [["packages/router/src/lazy.ts", 128, 0], ["packages/router/src/routes.ts", 44, 12], ["tests/router/lazy.test.ts", 104, 0]]],
  ["2024-05-02", "Format compiler package and normalize import order", [["packages/compiler/src/parser.ts", 26, 26], ["packages/compiler/src/codegen.ts", 18, 18], ["packages/compiler/src/ast.ts", 8, 8]]],
  ["2024-05-09", "Introduce module graph cache for repeated compiles", [["packages/compiler/src/cache.ts", 164, 0], ["packages/compiler/src/emit.ts", 36, 24], ["packages/shared/src/scheduler.ts", 8, 2], ["tests/compiler/cache.test.ts", 132, 0]]],
  ["2024-05-14", "Add accessibility assertions to DOM test helpers", [["tests/helpers/a11y.ts", 98, 0], ["tests/helpers/dom.ts", 24, 6], ["tests/dom/render.test.ts", 76, 0]]],
  ["2024-05-21", "Split router package into core and adapters", [["packages/router-core/src/index.ts", 118, 0], ["packages/router-core/src/match.ts", 156, 0], ["packages/router/src/index.ts", 34, 96], ["packages/router-core/package.json", 20, 0]]],
  ["2024-05-30", "Add benchmarks for compile and hydration paths", [["benchmarks/compile.bench.ts", 122, 0], ["benchmarks/hydrate.bench.ts", 108, 0], ["package.json", 8, 2], ["scripts/report.ts", 74, 0]]],
  ["2024-06-04", "Fix stale effect cleanup after unmount", [["packages/runtime/src/effect.ts", 24, 8], ["tests/runtime/effect.test.ts", 46, 2]]],
  ["2024-06-11", "Add form primitives to example application", [["examples/basic/src/form.tsx", 148, 0], ["examples/basic/src/app.tsx", 28, 6], ["docs/forms.md", 64, 0]]],
  ["2024-06-18", "Move shared types into dedicated workspace", [["packages/types/src/index.ts", 86, 0], ["packages/types/package.json", 18, 0], ["packages/runtime/package.json", 2, 2], ["packages/compiler/package.json", 2, 2]]],
  ["2024-06-27", "Update CI workflow for matrix builds", [["workflows/ci.yml", 84, 12], ["scripts/build-matrix.ts", 96, 0], ["package.json", 4, 2]]],
  ["2024-07-02", "Add devtools overlay for signal inspection", [["packages/devtools/src/overlay.ts", 214, 0], ["packages/devtools/src/probe.ts", 36, 10], ["packages/devtools/package.json", 6, 1]]],
  ["2024-07-10", "Expand compiler snapshot coverage", [["tests/compiler/snapshot.test.ts", 186, 0], ["tests/compiler/fixtures/basic.html", 18, 0], ["vitest.config.ts", 4, 0]]],
  ["2024-07-15", "Document migration from classic render paths", [["docs/migration.md", 132, 0], ["docs/architecture.md", 18, 4], ["README.md", 12, 2]]],
  ["2024-07-23", "Refactor DOM diff to use shared keyed map", [["packages/dom/src/diff.ts", 58, 144], ["packages/shared/src/keyed.ts", 112, 0], ["packages/dom/src/render.ts", 22, 14], ["packages/shared/src/index.ts", 4, 0]]],
  ["2024-07-30", "Expose streaming render API from server entry", [["packages/dom/src/server.ts", 88, 22], ["packages/dom/src/stream.ts", 172, 0], ["tests/dom/stream.test.ts", 128, 0], ["docs/ssr.md", 72, 0]]],
  ["2024-08-06", "Align package versions before preview release", [["package.json", 16, 14], ["packages/runtime/package.json", 2, 2], ["packages/router-core/package.json", 2, 2], ["pnpm-lock.yaml", 96, 92]]],
  ["2024-08-12", "Add router scroll restoration behavior", [["packages/router/src/scroll.ts", 104, 0], ["packages/router/src/index.ts", 8, 2], ["tests/router/scroll.test.ts", 92, 0]]],
  ["2024-08-20", "Extract test utilities into shared harness package", [["tests/helpers/harness.ts", 126, 0], ["tests/helpers/dom.ts", 18, 84], ["tests/helpers/a11y.ts", 12, 62], ["turbo.json", 4, 0]]],
  ["2024-08-28", "Add API reference generation docs", [["docs/api/runtime.md", 188, 0], ["docs/api/compiler.md", 164, 0], ["scripts/docs.ts", 88, 0]]],
  ["2024-09-04", "Add suspense boundary and async slot support", [["packages/runtime/src/suspense.ts", 208, 0], ["packages/dom/src/render.ts", 62, 18], ["packages/runtime/src/index.ts", 6, 0], ["tests/runtime/suspense.test.ts", 148, 0]]],
  ["2024-09-12", "Fix compiler cache invalidation on file rename", [["packages/compiler/src/cache.ts", 36, 18], ["packages/compiler/src/parser.ts", 12, 4], ["tests/compiler/cache.test.ts", 42, 0]]],
  ["2024-09-19", "Tutorial series for router adapters", [["docs/tutorials/router.md", 156, 0], ["docs/tutorials/data.md", 138, 0], ["README.md", 8, 2]]],
  ["2024-09-26", "Consolidate adapters behind a single entry contract", [["packages/router-core/src/adapter.ts", 142, 0], ["packages/router/src/index.ts", 44, 132], ["packages/router-core/src/index.ts", 18, 6], ["tests/router/adapter.test.ts", 118, 0]]],
  ["2024-10-03", "Raise test budget for DOM streaming suite", [["tests/dom/stream.test.ts", 84, 12], ["vitest.config.ts", 8, 2], ["package.json", 2, 0]]],
  ["2024-10-10", "Add devtools performance waterfall view", [["packages/devtools/src/waterfall.ts", 232, 0], ["packages/devtools/src/overlay.ts", 38, 12], ["packages/devtools/src/index.ts", 6, 0]]],
  ["2024-10-18", "Normalize license headers across packages", [["packages/runtime/src/index.ts", 0, 0], ["packages/compiler/src/index.ts", 0, 0], ["packages/dom/src/index.ts", 0, 0], ["packages/router-core/src/index.ts", 0, 0]]],
  ["2024-10-24", "Upgrade CI cache and release scripts", [["workflows/release.yml", 62, 8], ["scripts/release.ts", 118, 24], ["package.json", 6, 4], ["turbo.json", 4, 2]]],
  ["2024-11-02", "Add SSR data loader bridge", [["packages/dom/src/server.ts", 96, 18], ["packages/router-core/src/loader.ts", 168, 0], ["tests/dom/loader.test.ts", 126, 0]]],
  ["2024-11-11", "Consolidate repeated signal tests into table cases", [["tests/runtime/signal.test.ts", 88, 164], ["tests/runtime/effect.test.ts", 42, 38], ["tests/helpers/harness.ts", 24, 0]]],
  ["2024-11-20", "Trim unused compiler output branches", [["packages/compiler/src/codegen.ts", 42, 118], ["packages/compiler/src/emit.ts", 18, 64]]],
  ["2024-11-28", "Refresh example app for current router API", [["examples/basic/src/app.tsx", 64, 42], ["examples/basic/src/form.tsx", 28, 16], ["examples/basic/README.md", 36, 0]]],
  ["2024-12-04", "Add module fan-out probes to devtools", [["packages/devtools/src/probe.ts", 84, 16], ["packages/devtools/src/waterfall.ts", 22, 6], ["tests/helpers/harness.ts", 12, 2]]],
  ["2025-01-09", "Prepare 1.0 preview notes and API freeze list", [["README.md", 48, 12], ["docs/migration.md", 26, 8], ["docs/architecture.md", 14, 2]]],
];

const dataPipelineSpecs: CommitSpec[] = [
  ["2024-01-08", "Bootstrap worker service and configuration surface", [["pyproject.toml", 38, 0], ["src/worker/__init__.py", 12, 0], ["src/worker/config.py", 96, 0], ["config/base.yaml", 44, 0], ["Makefile", 18, 0]]],
  ["2024-01-11", "Add queue consumer skeleton with retry policy", [["src/worker/consumer.py", 142, 0], ["src/worker/retry.py", 88, 0], ["src/worker/__init__.py", 4, 2]]],
  ["2024-01-16", "Implement CSV ingest reader with schema mapping", [["src/ingest/reader.py", 186, 0], ["src/ingest/schema.py", 124, 0], ["src/ingest/__init__.py", 6, 0]]],
  ["2024-01-19", "Add ingest unit tests for malformed rows", [["tests/ingest/test_reader.py", 134, 0], ["tests/ingest/fixtures/errors.csv", 12, 0], ["pyproject.toml", 6, 2]]],
  ["2024-01-23", "Introduce transform stage with field coercion", [["src/transform/coerce.py", 158, 0], ["src/transform/__init__.py", 4, 0], ["src/transform/models.py", 92, 0]]],
  ["2024-01-30", "Add deduplication window to transform stage", [["src/transform/dedup.py", 142, 0], ["src/transform/__init__.py", 6, 2], ["config/base.yaml", 10, 2]]],
  ["2024-02-02", "Load stage writes batches to warehouse", [["src/load/warehouse.py", 208, 0], ["src/load/batching.py", 96, 0], ["src/load/__init__.py", 4, 0]]],
  ["2024-02-06", "Add database migrations for landing tables", [["migrations/001_landing.sql", 68, 0], ["migrations/002_staging.sql", 54, 0], ["scripts/migrate.py", 74, 0], ["Makefile", 6, 0]]],
  ["2024-02-09", "Add pipeline orchestration DAG for daily run", [["dags/daily.py", 168, 0], ["dags/__init__.py", 2, 0], ["config/schedules.yaml", 32, 0]]],
  ["2024-02-14", "Add quality gate checks for null ratios", [["src/quality/checks.py", 176, 0], ["src/quality/__init__.py", 4, 0], ["tests/quality/test_checks.py", 128, 0]]],
  ["2024-02-20", "Document pipeline stages and failure modes", [["docs/pipeline.md", 186, 0], ["docs/operations.md", 98, 0], ["README.md", 52, 0]]],
  ["2024-02-26", "Add structured logging to worker consumer", [["src/worker/telemetry.py", 118, 0], ["src/worker/consumer.py", 24, 8], ["src/worker/__init__.py", 4, 0], ["pyproject.toml", 4, 0]]],
  ["2024-03-04", "Introduce quality report aggregation", [["src/quality/report.py", 148, 0], ["src/quality/checks.py", 22, 10], ["config/base.yaml", 8, 2], ["tests/quality/test_report.py", 96, 0]]],
  ["2024-03-08", "Upgrade dependency pins and CI matrix", [["pyproject.toml", 18, 14], ["workflows/ci.yml", 48, 10], ["Makefile", 4, 2], ["config/base.yaml", 2, 2]]],
  ["2024-03-13", "Add incremental watermark handling", [["src/ingest/watermark.py", 132, 0], ["src/ingest/reader.py", 34, 12], ["src/load/warehouse.py", 16, 4], ["tests/ingest/test_watermark.py", 104, 0]]],
  ["2024-03-19", "Add transform validation for nested structures", [["src/transform/validate.py", 164, 0], ["src/transform/models.py", 42, 18], ["tests/transform/test_validate.py", 122, 0]]],
  ["2024-03-25", "Move shared config loader into support package", [["src/support/config_loader.py", 96, 0], ["src/support/__init__.py", 4, 0], ["src/worker/config.py", 12, 74], ["src/load/batching.py", 8, 6]]],
  ["2024-03-29", "Add retry backoff metrics to telemetry", [["src/worker/telemetry.py", 88, 14], ["src/worker/retry.py", 42, 16], ["tests/worker/test_retry.py", 86, 0]]],
  ["2024-04-03", "Add end-to-end fixture pipeline test", [["tests/e2e/test_pipeline.py", 208, 0], ["tests/e2e/fixtures/orders.csv", 24, 0], ["tests/conftest.py", 62, 0]]],
  ["2024-04-09", "Consolidate batching strategies behind one interface", [["src/load/batching.py", 62, 148], ["src/load/strategy.py", 176, 0], ["src/load/warehouse.py", 28, 18], ["tests/load/test_batching.py", 118, 0]]],
  ["2024-04-15", "Add schema drift detection to ingest", [["src/ingest/drift.py", 154, 0], ["src/ingest/schema.py", 36, 8], ["src/quality/checks.py", 18, 0], ["tests/ingest/test_drift.py", 112, 0]]],
  ["2024-04-22", "Schedule quality gate before warehouse load", [["dags/daily.py", 54, 28], ["dags/quality.py", 88, 0], ["config/schedules.yaml", 14, 4]]],
  ["2024-04-30", "Bump warehouse client and pin driver", [["pyproject.toml", 8, 6], ["requirements-worker.txt", 6, 4], ["config/base.yaml", 2, 0]]],
  ["2024-05-06", "Fix watermark regression on empty partitions", [["src/ingest/watermark.py", 22, 10], ["src/ingest/reader.py", 8, 4], ["tests/ingest/test_watermark.py", 34, 0]]],
  ["2024-05-13", "Introduce shared clock abstraction for tests", [["src/support/clock.py", 64, 0], ["src/support/__init__.py", 2, 0], ["tests/conftest.py", 18, 6], ["src/worker/consumer.py", 6, 4]]],
  ["2024-05-20", "Add compaction job for staging tables", [["src/maintenance/compact.py", 142, 0], ["src/maintenance/__init__.py", 2, 0], ["dags/maintenance.py", 74, 0], ["migrations/003_indexes.sql", 28, 0]]],
  ["2024-05-27", "Expand transform tests for coercion edge cases", [["tests/transform/test_coerce.py", 178, 0], ["tests/transform/fixtures/types.json", 42, 0], ["tests/conftest.py", 8, 0]]],
  ["2024-06-03", "Add row-level lineage metadata", [["src/transform/lineage.py", 168, 0], ["src/transform/__init__.py", 6, 0], ["src/load/warehouse.py", 22, 8], ["tests/transform/test_lineage.py", 108, 0]]],
  ["2024-06-10", "Document deployment runbook and alert thresholds", [["docs/operations.md", 96, 34], ["docs/deployment.md", 142, 0], ["config/alerts.yaml", 46, 0], ["README.md", 10, 4]]],
  ["2024-06-18", "Extract warehouse SQL into template module", [["src/load/sql.py", 134, 0], ["src/load/warehouse.py", 48, 96], ["tests/load/test_sql.py", 92, 0]]],
  ["2024-06-25", "Convert transform models to dataclasses", [["src/transform/models.py", 84, 162], ["src/transform/coerce.py", 34, 26], ["src/transform/validate.py", 22, 14], ["tests/transform/test_coerce.py", 12, 8]]],
  ["2024-07-02", "Add dead-letter queue replay command", [["scripts/replay.py", 152, 0], ["src/worker/dlq.py", 118, 0], ["docs/operations.md", 28, 0], ["tests/worker/test_dlq.py", 84, 0]]],
  ["2024-07-09", "Harden quality gate against partial batches", [["src/quality/checks.py", 44, 18], ["src/quality/report.py", 12, 4], ["tests/quality/test_checks.py", 56, 6]]],
  ["2024-07-16", "Refresh CI workflow and cache keys", [["workflows/ci.yml", 62, 38], ["workflows/nightly.yml", 44, 0], ["pyproject.toml", 4, 2], ["Makefile", 6, 2]]],
  ["2024-07-23", "Add pipeline stage timing to report output", [["src/quality/report.py", 62, 18], ["src/worker/telemetry.py", 18, 6], ["dags/daily.py", 10, 2]]],
  ["2024-07-30", "Relocate support utilities into src/common", [["src/common/config_loader.py", 96, 0], ["src/common/clock.py", 64, 0], ["src/common/__init__.py", 6, 0], ["src/support/__init__.py", 0, 4], ["src/worker/config.py", 4, 4]]],
  ["2024-08-06", "Add schema contract tests for stage outputs", [["tests/contracts/test_stage_schemas.py", 186, 0], ["tests/contracts/schemas/orders.json", 58, 0], ["src/load/warehouse.py", 12, 2]]],
  ["2024-08-13", "Narrow retry window for transient connection faults", [["src/worker/retry.py", 26, 34], ["config/base.yaml", 6, 2], ["tests/worker/test_retry.py", 18, 4]]],
  ["2024-08-20", "Add dataset freshness check to DAG", [["src/quality/freshness.py", 112, 0], ["dags/quality.py", 32, 8], ["tests/quality/test_freshness.py", 88, 0]]],
  ["2024-08-27", "Document ingest contract for upstream teams", [["docs/ingest-contract.md", 164, 0], ["docs/pipeline.md", 22, 8], ["README.md", 8, 2]]],
  ["2024-09-03", "Consolidate migration tooling into scripts package", [["scripts/migrate.py", 96, 42], ["scripts/bootstrap.py", 74, 0], ["migrations/004_audit.sql", 32, 0], ["Makefile", 8, 4]]],
  ["2024-09-10", "Add integration test for compaction path", [["tests/integration/test_compact.py", 134, 0], ["tests/conftest.py", 16, 2], ["src/maintenance/compact.py", 8, 2]]],
  ["2024-09-17", "Upgrade runtime base image and worker deps", [["Dockerfile", 18, 12], ["pyproject.toml", 10, 8], ["config/base.yaml", 2, 2], ["workflows/ci.yml", 4, 2]]],
  ["2024-09-24", "Simplify transform orchestration entry", [["src/transform/__init__.py", 74, 128], ["src/worker/consumer.py", 18, 22], ["dags/daily.py", 8, 6]]],
  ["2024-10-01", "Add quality dashboard export", [["src/quality/export.py", 158, 0], ["src/quality/report.py", 22, 6], ["scripts/export_quality.py", 64, 0]]],
  ["2024-10-08", "Fill gaps in load-stage test coverage", [["tests/load/test_warehouse.py", 168, 0], ["tests/load/test_strategy.py", 112, 0], ["tests/conftest.py", 12, 0]]],
  ["2024-10-15", "Reshape config files around environment tiers", [["config/base.yaml", 38, 26], ["config/staging.yaml", 46, 0], ["config/production.yaml", 52, 0], ["config/alerts.yaml", 12, 8]]],
  ["2024-11-05", "Archive legacy support shims", [["src/support/__init__.py", 0, 26], ["src/common/__init__.py", 4, 0], ["docs/deployment.md", 10, 4]]],
  ["2025-01-14", "Quarterly dependency review and CI cache bump", [["pyproject.toml", 12, 10], ["requirements-worker.txt", 8, 8], ["workflows/ci.yml", 6, 4]]],
];

const designSystemSpecs: CommitSpec[] = [
  ["2024-03-04", "Create design system workspace and build pipeline", [["package.json", 46, 0], ["tsconfig.json", 26, 0], ["vite.config.ts", 24, 0], ["package-lock.json", 682, 0]]],
  ["2024-03-06", "Add color tokens with light and dark scales", [["packages/tokens/src/color.ts", 184, 0], ["packages/tokens/src/index.ts", 12, 0], ["packages/tokens/package.json", 22, 0]]],
  ["2024-03-08", "Add spacing and radius token scales", [["packages/tokens/src/space.ts", 96, 0], ["packages/tokens/src/radius.ts", 64, 0], ["packages/tokens/src/index.ts", 6, 0]]],
  ["2024-03-12", "Generate CSS custom properties from tokens", [["packages/tokens/scripts/build-css.ts", 148, 0], ["packages/tokens/src/index.ts", 4, 0], ["package.json", 8, 2]]],
  ["2024-03-15", "Create button primitive with variants", [["packages/primitives/src/button/button.tsx", 158, 0], ["packages/primitives/src/button/button.css", 124, 0], ["packages/primitives/src/index.ts", 12, 0], ["packages/primitives/package.json", 24, 0]]],
  ["2024-03-19", "Add input and field primitives", [["packages/primitives/src/input/input.tsx", 142, 0], ["packages/primitives/src/input/input.css", 96, 0], ["packages/primitives/src/field/field.tsx", 88, 0], ["packages/primitives/src/index.ts", 8, 0]]],
  ["2024-03-22", "Add focus ring and motion tokens", [["packages/tokens/src/motion.ts", 72, 0], ["packages/tokens/src/focus.ts", 48, 0], ["packages/primitives/src/button/button.css", 18, 6]]],
  ["2024-03-27", "Write first visual regression harness", [["tests/visual/setup.ts", 96, 0], ["tests/visual/button.test.ts", 118, 0], ["vitest.config.ts", 20, 0], ["package.json", 10, 2]]],
  ["2024-04-02", "Add icon package with size-normalized set", [["packages/icons/src/index.ts", 34, 0], ["packages/icons/src/arrow.tsx", 64, 0], ["packages/icons/src/check.tsx", 48, 0], ["packages/icons/package.json", 22, 0]]],
  ["2024-04-05", "Create docs shell for component catalogue", [["apps/docs/src/main.tsx", 74, 0], ["apps/docs/src/app.tsx", 148, 0], ["apps/docs/package.json", 26, 0], ["apps/docs/vite.config.ts", 18, 0]]],
  ["2024-04-09", "Add badge and tag primitives", [["packages/primitives/src/badge/badge.tsx", 96, 0], ["packages/primitives/src/badge/badge.css", 72, 0], ["packages/primitives/src/index.ts", 6, 0]]],
  ["2024-04-12", "Document color usage rules", [["docs/color.md", 156, 0], ["docs/accessibility.md", 98, 0], ["README.md", 48, 0]]],
  ["2024-04-17", "Add dialog primitive with focus trap", [["packages/primitives/src/dialog/dialog.tsx", 208, 0], ["packages/primitives/src/dialog/dialog.css", 118, 0], ["packages/primitives/src/index.ts", 6, 0], ["tests/visual/dialog.test.ts", 96, 0]]],
  ["2024-04-23", "Fix token build ordering in CI", [["package.json", 6, 4], ["packages/tokens/package.json", 4, 2], ["workflows/ci.yml", 36, 8]]],
  ["2024-04-29", "Add form pattern composing field and button", [["packages/patterns/src/form/form.tsx", 168, 0], ["packages/patterns/src/form/form.css", 64, 0], ["packages/patterns/package.json", 24, 0], ["apps/docs/src/app.tsx", 24, 4]]],
  ["2024-05-03", "Add skeleton loading primitive", [["packages/primitives/src/skeleton/skeleton.tsx", 74, 0], ["packages/primitives/src/skeleton/skeleton.css", 58, 0], ["packages/tokens/src/motion.ts", 8, 0]]],
  ["2024-05-08", "Refine focus and contrast across dark surfaces", [["packages/tokens/src/color.ts", 46, 28], ["packages/primitives/src/button/button.css", 14, 8], ["packages/primitives/src/input/input.css", 12, 6], ["docs/accessibility.md", 18, 4]]],
  ["2024-05-14", "Add table primitive with density modes", [["packages/primitives/src/table/table.tsx", 224, 0], ["packages/primitives/src/table/table.css", 152, 0], ["packages/primitives/src/index.ts", 4, 0], ["tests/visual/table.test.ts", 88, 0]]],
  ["2024-05-21", "Catalogue every primitive in docs sidebar", [["apps/docs/src/nav.ts", 96, 0], ["apps/docs/src/app.tsx", 62, 18], ["apps/docs/src/pages/primitives.tsx", 184, 0]]],
  ["2024-05-28", "Extract shared style helpers", [["packages/primitives/src/shared/styles.ts", 118, 0], ["packages/primitives/src/button/button.tsx", 12, 34], ["packages/primitives/src/input/input.tsx", 10, 28], ["packages/primitives/src/table/table.tsx", 14, 36]]],
  ["2024-06-04", "Add toast pattern with stacked layout", [["packages/patterns/src/toast/toast.tsx", 156, 0], ["packages/patterns/src/toast/toast.css", 82, 0], ["packages/patterns/src/index.ts", 6, 0], ["apps/docs/src/app.tsx", 12, 2]]],
  ["2024-06-11", "Tighten icon stroke consistency", [["packages/icons/src/arrow.tsx", 12, 12], ["packages/icons/src/check.tsx", 8, 8], ["packages/icons/src/close.tsx", 22, 0], ["packages/icons/src/index.ts", 2, 0]]],
  ["2024-06-18", "Add axe checks to visual suite", [["tests/visual/axe.test.ts", 128, 0], ["tests/visual/setup.ts", 22, 6], ["package.json", 4, 1]]],
  ["2024-06-25", "Move docs to structured content files", [["apps/docs/src/content/button.md", 112, 0], ["apps/docs/src/content/dialog.md", 104, 0], ["apps/docs/src/content/table.md", 96, 0], ["apps/docs/src/app.tsx", 34, 26]]],
  ["2024-07-02", "Update build toolchain and lockfile", [["package.json", 14, 10], ["package-lock.json", 428, 306], ["vite.config.ts", 8, 4], ["tsconfig.json", 4, 2]]],
  ["2024-07-09", "Add tabs primitive with keyboard navigation", [["packages/primitives/src/tabs/tabs.tsx", 178, 0], ["packages/primitives/src/tabs/tabs.css", 96, 0], ["packages/primitives/src/index.ts", 4, 0], ["tests/visual/tabs.test.ts", 82, 0]]],
  ["2024-07-16", "Split patterns package into feedback and layout", [["packages/patterns-feedback/src/index.ts", 42, 0], ["packages/patterns-feedback/src/toast/toast.tsx", 156, 0], ["packages/patterns-layout/src/index.ts", 38, 0], ["packages/patterns-layout/src/form/form.tsx", 168, 0], ["packages/patterns/src/index.ts", 0, 26]]],
  ["2024-07-23", "Add stack and cluster layout primitives", [["packages/primitives/src/stack/stack.tsx", 86, 0], ["packages/primitives/src/cluster/cluster.tsx", 92, 0], ["packages/primitives/src/index.ts", 6, 0], ["docs/layout.md", 88, 0]]],
  ["2024-07-30", "Document token migration for product teams", [["docs/token-migration.md", 148, 0], ["docs/color.md", 24, 8], ["README.md", 12, 2]]],
  ["2024-08-06", "Add story coverage for every primitive variant", [["tests/visual/variants.test.ts", 196, 0], ["tests/visual/setup.ts", 18, 2], ["packages/primitives/src/index.ts", 2, 0]]],
  ["2024-08-13", "Add menu primitive with portal rendering", [["packages/primitives/src/menu/menu.tsx", 232, 0], ["packages/primitives/src/menu/menu.css", 108, 0], ["packages/primitives/src/index.ts", 4, 0], ["packages/primitives/src/dialog/dialog.tsx", 12, 6]]],
  ["2024-08-20", "Consolidate portal logic across overlays", [["packages/primitives/src/shared/portal.tsx", 96, 0], ["packages/primitives/src/dialog/dialog.tsx", 26, 48], ["packages/primitives/src/menu/menu.tsx", 18, 42], ["tests/visual/menu.test.ts", 92, 0]]],
  ["2024-08-27", "Refresh docs typography scale", [["packages/tokens/src/type.ts", 64, 22], ["apps/docs/src/app.css", 34, 12], ["docs/color.md", 8, 2]]],
  ["2024-09-03", "Add color contrast audit script", [["scripts/check-contrast.ts", 164, 0], ["package.json", 4, 0], ["workflows/ci.yml", 18, 2], ["docs/accessibility.md", 22, 0]]],
  ["2024-09-10", "Fix menu focus return on escape", [["packages/primitives/src/menu/menu.tsx", 28, 12], ["tests/visual/menu.test.ts", 36, 2]]],
  ["2024-09-17", "Introduce semantic density tokens", [["packages/tokens/src/density.ts", 88, 0], ["packages/primitives/src/table/table.css", 26, 14], ["packages/primitives/src/input/input.css", 12, 6], ["packages/tokens/src/index.ts", 2, 0]]],
  ["2024-09-24", "Add combobox pattern with async options", [["packages/patterns-feedback/src/combobox/combobox.tsx", 248, 0], ["packages/patterns-feedback/src/combobox/combobox.css", 96, 0], ["packages/patterns-feedback/src/index.ts", 4, 0], ["tests/visual/combobox.test.ts", 124, 0]]],
  ["2024-10-01", "Align pattern package exports and docs", [["packages/patterns-feedback/src/index.ts", 6, 2], ["packages/patterns-layout/src/index.ts", 4, 2], ["apps/docs/src/nav.ts", 18, 8], ["README.md", 10, 2]]],
  ["2024-10-08", "Raise visual test budget and snapshot storage", [["vitest.config.ts", 12, 4], ["tests/visual/setup.ts", 14, 2], ["package.json", 2, 0]]],
  ["2024-10-15", "Remove deprecated pattern re-exports", [["packages/patterns/src/index.ts", 0, 34], ["packages/patterns-feedback/src/index.ts", 4, 2], ["apps/docs/src/app.tsx", 8, 6]]],
  ["2024-10-22", "Add changelog generation to release flow", [["scripts/changelog.ts", 118, 0], ["workflows/release.yml", 42, 8], ["package.json", 6, 2], ["CHANGELOG.md", 64, 0]]],
  ["2024-10-29", "Upgrade tooling and refresh snapshots", [["package.json", 10, 8], ["package-lock.json", 214, 188], ["tests/visual/button.test.ts", 6, 4]]],
  ["2024-11-12", "Add icon gallery page to docs", [["apps/docs/src/pages/icons.tsx", 124, 0], ["apps/docs/src/nav.ts", 6, 0], ["packages/icons/src/index.ts", 2, 0]]],
  ["2025-01-07", "Quarterly audit of token coverage", [["docs/color.md", 16, 6], ["packages/tokens/src/color.ts", 12, 4], ["scripts/check-contrast.ts", 8, 2]]],
];

const buildDataset = (
  id: string,
  name: string,
  repo: string,
  description: string,
  sourceLabel: string,
  specs: CommitSpec[],
): DatasetMeta => ({
  id,
  name,
  repo,
  description,
  sourceLabel,
  commits: toRawCommits(specs),
});

export const sampleDatasets: DatasetMeta[] = [
  buildDataset(
    "web-framework-core",
    "Web framework core",
    "sample/web-framework-core",
    "A reactive runtime, compiler, router and DOM renderer evolving from scaffold to a 1.0 preview.",
    "Offline sample · 2024-02 to 2025-01",
    webFrameworkSpecs,
  ),
  buildDataset(
    "data-pipeline-worker",
    "Data pipeline worker",
    "sample/data-pipeline-worker",
    "An ingest, transform, load and quality pipeline with migrations, DAGs and operations runbooks.",
    "Offline sample · 2024-01 to 2025-01",
    dataPipelineSpecs,
  ),
  buildDataset(
    "ui-design-system",
    "UI design system",
    "sample/ui-design-system",
    "Tokens, primitives, patterns and an icon set, documented through a catalogue application.",
    "Offline sample · 2024-03 to 2025-01",
    designSystemSpecs,
  ),
];

export const sampleDatasetById = (id: string): DatasetMeta | undefined =>
  sampleDatasets.find((dataset) => dataset.id === id);

export const defaultDatasetId = "web-framework-core";
