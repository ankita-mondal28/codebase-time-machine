import { useMemo } from "react";
import type { TimelineCommit, TurningPoint } from "../types";
import { formatDate } from "../lib/format";

interface Props {
  timeline: TimelineCommit[];
  turningPoints: TurningPoint[];
  index: number;
  playing: boolean;
  speed: 1 | 2 | 4;
  onSeek: (index: number) => void;
  onStep: (delta: number) => void;
  onTogglePlay: () => void;
  onSpeedChange: (speed: 1 | 2 | 4) => void;
}

const SPEEDS: Array<1 | 2 | 4> = [1, 2, 4];

export function TimelineScrubber({
  timeline,
  turningPoints,
  index,
  playing,
  speed,
  onSeek,
  onStep,
  onTogglePlay,
  onSpeedChange,
}: Props) {
  const lastIndex = Math.max(0, timeline.length - 1);
  const position = lastIndex === 0 ? 0 : (index / lastIndex) * 100;
  const activeCommit = timeline[index];

  const stopPositions = useMemo(
    () =>
      turningPoints.map((point) => ({
        point,
        left: lastIndex === 0 ? 0 : (point.index / lastIndex) * 100,
      })),
    [turningPoints, lastIndex],
  );

  return (
    <section className="panel panel--timeline" aria-label="Time-machine scrubber">
      <div className="panel__head">
        <h2 className="panel__title">
          <span className="panel__number">02</span>
          Structural timeline
        </h2>
        <span className="panel__meta">
          {timeline.length} commits · {turningPoints.length} inflection
          {turningPoints.length === 1 ? "" : "s"}
        </span>
      </div>

      <div className="transport">
        <div className="transport__group">
          <button
            type="button"
            className="transport__btn"
            onClick={() => onSeek(0)}
            aria-label="Jump to first commit"
            title="First commit"
          >
            ⏮
          </button>
          <button
            type="button"
            className="transport__btn"
            onClick={() => onStep(-1)}
            aria-label="Step back one commit"
            title="Previous commit"
          >
            ◀
          </button>
          <button
            type="button"
            className="transport__btn transport__btn--primary"
            onClick={onTogglePlay}
            aria-label={playing ? "Pause playback" : "Play timeline"}
          >
            {playing ? "❚❚ Pause" : "▶ Play"}
          </button>
          <button
            type="button"
            className="transport__btn"
            onClick={() => onStep(1)}
            aria-label="Step forward one commit"
            title="Next commit"
          >
            ▶
          </button>
          <button
            type="button"
            className="transport__btn"
            onClick={() => onSeek(lastIndex)}
            aria-label="Jump to latest commit"
            title="Latest commit"
          >
            ⏭
          </button>
        </div>

        <div className="transport__position">
          <strong>{String(Math.min(index + 1, timeline.length)).padStart(2, "0")}</strong>
          {" / "}
          {String(timeline.length).padStart(2, "0")}
          {activeCommit ? (
            <>
              {"  ·  "}
              {activeCommit.shortSha}
            </>
          ) : null}
        </div>

        <div className="speed" role="group" aria-label="Playback speed">
          <span className="speed__label">Rate</span>
          {SPEEDS.map((value) => (
            <button
              key={value}
              type="button"
              className="speed__btn"
              aria-pressed={speed === value}
              onClick={() => onSpeedChange(value)}
            >
              {value}×
            </button>
          ))}
        </div>
      </div>

      <div className="timeline">
        <div className="timeline__rail">
          <div className="timeline__ticks" aria-hidden="true" />
          <div className="timeline__stops">
            {stopPositions.map(({ point, left }) => (
              <button
                key={point.sha}
                type="button"
                className="timeline__stop"
                style={{ left: `${left}%` }}
                data-tooltip={`${point.label} · ${point.score.toFixed(2)}`}
                aria-label={`Jump to turning point at commit ${point.index + 1}: ${point.label}`}
                aria-current={point.index === index}
                onClick={() => onSeek(point.index)}
              />
            ))}
          </div>
          <div className="timeline__baseline" aria-hidden="true" />
          <div
            className="timeline__playhead"
            style={{ left: `${position}%` }}
            aria-hidden="true"
          >
            <span className="timeline__playhead-label">
              {activeCommit ? String(activeCommit.index + 1).padStart(2, "0") : "00"}
            </span>
          </div>
          <input
            className="timeline__range"
            type="range"
            min={0}
            max={lastIndex}
            step={1}
            value={Math.min(index, lastIndex)}
            onChange={(event) => onSeek(Number(event.target.value))}
            aria-label="Scrub through commits"
            aria-valuetext={
              activeCommit
                ? `Commit ${index + 1} of ${timeline.length}: ${activeCommit.subject}`
                : "No commits"
            }
          />
        </div>

        <div className="timeline__labels">
          <span>{timeline.length > 0 ? formatDate(timeline[0].timestamp) : "—"}</span>
          <span>
            {activeCommit ? formatDate(activeCommit.timestamp) : "—"}
          </span>
          <span>
            {timeline.length > 0
              ? formatDate(timeline[timeline.length - 1].timestamp)
              : "—"}
          </span>
        </div>

        <div className="timeline__summary">
          <span>
            {activeCommit
              ? activeCommit.subject
              : "No commits in this window."}
          </span>
          {activeCommit ? (
            <span className={`tag-chip tag-chip--${activeCommit.tag}`}>
              {activeCommit.tag}
            </span>
          ) : null}
        </div>
      </div>
    </section>
  );
}
