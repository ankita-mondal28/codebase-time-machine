# Codebase Time-Machine

Read a repository as a structural timeline, not as a list of names.

Codebase Time-Machine is a small browser instrument. It turns a public GitHub
repository's commit history into a scrubable timeline, a churn map, a set of
turning points and a quiet Web Audio broadcast. No accounts, no backend, no
uploads. The analysis runs in your browser.

![The source panel and metric strip](docs/preview.png)

## What it does

- **Timeline scrubber** — step or play through commits. Speed runs at 1x, 2x or 4x.
- **Architecture map** — module tiles tinted by cumulative churn, with the
  modules touched by the current commit marked.
- **Inflection index** — a deterministic turning-point detector. Each point
  shows its score and the signals behind it. Click a marker to jump to it.
- **Inspector drawer** — the commit's files, additions, deletions, modules and
  structural tag.
- **Radio deck** — a Web Audio pad whose pulse, spread and timbre follow the
  commit. It starts only after you press the power control.
- **Offline decks** — three built-in datasets of 40 to 80 commits each, with
  phases, tests and config changes. They need no network.

The app never ranks or blames people. It shows structure, not individuals.

## Quick start

```bash
npm ci
npm run dev
```

Open <http://localhost:3000>.

## How to use it

1. Type `owner/repo`, for example `vitejs/vite`, or paste the GitHub URL.
2. Pick **Commits & diffs**: 12, 24, 48 or 80. This one number sets both the
   number of commits and the number of file diffs loaded.
3. Press **Load**. Or pick one of the offline decks.

A public, unauthenticated GitHub request limit is 60 per hour. Each commit diff
costs one request, so depth 80 needs a token. Add a **read-only** personal
access token to raise the limit. The token stays in memory for this page only
and is never stored or sent anywhere except `api.github.com`.

The status banner reports the remaining request limit, any trimmed history and
any commits that arrived with metadata only.

## Load depth

| Depth | Commits listed | Diff requests | Typical use |
| ----- | -------------- | ------------- | ----------- |
| 12    | up to 200      | 12            | quick look, no token |
| 24    | up to 200      | 24            | short history |
| 48    | up to 200      | 48            | default view |
| 80    | up to 200      | 80            | needs a token |

Commit listing stops at 200 commits. Diff lookups stop after the selected
depth, and the app tells you when older history was trimmed. Diff requests run
with a concurrency of 6.

## Scripts

```bash
npm run dev        # dev server on 0.0.0.0:3000
npm run build      # type check, then production build into dist/
npm run preview    # serve the built app
npm run typecheck  # TypeScript, strict mode
npm test           # Vitest, 40 tests
```

## Tests

`src/lib/__tests__/` holds the suite:

- `githubClient.test.ts` — URL and `owner/repo` parsing, pagination, request
  caps, 404, 401, 403 and 429 handling, network failure, metadata-only
  fallback. Uses a mocked `fetch`; no network access.
- `timelineAnalyzer.test.ts` — normalization, module and tag classification,
  summaries, turning points, aggregation edge cases.

## Project layout

```
src/
  App.tsx                 state, loading, playback
  components/             TimelineScrubber, ArchitectureMap, InflectionIndex,
                          InspectorDrawer, RadioDeck, RepoInput, StatusBanner
  lib/
    githubClient.ts       GitHub REST client, parsing, request budget
    timelineAnalyzer.ts   normalization, summaries, turning points, broadcast
    sampleDatasets.ts     three offline decks
    audioEngine.ts        Web Audio pad
    format.ts             date and number formatting
  styles.css              the blueprint-and-paper theme
  types.ts                shared types
```

## Notes

- Only public repository data is read. Private repositories need a token with
  read access.
- The detector and the audio mapping are deterministic: the same history gives
  the same turning points and the same notes.
- The page needs a secure context (`https` or `localhost`) for Web Audio.
- No analytics, cookies or local storage.

## License

[MIT](LICENSE)
