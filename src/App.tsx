import { useEffect, useMemo, useRef, useState } from "react";
import { ArchitectureMap } from "./components/ArchitectureMap";
import { InflectionIndex } from "./components/InflectionIndex";
import { InspectorDrawer } from "./components/InspectorDrawer";
import { RadioDeck } from "./components/RadioDeck";
import { RepoInput } from "./components/RepoInput";
import { StatusBanner } from "./components/StatusBanner";
import { TimelineScrubber } from "./components/TimelineScrubber";
import {
  deriveRadioSignal,
  isWebAudioSupported,
  RadioEngine,
} from "./lib/audioEngine";
import { formatNumber } from "./lib/format";
import {
  fetchRepositoryTimeline,
  GitHubApiError,
  parseRepoInput,
  type GitHubErrorCode,
} from "./lib/githubClient";
import {
  defaultDatasetId,
  sampleDatasetById,
  sampleDatasets,
} from "./lib/sampleDatasets";
import {
  buildBroadcast,
  countCommitsInWindow,
  detectTurningPoints,
  normalizeTimeline,
  summarizeRepository,
} from "./lib/timelineAnalyzer";
import type { StatusBannerState, TimelineCommit } from "./types";

const MIN_PULSE_MS = 180;

const initialDataset =
  sampleDatasetById(defaultDatasetId) ?? sampleDatasets[0];

const ERROR_HINTS: Record<GitHubErrorCode, string> = {
  "invalid-input": "Use owner/repo, for example vercel/next.js.",
  "not-found": "Check the owner and repository name. A token opens private repositories.",
  "rate-limit": "Wait for the reset, add a read-only token, or open an offline deck.",
  unauthorized: "Remove the token or paste a fresh read-only token.",
  network: "Check the connection. The offline decks need no network.",
  unknown: "Try again, or open an offline deck.",
};

