import type { Broadcast } from "../lib/timelineAnalyzer";
import type { RadioSignal } from "../lib/audioEngine";

interface Props {
  broadcast: Broadcast;
  signal: RadioSignal;
  live: boolean;
  muted: boolean;
  volume: number;
  onUnlock: () => void;
  onMutedChange: (muted: boolean) => void;
  onVolumeChange: (volume: number) => void;
  audioSupported: boolean;
}

export function RadioDeck({
  broadcast,
  signal,
  live,
  muted,
  volume,
  onUnlock,
  onMutedChange,
  onVolumeChange,
  audioSupported,
}: Props) {
  const sounding = live && !muted;
  const buttonLabel = !live ? "Sound on" : muted ? "Unmute" : "Mute";

  return (
    <section
      className={`panel deck${sounding ? " is-live" : ""}`}
      aria-label="Blame-free architecture radio"
    >
      <div className="panel__head">
        <h2 className="panel__title">
          <span className="panel__number">04</span>
          Architecture radio
        </h2>
        <span className="panel__meta">Web Audio</span>
      </div>

      <div className="deck__dial">
        <button
          type="button"
          className={`power${sounding ? " is-live" : ""}`}
          onClick={() => {
            if (!live) {
              onUnlock();
              return;
            }
            onMutedChange(!muted);
          }}
          aria-pressed={sounding}
          aria-label={!live ? "Start ambient audio" : muted ? "Unmute audio" : "Mute audio"}
          disabled={!audioSupported}
          title={audioSupported ? "Audio starts after your first tap" : "This browser has no Web Audio support"}
        >
          <span className="power__glyph" aria-hidden="true">
            {sounding ? "◉" : "◌"}
          </span>
          <span>{buttonLabel}</span>
        </button>

        <div className="deck__volume">
          <span className="deck__volume-head">
            <label htmlFor="master-volume">Master volume</label>
            <span className="mono">{Math.round(volume * 100)}%</span>
          </span>
          <input
            id="master-volume"
            className="volume-slider"
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(event) => onVolumeChange(Number(event.target.value))}
          />
          <span className="deck__note">
            Ambience follows structure, never people.
          </span>
        </div>
      </div>

      <div className="deck__readout">
        <div className="deck__kicker">
          <span className="wave" aria-hidden="true">
            <i /> <i /> <i /> <i /> <i />
          </span>
          Field broadcast
        </div>
        <h3 className="deck__headline">{broadcast.headline}</h3>
        <p className="deck__detail">{broadcast.detail}</p>
        <span className="deck__phase">{broadcast.phase}</span>
      </div>

      <div className="deck__signals">
        <div className="signal">
          <span className="signal__label">Pulse</span>
          <span className="signal__value">
            {signal.cadenceLabel} · {(signal.pulseInterval / 1000).toFixed(1)}s
          </span>
        </div>
        <div className="signal">
          <span className="signal__label">Stereo spread</span>
          <span className="signal__value">
            {Math.round(signal.spread * 100)}% · {signal.chord.length} voices
          </span>
        </div>
        <div className="signal">
          <span className="signal__label">Timbre</span>
          <span className="signal__value">{signal.timbre}</span>
        </div>
        <div className="signal">
          <span className="signal__label">Filter</span>
          <span className="signal__value">
            {Math.round(signal.filterCutoff)} Hz
          </span>
        </div>
      </div>

      <div className="deck__foot">
        <span>{sounding ? "Transmitting" : live ? "Muted" : "Awaiting gesture"}</span>
        <span className="deck__note">{signal.timbreLabel}</span>
      </div>
    </section>
  );
}
