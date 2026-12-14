import type { TimelineCommit, TurningPoint } from "../types";
import { TAG_LABELS } from "../types";
import { formatDateTime, formatNumber } from "../lib/format";
import { phaseAt } from "../lib/timelineAnalyzer";

interface Props {
  commit: TimelineCommit | undefined;
  point: TurningPoint | undefined;
  timeline: TimelineCommit[];
  onStep: (delta: number) => void;
  onTogglePlay: () => void;
  playing: boolean;
}

const SIGNAL_LABELS: Array<[keyof TurningPoint["signals"], string]> = [
  ["breadth", "Breadth"],
  ["churn", "Volume"],
  ["structure", "Structure"],
  ["burst", "Cadence"],
];

export function InspectorDrawer({
  commit,
  point,
  timeline,
  onStep,
  onTogglePlay,
  playing,
}: Props) {
  if (!commit) {
    return (
      <section className="panel panel--inspector" aria-label="Commit inspector">
        <div className="panel__head">
          <h2 className="panel__title">
            <span className="panel__number">05</span>
            Inspector
          </h2>
        </div>
        <p className="tp tp--none">No commit is selected.</p>
      </section>
    );
  }

  const phase = phaseAt(timeline, commit.index);

  return (
    <section className="panel panel--inspector" aria-label="Commit inspector">
      <div className="panel__head">
        <h2 className="panel__title">
          <span className="panel__number">05</span>
          Inspector
        </h2>
        <span className="panel__meta">{phase} phase</span>
      </div>

      <div className="inspector__commit">
        <div className="inspector__sha-row">
          <span className="inspector__sha">{commit.shortSha}</span>
          <span>{formatDateTime(commit.timestamp)}</span>
        </div>
        <h3 className="inspector__subject">{commit.subject}</h3>
        <div className="inspector__stats">
          <span className={`tag-chip tag-chip--${commit.tag}`}>
            {TAG_LABELS[commit.tag]}
          </span>
          <span className="stat-add">+{formatNumber(commit.additions)}</span>
          <span className="stat-del">−{formatNumber(commit.deletions)}</span>
          <span>{commit.files.length} files</span>
          <span>
            {commit.breadth} module{commit.breadth === 1 ? "" : "s"}
          </span>
        </div>
      </div>

      {point ? (
        <div className="inspector__section">
          <div className="inspector__section-title">
            <span>Why this point is flagged</span>
            <span>{point.label}</span>
          </div>
          <div className="tp">
            <div className="tp__head">
              <span className="tp__label">Turning point</span>
              <span className="tp__score">
                {point.score.toFixed(2)}
                <span> / 1.00</span>
              </span>
            </div>
            <div className="signals-bars">
              {SIGNAL_LABELS.map(([key, label]) => {
                const value = point.signals[key];
                return (
                  <div className="signal-bar" key={key}>
                    <span>{label}</span>
                    <span className="signal-bar__track">
                      <span
                        className="signal-bar__fill"
                        style={{ width: `${Math.round(value * 100)}%` }}
                      />
                    </span>
                    <span className="signal-bar__value">{value.toFixed(2)}</span>
                  </div>
                );
              })}
            </div>
            <ul className="tp__reasons">
              {point.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <div className="inspector__section">
          <div className="inspector__section-title">
            <span>Inflection check</span>
          </div>
          <p className="tp tp--none">
            This commit stays within the repository&apos;s routine rhythm. The
            nearest inflections are marked as diamonds on the timeline.
          </p>
        </div>
      )}

      <div className="inspector__section">
        <div className="inspector__section-title">
          <span>Touched files</span>
          <span>{commit.files.length}</span>
        </div>
        {commit.files.length === 0 ? (
          <p className="file-deltas__empty">
            No diff data. The commit appears with metadata only.
          </p>
        ) : (
          <ul className="file-deltas">
            {commit.files.map((file) => (
              <li key={file.path}>
                <span className="path" title={file.path}>
                  {file.path}
                </span>
                <span className="plus">+{file.additions}</span>
                <span className="minus">−{file.deletions}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="inspector__nav">
        <button type="button" className="btn btn--ghost btn--small" onClick={() => onStep(-1)}>
          ← Earlier
        </button>
        <button type="button" className="btn btn--ghost btn--small" onClick={onTogglePlay}>
          {playing ? "Pause" : "Play"}
        </button>
        <button type="button" className="btn btn--ghost btn--small" onClick={() => onStep(1)}>
          Later →
        </button>
      </div>
    </section>
  );
}
