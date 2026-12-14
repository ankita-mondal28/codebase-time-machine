import { useMemo, type CSSProperties } from "react";
import type { TimelineCommit } from "../types";
import { buildArchitecture } from "../lib/timelineAnalyzer";
import { formatNumber } from "../lib/format";

interface Props {
  timeline: TimelineCommit[];
  playhead: number;
}

export function ArchitectureMap({ timeline, playhead }: Props) {
  const model = useMemo(
    () => buildArchitecture(timeline, playhead),
    [timeline, playhead],
  );
  const maxModuleChurn = Math.max(
    1,
    ...model.modules.map((module) => module.churn),
  );

  return (
    <section className="panel panel--map" aria-label="File churn architecture map">
      <div className="panel__head">
        <h2 className="panel__title">
          <span className="panel__number">03</span>
          Architecture map
        </h2>
        <span className="panel__meta">
          {model.totalModules} modules · {model.totalFiles} files
        </span>
      </div>

      <div className="map__legend">
        <span className="legend-key">
          <i /> cumulative churn
        </span>
        <span className="legend-key">
          <i className="heat" /> last 8 commits
        </span>
        <span className="legend-key">
          <i className="active" /> at playhead
        </span>
        <span className="map__summary">Grid weight = share of repository churn</span>
      </div>

      {model.modules.length === 0 ? (
        <div className="map__empty">No file diffs are available for this history.</div>
      ) : (
        <div className="map__grid">
          {model.modules.map((module, moduleIndex) => {
            const heatRatio = module.heat / model.maxModuleHeat;
            return (
              <div
                key={module.name}
                className={[
                  "module",
                  module.active ? "is-active" : "",
                  moduleIndex < 2 && model.modules.length > 4 && module.churn > maxModuleChurn * 0.55
                    ? "module--wide"
                    : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                style={{
                  background: `linear-gradient(180deg, rgba(169, 79, 40, ${(
                    heatRatio * 0.12
                  ).toFixed(3)}), transparent 62%), var(--paper)`,
                }}
              >
                <div className="module__head">
                  <span className="module__name" title={module.name}>
                    {module.name}
                  </span>
                  <span className="module__churn">
                    {formatNumber(module.churn)} ln
                  </span>
                </div>
                <ul className="module__files">
                  {module.files.map((file) => {
                    const weight = Math.max(
                      3,
                      Math.round((file.churn / model.maxFileChurn) * 100),
                    );
                    const label = file.path.startsWith(`${module.name}/`)
                      ? file.path.slice(module.name.length + 1)
                      : file.path;
                    return (
                      <li
                        key={file.path}
                        className={`file${file.active ? " is-active" : ""}`}
                        style={
                          {
                            "--weight": `${weight}%`,
                            "--heat": file.heat.toFixed(3),
                          } as CSSProperties
                        }
                        title={`${file.path} · +${file.additions} / −${file.deletions} across ${file.touches} touch${file.touches === 1 ? "" : "es"}`}
                      >
                        <span className="file__path">{label}</span>
                        <span className="file__value">{formatNumber(file.churn)}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
