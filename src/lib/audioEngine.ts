import type { StructuralTag, TimelineCommit } from "../types";
import { clamp01 } from "./timelineAnalyzer";

type AudioContextConstructor = new () => AudioContext;

const getAudioContextClass = (): AudioContextConstructor | undefined => {
  if (typeof window === "undefined") return undefined;
  const candidate =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioContextConstructor })
      .webkitAudioContext;
  return candidate;
};

export const isWebAudioSupported = (): boolean =>
  Boolean(getAudioContextClass());

export interface RadioSignal {
  pulseInterval: number;
  filterCutoff: number;
  spread: number;
  intensity: number;
  timbre: StructuralTag;
  timbreLabel: string;
  chord: number[];
  rootMidi: number;
  cadenceLabel: string;
}

const PENTATONIC = [0, 2, 3, 7, 9];

const TIMBRE_LABELS: Record<StructuralTag, string> = {
  feature: "Open fifth, warm triangle",
  refactor: "Even sine, narrow overtone",
  tests: "Reed-like odd harmonics",
  "config-deps": "Metal bar, high overtone",
  "docs-chore": "Pure sine, low energy",
};

const TIMBRE_WAVES: Record<StructuralTag, OscillatorType> = {
  feature: "triangle",
  refactor: "sine",
  tests: "square",
  "config-deps": "sawtooth",
  "docs-chore": "sine",
};

