import type { TimelineCommit, TurningPoint } from "../types";
import { formatDate } from "../lib/format";

interface Props {
  timeline: TimelineCommit[];
  points: TurningPoint[];
  activeIndex: number;
  onSelect: (index: number) => void;
}

export function InflectionIndex({ timeline, points, activeIndex, onSelect }: Props) {
  return (
    <section className="panel" aria-label="Inflection index">
      <div className="panel__head">
        <h2 className="panel__title">
          <span className="panel__number">03b</span>
          Inflection index
        </h2>
        <span className="panel__meta">Deterministic · 4 signals</span>
      </div>

      {points.length === 0 ? (
        <p className="map__empty">
          This history is too short for inflection scoring. Play through the
          commits to read the rhythm.
        </p>
      ) : (
        <ul className="inflections">
          {points.map((point) => {
            const commit = timeline[point.index];
            if (!commit) return null;
            return (
              <li key={point.sha}>
                <button
                  type="button"
                  className="inflection"
                  aria-current={activeIndex === point.index}
                  onClick={() => onSelect(point.index)}
                >
                  <span className="inflection__index">
                    {String(point.index + 1).padStart(2, "0")}
                  </span>
                  <span className="inflection__body">
                    <span className="inflection__subject">{commit.subject}</span>
                    <span className="inflection__meta">
                      {point.label} · {formatDate(commit.timestamp)} · window{" "}
                      {point.windowStart + 1}–{point.windowEnd + 1}
                    </span>
                  </span>
                  <span className="inflection__score">{point.score.toFixed(2)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <p className="deck__note panel__note">
        Scored on module breadth, line volume, structural shifts and burst
        cadence. No commit is attributed to a person.
      </p>
    </section>
  );
}
