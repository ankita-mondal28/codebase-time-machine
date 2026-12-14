import type { DatasetMeta } from "../types";

interface Props {
  input: string;
  onInputChange: (value: string) => void;
  onSubmit: () => void;
  loading: boolean;
  depth: number;
  onDepthChange: (value: number) => void;
  token: string;
  onTokenChange: (value: string) => void;
  tokenVisible: boolean;
  onToggleToken: () => void;
  datasets: DatasetMeta[];
  activeId: string;
  onSelectSample: (id: string) => void;
}

const DEPTH_OPTIONS = [12, 24, 48, 80];

export function RepoInput({
  input,
  onInputChange,
  onSubmit,
  loading,
  depth,
  onDepthChange,
  token,
  onTokenChange,
  tokenVisible,
  onToggleToken,
  datasets,
  activeId,
  onSelectSample,
}: Props) {
  return (
    <div className="masthead__deck">
      <form
        className="repo-form"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <label className="repo-form__label" htmlFor="repo-input">
          <span>Source repository</span>
          <span>GitHub REST · public</span>
        </label>
        <div className="repo-form__row">
          <input
            id="repo-input"
            className="repo-form__input"
            value={input}
            onChange={(event) => onInputChange(event.target.value)}
            placeholder="owner/repo or github.com/owner/repo"
            spellCheck={false}
            autoComplete="off"
            aria-describedby="repo-help"
          />
          <button type="submit" className="btn" disabled={loading}>
            {loading ? "Reading…" : "Load"}
          </button>
        </div>
        <div className="budget-row">
          <label htmlFor="depth-select">Commits &amp; diffs</label>
          <select
            id="depth-select"
            className="budget-select"
            value={depth}
            onChange={(event) => onDepthChange(Number(event.target.value))}
          >
            {DEPTH_OPTIONS.map((option) => (
              <option key={option} value={option}>
                Newest {option}
              </option>
            ))}
          </select>
          <span className="budget-note">One request per diff</span>
        </div>

        <span id="repo-help" className="token-note">
          <button
            type="button"
            className="token-toggle"
            aria-expanded={tokenVisible}
            onClick={onToggleToken}
          >
            {tokenVisible ? "Hide access token field" : "Add a read-only token"}
          </button>
        </span>

        {tokenVisible ? (
          <div className="token-field">
            <input
              className="token-input"
              type="password"
              value={token}
              onChange={(event) => onTokenChange(event.target.value)}
              placeholder="ghp_… (read-only, optional)"
              aria-label="GitHub personal access token"
              autoComplete="off"
              spellCheck={false}
            />
            <small>
              Kept in memory for this session only. Never stored, never logged.
            </small>
          </div>
        ) : null}
      </form>

      <div className="sample-row" role="group" aria-label="Offline sample repositories">
        <span className="sample-row__label">Offline decks</span>
        {datasets.map((dataset) => (
          <button
            key={dataset.id}
            type="button"
            className="sample-chip"
            aria-pressed={dataset.id === activeId}
            onClick={() => onSelectSample(dataset.id)}
          >
            {dataset.name}
          </button>
        ))}
      </div>
    </div>
  );
}