const hashString = (input: string): number => {
  let hash = 2166136261;
  for (let cursor = 0; cursor < input.length; cursor += 1) {
    hash ^= input.charCodeAt(cursor);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

const cadenceLabelFor = (interval: number): string => {
  if (interval < 380) return "Dense pulse";
  if (interval < 620) return "Active cadence";
  if (interval < 900) return "Measured cadence";
  return "Spacious cadence";
};

export interface RadioSignalOptions {
  recentCadence?: number;
  isTurningPoint?: boolean;
}

export const deriveRadioSignal = (
  commit: TimelineCommit | undefined,
  options: RadioSignalOptions = {},
): RadioSignal => {
  if (!commit) {
    return {
      pulseInterval: 1100,
      filterCutoff: 760,
      spread: 0.2,
      intensity: 0.2,
      timbre: "docs-chore",
      timbreLabel: TIMBRE_LABELS["docs-chore"],
      chord: [0, 7, 12],
      rootMidi: 50,
      cadenceLabel: "Standby cadence",
    };
  }

  const spread = clamp01((commit.breadth - 1) / 4);
  const recent = Math.max(1, options.recentCadence ?? 1);
  const pulseInterval = Math.round(
    Math.max(260, Math.min(1250, 1320 - recent * 82)),
  );
  const intensity = clamp01(
    Math.log1p(commit.churn) / Math.log1p(900) + (options.isTurningPoint ? 0.12 : 0),
  );
  const filterCutoff = Math.round(
    520 + spread * 2400 + intensity * 620 + (options.isTurningPoint ? 180 : 0),
  );
  const rootMidi =
    48 + PENTATONIC[hashString(commit.shortSha) % PENTATONIC.length];
  const chord = [0, 7, 12];
  if (spread > 0.45) chord.push(16);
  if (spread > 0.8) chord.push(19);

  return {
    pulseInterval,
    filterCutoff,
    spread,
    intensity,
    timbre: commit.tag,
    timbreLabel: TIMBRE_LABELS[commit.tag],
    chord,
    rootMidi,
    cadenceLabel: cadenceLabelFor(pulseInterval),
  };
};

const midiToFrequency = (midi: number): number =>
  440 * Math.pow(2, (midi - 69) / 12);

interface Voice {
  oscillator: OscillatorNode;
  harmonic: OscillatorNode;
  gain: GainNode;
  panner: StereoPannerNode;
  panSign: number;
}

export class RadioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private voices: Voice[] = [];
  private schedulerTimer: number | null = null;
  private nextTickAt = 0;
  private muted = true;
  private volume = 0.42;
  private disposed = false;
  private signal: RadioSignal = deriveRadioSignal(undefined);

  async unlock(): Promise<boolean> {
    if (this.disposed) return false;
    const ContextClass = getAudioContextClass();
    if (!ContextClass) return false;

    if (!this.context) {
      try {
        this.context = new ContextClass();
      } catch {
        return false;
      }
      const context = this.context;
      this.master = context.createGain();
      this.master.gain.value = 0;
      this.filter = context.createBiquadFilter();
      this.filter.type = "lowpass";
      this.filter.frequency.value = this.signal.filterCutoff;
      this.filter.Q.value = 0.6;
      this.filter.connect(this.master);
      this.master.connect(context.destination);

      const panSigns = [-1, 1, 0.55, -0.55];
      for (let voiceIndex = 0; voiceIndex < 4; voiceIndex += 1) {
        const oscillator = context.createOscillator();
        oscillator.type = "sine";
        const harmonic = context.createOscillator();
        harmonic.type = "sine";
        const gain = context.createGain();
        gain.gain.value = 0.0001;
        const panner = context.createStereoPanner();
        panner.pan.value = 0;
        oscillator.connect(gain);
        harmonic.connect(gain);
        gain.connect(panner);
        panner.connect(this.filter);
        oscillator.start();
        harmonic.start();
        this.voices.push({
          oscillator,
          harmonic,
          gain,
          panner,
          panSign: panSigns[voiceIndex] ?? 0,
        });
      }

      this.nextTickAt = context.currentTime + 0.4;
      this.schedulerTimer = window.setInterval(() => this.schedule(), 90);
      this.applySignal(this.signal);
    }

    try {
      await this.context.resume();
    } catch {
      return false;
    }

    this.muted = false;
    this.rampMaster();
    return true;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.rampMaster();
  }

  setVolume(volume: number): void {
    this.volume = clamp01(volume);
    this.rampMaster();
  }

  applySignal(signal: RadioSignal): void {
    this.signal = signal;
    const context = this.context;
    if (!context || !this.filter) return;

    const now = context.currentTime;
    this.filter.frequency.setTargetAtTime(signal.filterCutoff, now, 0.4);

    this.voices.forEach((voice, voiceIndex) => {
      const offset = signal.chord[voiceIndex] ?? signal.chord[0];
      const midi = signal.rootMidi + offset;
      const frequency = midiToFrequency(midi);
      voice.oscillator.type = TIMBRE_WAVES[signal.timbre];
      voice.oscillator.frequency.setTargetAtTime(frequency, now, 0.5);
      voice.harmonic.type = "sine";
      voice.harmonic.frequency.setTargetAtTime(frequency * 2, now, 0.5);

      const base = voiceIndex === 0 ? 0.075 : 0.045;
      const target = signal.intensity * base;
      voice.gain.gain.setTargetAtTime(Math.max(0.0001, target), now, 0.6);

      const pan = clamp01(signal.spread) * 0.72 * voice.panSign;
      voice.panner.pan.setTargetAtTime(pan, now, 0.5);
    });
  }

  dispose(): void {
    this.disposed = true;
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.voices.forEach((voice) => {
      try {
        voice.oscillator.stop();
        voice.harmonic.stop();
      } catch {
        return;
      }
    });
    this.voices = [];
    if (this.context) {
      void this.context.close();
      this.context = null;
    }
    this.master = null;
    this.filter = null;
  }

  private rampMaster(): void {
    const context = this.context;
    if (!context || !this.master) return;
    const now = context.currentTime;
    const target = this.muted ? 0 : Math.max(0.0001, this.volume * 0.9);
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(target, now, 0.18);
  }

  private schedule(): void {
    const context = this.context;
    if (!context || this.muted) return;
    const lookahead = 0.16;
    if (this.nextTickAt < context.currentTime - 0.5) {
      this.nextTickAt = context.currentTime + 0.05;
    }
    while (this.nextTickAt < context.currentTime + lookahead) {
      this.scheduleTick(this.nextTickAt);
      this.nextTickAt += this.signal.pulseInterval / 1000;
    }
  }

  private scheduleTick(at: number): void {
    const context = this.context;
    if (!context || !this.filter) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const panner = context.createStereoPanner();
    oscillator.type = "sine";
    const tickMidi =
      this.signal.rootMidi + 24 + (this.signal.spread > 0.5 ? 7 : 12);
    oscillator.frequency.setValueAtTime(midiToFrequency(tickMidi), at);
    const peak = 0.028 + this.signal.intensity * 0.05;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.26);
    panner.pan.value = this.signal.spread * 0.5;
    oscillator.connect(gain);
    gain.connect(panner);
    panner.connect(this.filter);
    oscillator.start(at);
    oscillator.stop(at + 0.32);
  }
}