export default function App() {
  const [input, setInput] = useState("");
  const [token, setToken] = useState("");
  const [tokenVisible, setTokenVisible] = useState(false);
  const [depth, setDepth] = useState(48);
  const [loading, setLoading] = useState(false);
  const [datasetId, setDatasetId] = useState(initialDataset.id);
  const [sourceLabel, setSourceLabel] = useState(initialDataset.sourceLabel);
  const [timeline, setTimeline] = useState<TimelineCommit[]>(() =>
    normalizeTimeline(initialDataset.commits),
  );
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 2 | 4>(1);
  const [muted, setMuted] = useState(true);
  const [volume, setVolume] = useState(0.42);
  const [live, setLive] = useState(false);
  const audioSupported = isWebAudioSupported();
  const [status, setStatus] = useState<StatusBannerState>({
    tone: "ready",
    title: `${initialDataset.name} is on the platter.`,
    detail: `${initialDataset.commits.length} commits · ${initialDataset.sourceLabel}`,
  });
  const engineRef = useRef<RadioEngine | null>(null);

  const turningPoints = useMemo(() => detectTurningPoints(timeline), [timeline]);
  const summary = useMemo(() => summarizeRepository(timeline), [timeline]);
  const commit = timeline[index];
  const point = turningPoints.find((entry) => entry.index === index);

  const recentCadence = useMemo(
    () => (commit ? countCommitsInWindow(timeline, index) : 1),
    [timeline, index, commit],
  );

  const signal = useMemo(
    () =>
      deriveRadioSignal(commit, {
        recentCadence,
        isTurningPoint: Boolean(point),
      }),
    [commit, recentCadence, point],
  );
  const broadcast = useMemo(
    () => buildBroadcast(timeline, index, point),
    [timeline, index, point],
  );

  useEffect(() => {
    if (!playing) return;
    if (index >= timeline.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(
      () => setIndex((current) => Math.min(current + 1, timeline.length - 1)),
      Math.max(MIN_PULSE_MS, 1150 / speed),
    );
    return () => window.clearTimeout(timer);
  }, [playing, index, speed, timeline.length]);

  useEffect(() => {
    engineRef.current?.applySignal(signal);
  }, [signal]);

  useEffect(
    () => () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    },
    [],
  );

  const seek = (next: number) => {
    const lastIndex = Math.max(0, timeline.length - 1);
    setIndex(Math.max(0, Math.min(next, lastIndex)));
  };

  const step = (delta: number) => {
    const lastIndex = Math.max(0, timeline.length - 1);
    setIndex((current) => Math.max(0, Math.min(current + delta, lastIndex)));
  };

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (timeline.length > 1 && index >= timeline.length - 1) setIndex(0);
    setPlaying(true);
  };

  const unlockAudio = async () => {
    if (!audioSupported) return;
    if (!engineRef.current) {
      const engine = new RadioEngine();
      engine.setVolume(volume);
      engineRef.current = engine;
    }
    const engine = engineRef.current;
    const started = await engine.unlock();
    if (!started) {
      setStatus({
        tone: "warning",
        title: "Audio did not start in this browser.",
        detail:
          "The timeline, maps and inspector keep working. Tap the power control again to retry.",
      });
      return;
    }
    engine.applySignal(signal);
    setLive(true);
    setMuted(false);
  };

  const changeMuted = (next: boolean) => {
    setMuted(next);
    engineRef.current?.setMuted(next);
  };

  const changeVolume = (next: number) => {
    setVolume(next);
    engineRef.current?.setVolume(next);
  };

  const selectSample = (id: string) => {
    const dataset = sampleDatasetById(id);
    if (!dataset) return;
    setDatasetId(dataset.id);
    setSourceLabel(`${dataset.repo} · ${dataset.sourceLabel}`);
    setTimeline(normalizeTimeline(dataset.commits));
    setIndex(0);
    setPlaying(false);
    setStatus({
      tone: "ready",
      title: `${dataset.name} is on the platter.`,
      detail: dataset.description,
    });
  };

  const loadRepository = async () => {
    if (loading) return;
    setLoading(true);
    setPlaying(false);
    setStatus({
      tone: "working",
      title: "Reading the commit history…",
      detail:
        "GitHub sends the newest commits first. File diffs load with a fixed request budget.",
    });
    try {
      const ref = parseRepoInput(input);
      const result = await fetchRepositoryTimeline(ref, {
        token: token.trim() || undefined,
        maxDetails: depth,
      });
      const nextTimeline = normalizeTimeline(result.commits);
      setDatasetId("");
      setSourceLabel(
        `${ref.slug} · GitHub REST${result.truncated ? " · trimmed" : ""}`,
      );
      setTimeline(nextTimeline);
      setIndex(0);
      const detail = [
        result.truncated
          ? `Newest ${nextTimeline.length} of ${result.listedCount} listed commits · older history trimmed to the request budget`
          : `${nextTimeline.length} commits on the default branch`,
        `file diffs for the newest ${result.detailBudget}`,
        result.warning,
      ]
        .filter(Boolean)
        .join(" · ");
      setStatus({
        tone: result.warning || result.truncated ? "warning" : "ready",
        title: `${ref.slug} is on the platter.`,
        detail,
        hint:
          result.rateRemaining === 0
            ? `Request limit reached · resets at ${new Date(
                result.resetAt ?? Date.now(),
              ).toLocaleTimeString()}`
            : result.rateRemaining !== undefined
              ? `${result.rateRemaining} GitHub requests left this hour`
              : undefined,
      });
    } catch (error) {
      if (error instanceof GitHubApiError) {
        setStatus({
          tone: "error",
          title: error.message,
          detail:
            error.resetAt !== undefined && error.code === "rate-limit"
              ? `The limit resets at ${new Date(error.resetAt).toLocaleTimeString()}.`
              : undefined,
          hint: ERROR_HINTS[error.code],
        });
      } else {
        setStatus({
          tone: "error",
          title: "The repository could not be loaded.",
          detail: "An unexpected error stopped the request.",
          hint: ERROR_HINTS.unknown,
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const metrics: Array<{ label: string; value: string; unit?: string }> = [
    { label: "Commits", value: formatNumber(summary.commits) },
    { label: "Files touched", value: formatNumber(summary.files) },
    { label: "Modules", value: formatNumber(summary.modules) },
    { label: "Lines added", value: formatNumber(summary.additions) },
    { label: "Lines removed", value: formatNumber(summary.deletions) },
    { label: "Span", value: String(summary.spanDays), unit: "days" },
  ];

  return (
    <div className="app-shell">
      <header className="masthead">
        <div className="masthead__grid">
          <div>
            <span className="eyebrow">
              Blame-free architecture radio · field instrument 04
            </span>
            <h1>
              Codebase
              <br />
              <em>Time-Machine</em>
            </h1>
            <p className="masthead__lede">
              Read a repository as a structural timeline instead of a list of
              names. <strong>Every commit is a sample of system behaviour</strong>
              : how far a change reaches, how much it moves, and when the
              architecture changes key. No ranking. No attribution problem.
            </p>
          </div>
          <RepoInput
            input={input}
            onInputChange={setInput}
            onSubmit={loadRepository}
            loading={loading}
            depth={depth}
            onDepthChange={setDepth}
            token={token}
            onTokenChange={setToken}
            tokenVisible={tokenVisible}
            onToggleToken={() => setTokenVisible((current) => !current)}
            datasets={sampleDatasets}
            activeId={datasetId}
            onSelectSample={selectSample}
          />
        </div>
        <div className="metric-strip">
          {metrics.map((metric) => (
            <div className="metric" key={metric.label}>
              <span className="metric__label">{metric.label}</span>
              <span className="metric__value">
                {metric.value}
                {metric.unit ? (
                  <span className="metric__unit">{metric.unit}</span>
                ) : null}
              </span>
            </div>
          ))}
        </div>
      </header>

      <StatusBanner status={status} />

      <main>
        <TimelineScrubber
          timeline={timeline}
          turningPoints={turningPoints}
          index={index}
          playing={playing}
          speed={speed}
          onSeek={seek}
          onStep={step}
          onTogglePlay={togglePlay}
          onSpeedChange={setSpeed}
        />

        <div className="stage-grid">
          <div className="stage-main">
            <ArchitectureMap timeline={timeline} playhead={index} />
            <InflectionIndex
              timeline={timeline}
              points={turningPoints}
              activeIndex={index}
              onSelect={seek}
            />
          </div>

          <div className="rail">
            <RadioDeck
              broadcast={broadcast}
              signal={signal}
              live={live}
              muted={muted}
              volume={volume}
              onUnlock={unlockAudio}
              onMutedChange={changeMuted}
              onVolumeChange={changeVolume}
              audioSupported={audioSupported}
            />
            <InspectorDrawer
              commit={commit}
              point={point}
              timeline={timeline}
              onStep={step}
              onTogglePlay={togglePlay}
              playing={playing}
            />
          </div>
        </div>
      </main>

      <footer className="site-foot">
        <span>
          Source <strong>{sourceLabel}</strong>
        </span>
        <span>Cumulative churn is structural, never personal.</span>
        <span>Analysis runs locally in this browser.</span>
        <span>Web Audio · no recordings, no uploads</span>
      </footer>
    </div>
  );
}
