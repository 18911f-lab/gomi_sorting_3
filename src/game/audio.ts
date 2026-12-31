// Procedural Web Audio API audio engine — zero external files, mobile-friendly.
// SFX stay instant/dry for snappy feedback.
// BGM emulates Nintendo DS ARM7 sound hardware without heavy .sf2 downloads:
//   - Tiny nearest-neighbor, bit-quantized looped PCM wavetables (EP, bass, bell, koto)
//   - PSG pulse channels (12.5% / 25% / 50% duty cycles) for lead, harmony & fast arps
//   - Stepped LFSR white & metallic noise channels (snare, clap, shaker, hats, noise toms)
//   - DS master bus: handheld HPF -> presence peak -> 9/10-bit WaveShaper DAC -> ~32kHz Nyquist LPF

import { readStorageFlag, STORAGE_KEYS, writeStorageFlag } from './storage';

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

export type BgmMood = 'off' | 'match' | 'urgent' | 'fever' | 'dojo';

const midiToHz = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

interface DsPcmSample {
  buffer: AudioBuffer;
  baseHz: number;
}

interface ChipBar {
  bass: number; // MIDI root note (octave 2/3)
  chord: readonly number[]; // 3-note MIDI voicing for DS EP stabs & PSG arpeggio
  altBass?: number; // Turnaround half-bar bass
  altChord?: readonly number[]; // Turnaround half-bar chord
  chorusType: 'A' | 'B' | 'C'; // Per-bar EP rhythm pattern for Chorus & Fever
}

// 16-bar original cute DS Idol-Pop theme in C major (in key with dunk chimes).
// Uses crisp 3-note EP voicings and A/B/C chorus rhythm patterns for open, punchy mids.
const MATCH_BARS: readonly ChipBar[] = [
  // Verse A (bars 0-7)
  { bass: 41, chord: [57, 60, 64], chorusType: 'A' }, // 1: Fmaj7 (A3 C4 E4)
  { bass: 43, chord: [53, 59, 62], chorusType: 'B' }, // 2: G7 (F3 B3 D4)
  {
    bass: 40,
    chord: [55, 59, 62], // 3: Em7 (G3 B3 D4)
    altBass: 45,
    altChord: [55, 61, 64], // -> A7 (G3 C#4 E4)
    chorusType: 'A',
  },
  {
    bass: 38,
    chord: [53, 57, 60], // 4: Dm7 (F3 A3 C4)
    altBass: 43,
    altChord: [53, 59, 62], // -> G7 (F3 B3 D4)
    chorusType: 'C',
  },
  { bass: 41, chord: [57, 60, 64], chorusType: 'A' }, // 5: Fmaj7
  { bass: 43, chord: [53, 59, 62], chorusType: 'B' }, // 6: G7
  {
    bass: 40,
    chord: [55, 59, 62], // 7: Em7
    altBass: 45,
    altChord: [55, 61, 64], // -> A7
    chorusType: 'A',
  },
  {
    bass: 38,
    chord: [53, 57, 60], // 8: Dm7
    altBass: 43,
    altChord: [53, 59, 62], // -> G7 launch into Chorus!
    chorusType: 'C',
  },
  // Chorus B (bars 8-15)
  { bass: 41, chord: [57, 60, 64], chorusType: 'A' }, // 9: Fmaj7
  { bass: 41, chord: [56, 60, 62], chorusType: 'B' }, // 10: Fm6 (Ab3 C4 D4)
  { bass: 40, chord: [55, 59, 62], chorusType: 'A' }, // 11: Em7 (G3 B3 D4)
  {
    bass: 45,
    chord: [55, 60, 64], // 12: Am7 (G3 C4 E4)
    altBass: 45,
    altChord: [55, 61, 64], // -> A7 (G3 C#4 E4)
    chorusType: 'C',
  },
  { bass: 38, chord: [53, 57, 60], chorusType: 'A' }, // 13: Dm7 (F3 A3 C4)
  { bass: 43, chord: [53, 59, 64], chorusType: 'B' }, // 14: G13 (F3 B3 E4)
  {
    bass: 36,
    chord: [52, 55, 59], // 15: Cmaj7 (E3 G3 B3)
    altBass: 45,
    altChord: [52, 55, 61], // -> A7 (E3 G3 C#4)
    chorusType: 'A',
  },
  {
    bass: 38,
    chord: [53, 57, 60], // 16: Dm7 (F3 A3 C4)
    altBass: 43,
    altChord: [53, 59, 62], // -> G7 back to Verse!
    chorusType: 'C',
  },
];

// Singable, rest-filled cute DS Idol-Pop motif (16 sixteenth steps per bar; 0 = rest)
const MATCH_LEAD: readonly (readonly number[])[] = [
  // Verse A — bouncy jump-and-rest call & response
  [76, 0, 0, 72, 0, 0, 76, 0, 79, 0, 0, 0, 0, 0, 0, 0], // 0: Mi-Do-Mi-So! (rest)
  [77, 0, 0, 74, 0, 0, 77, 0, 81, 0, 79, 0, 0, 0, 0, 0], // 1: Fa-Re-Fa-La So!
  [79, 0, 0, 0, 76, 0, 79, 0, 81, 0, 0, 0, 76, 0, 79, 0], // 2: So - Mi-So La - Mi-So
  [77, 0, 0, 0, 81, 0, 77, 0, 79, 0, 0, 0, 0, 0, 74, 76], // 3: Fa - La-Fa So! (pickup)
  [76, 0, 0, 72, 0, 0, 76, 0, 79, 0, 84, 0, 0, 0, 0, 0], // 4: Mi-Do-Mi-So Do^!
  [83, 0, 79, 0, 77, 0, 74, 0, 76, 0, 79, 0, 81, 0, 0, 0], // 5: Si-So-Fa-Re Mi-So-La
  [79, 0, 0, 0, 83, 0, 79, 0, 81, 0, 0, 0, 79, 0, 76, 0], // 6: So - Si-So La - So-Mi
  [77, 0, 81, 0, 79, 0, 77, 0, 79, 0, 81, 0, 83, 0, 0, 0], // 7: Launch up into Chorus!
  // Chorus B — soaring hook + Fm6 heart-squeeze + joyful sparkle endings
  [84, 0, 0, 0, 83, 0, 81, 0, 79, 0, 81, 0, 84, 0, 0, 0], // 8: Do^ - Si-La So-La-Do^!
  [84, 0, 0, 0, 80, 0, 0, 0, 84, 0, 86, 0, 84, 0, 0, 0], // 9: Do^ - Ab! Do^-Re^-Do^
  [83, 0, 0, 0, 79, 0, 83, 0, 86, 0, 0, 0, 83, 0, 0, 0], // 10: Si - So-Si Re^ - Si
  [84, 0, 83, 0, 81, 0, 79, 0, 81, 0, 0, 0, 0, 0, 0, 0], // 11: Do^-Si-La-So La! (bell run!)
  [77, 0, 0, 81, 0, 0, 84, 0, 88, 0, 0, 0, 86, 0, 0, 0], // 12: Fa-La-Do^-Mi^ - Re^
  [88, 0, 0, 0, 86, 0, 83, 0, 84, 0, 83, 0, 79, 0, 0, 0], // 13: Mi^ - Re^-Si Do^-Si-So
  [79, 0, 81, 0, 84, 0, 0, 0, 88, 0, 86, 0, 85, 0, 0, 0], // 14: So-La-Do^ Mi^-Re^-Db^
  [86, 0, 84, 0, 83, 0, 81, 0, 79, 0, 0, 0, 0, 0, 0, 0], // 15: Re^-Do^-Si-La So! (bell run!)
];

// Gentle twinkling harmony accents (Chorus + Urgent/Fever)
const MATCH_HARMONY: readonly (readonly number[])[] = [
  [0, 0, 0, 0, 0, 0, 0, 0, 76, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 77, 0, 74, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 73, 0, 0, 0, 73, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 74, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 76, 0, 79, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 71, 0, 74, 0, 77, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 73, 0, 0, 0, 76, 0, 73, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 74, 0, 77, 0, 79, 0, 0, 0],
  [79, 0, 0, 0, 79, 0, 76, 0, 76, 0, 76, 0, 79, 0, 0, 0],
  [80, 0, 0, 0, 74, 0, 0, 0, 80, 0, 80, 0, 80, 0, 0, 0],
  [79, 0, 0, 0, 74, 0, 79, 0, 83, 0, 0, 0, 79, 0, 0, 0],
  [79, 0, 79, 0, 76, 0, 72, 0, 76, 0, 0, 0, 0, 0, 0, 0],
  [72, 0, 0, 77, 0, 0, 81, 0, 84, 0, 0, 0, 81, 0, 0, 0],
  [83, 0, 0, 0, 83, 0, 79, 0, 79, 0, 77, 0, 74, 0, 0, 0],
  [76, 0, 76, 0, 79, 0, 0, 0, 85, 0, 81, 0, 81, 0, 0, 0],
  [81, 0, 81, 0, 79, 0, 77, 0, 74, 0, 0, 0, 0, 0, 0, 0],
];

// Sparkling DS descending/ascending piano-bell runs fired at phrase endings (bars 3, 7, 11, 15)
const SPARKLE_RUNS: Readonly<Record<number, readonly number[]>> = {
  3: [83, 81, 79, 77, 74, 71], // G7 twinkle down
  7: [79, 81, 83, 84, 86, 88], // Launch up into Chorus!
  11: [88, 86, 85, 81, 79, 76], // A7 jazzy idol cascade!
  15: [86, 84, 83, 81, 79, 77], // Turnaround sparkle back to Verse!
};

// Light, playful idol-pop bass bounce (1 = root, 2 = octave, 3 = 5th, 0 = rest)
const CHIP_BASS: readonly number[] = [1, 0, 0, 0, 3, 0, 2, 0, 1, 0, 0, 0, 3, 0, 0, 0];
const FEVER_CHIP_BASS: readonly number[] = [1, 0, 2, 0, 3, 0, 2, 0, 1, 0, 2, 0, 3, 0, 2, 0];

// Bouncy block chord comping (0 = rest, 1 = strong, 2 = weak, 3 = strong held 4 steps)
// Verse leans on beats 2 & 4 to keep beats 1 & 3 clear for bass + kick + lead.
const EP_GROOVE: readonly number[] = [0, 0, 2, 0, 1, 0, 2, 0, 0, 0, 2, 0, 1, 0, 2, 0];
const CHORUS_EP_GROOVE: Readonly<Record<'A' | 'B' | 'C', readonly number[]>> = {
  A: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 2, 0, 0, 0, 1, 0],
  B: [0, 0, 1, 0, 0, 0, 3, 0, 0, 0, 0, 0, 1, 0, 0, 0],
  C: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
};

// 4-bar DS wafu / koto dojo loop (Hirajoshi-inspired D minor)
const DOJO_ROOTS: readonly number[] = [50, 48, 46, 48];
const DOJO_KOTO: readonly (readonly number[])[] = [
  [62, 0, 69, 0, 74, 0, 69, 65, 64, 0, 62, 0, 57, 0, 0, 0],
  [60, 0, 67, 0, 72, 0, 67, 64, 62, 0, 60, 0, 55, 0, 57, 0],
  [58, 0, 65, 0, 70, 0, 65, 62, 60, 0, 58, 0, 53, 0, 57, 0],
  [60, 0, 64, 0, 67, 0, 69, 0, 74, 0, 72, 0, 69, 0, 64, 0],
];

const LOOKAHEAD_SEC = 0.12;
const SCHEDULER_TICK_MS = 25;

const isMatchFamily = (m: BgmMood): boolean =>
  m === 'match' || m === 'urgent' || m === 'fever';

export function getDefaultBgmTranspose(mood: BgmMood): number {
  switch (mood) {
    case 'fever':
      return 1; // Db major (+2 semitone lift from B!)
    case 'match':
    case 'urgent':
      return -1; // B major
    default:
      return 0;
  }
}

function createPulseWave(ctx: BaseAudioContext, duty: number, harmonics = 28): PeriodicWave {
  const real = new Float32Array(harmonics + 1);
  const imag = new Float32Array(harmonics + 1);
  for (let n = 1; n <= harmonics; n++) {
    real[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
  }
  return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
}

// Quantizer curve approximating DS 9–10bit PWM DAC grit (zero runtime CPU overhead)
function createDsQuantizerCurve(bits = 9): Float32Array<ArrayBuffer> {
  const len = 2048;
  const curve = new Float32Array(new ArrayBuffer(len * 4));
  const halfLevels = Math.pow(2, bits - 1);
  for (let i = 0; i < len; i++) {
    const x = (i * 2) / (len - 1) - 1;
    curve[i] = Math.max(-1, Math.min(1, Math.round(x * halfLevels) / halfLevels));
  }
  return curve;
}

// Tiny single-cycle nearest-neighbor, quantized DS-style PCM wavetable
function createDsPcmCycle(
  ctx: BaseAudioContext,
  targetBaseHz: number,
  hold: number,
  quantLevels: number,
  sampleFn: (phase: number) => number,
): DsPcmSample {
  const cycleLen = Math.max(24, Math.round(ctx.sampleRate / targetBaseHz));
  const buf = ctx.createBuffer(1, cycleLen, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let peak = 0.001;
  const raw = new Float32Array(cycleLen);
  for (let i = 0; i < cycleLen; i++) {
    // Sample-and-hold (no interpolation) bakes authentic DS aliasing crunch right into the buffer
    const heldIdx = Math.floor(i / hold) * hold;
    const phase = heldIdx / cycleLen;
    const v = sampleFn(phase);
    raw[i] = v;
    const av = Math.abs(v);
    if (av > peak) peak = av;
  }
  for (let i = 0; i < cycleLen; i++) {
    const norm = (raw[i] / peak) * 0.85;
    data[i] = Math.round(norm * quantLevels) / quantLevels;
  }
  return { buffer: buf, baseHz: ctx.sampleRate / cycleLen };
}

// 15-bit pseudo-LFSR stepped white noise (classic DS/GBA ch.14 crunchy noise)
function createLfsrWhiteBuffer(ctx: BaseAudioContext, durSec: number, hold: number): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * durSec);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let reg = 0x7fff;
  let val = 1;
  for (let i = 0; i < len; i++) {
    if (i % hold === 0) {
      const bit = ((reg >> 0) ^ (reg >> 1)) & 1;
      reg = (reg >> 1) | (bit << 14);
      val = reg & 1 ? 0.9 : -0.9;
    }
    data[i] = val;
  }
  return buf;
}

// Short 93-step periodic LFSR metallic noise (classic DS/NES ch.15 hats & shakers)
function createLfsrMetalBuffer(ctx: BaseAudioContext, hold: number): AudioBuffer {
  const steps = 93;
  const len = steps * hold;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let reg = 0x4001;
  let val = 1;
  for (let i = 0; i < len; i++) {
    if (i % hold === 0) {
      const bit = ((reg >> 0) ^ (reg >> 6)) & 1;
      reg = (reg >> 1) | (bit << 14);
      val = reg & 1 ? 0.85 : -0.85;
    }
    data[i] = val;
  }
  return buf;
}

export class ArcadeAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private lfsrWhite: AudioBuffer | null = null;
  private lfsrMetal: AudioBuffer | null = null;
  private pulse125: PeriodicWave | null = null;
  private pulse25: PeriodicWave | null = null;
  private pulse50: PeriodicWave | null = null;
  private pcmEp: DsPcmSample | null = null;
  private pcmBass: DsPcmSample | null = null;
  private pcmBell: DsPcmSample | null = null;
  private pcmKoto: DsPcmSample | null = null;
  private bgmBus: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private bgmDelay: DelayNode | null = null;
  private bgmDelaySend: GainNode | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private nextNoteTime = 0;
  private bgmMood: BgmMood = 'off';
  private bgmTransposeOverride: number | null = null;
  public muted = false;
  public bgmMuted = false;

  constructor() {
    this.muted = readStorageFlag(STORAGE_KEYS.muted, false);
    this.bgmMuted = readStorageFlag(STORAGE_KEYS.bgmMuted, false);
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    writeStorageFlag(STORAGE_KEYS.muted, muted);
    if (!muted) {
      this.unlock();
      this.syncBgmTimer();
    } else {
      this.stopBgmTimer();
    }
  }

  public setBgmMuted(muted: boolean) {
    this.bgmMuted = muted;
    writeStorageFlag(STORAGE_KEYS.bgmMuted, muted);
    if (!muted) {
      this.unlock();
      this.syncBgmTimer();
    } else {
      this.stopBgmTimer();
    }
  }

  public getBgmTranspose(): number {
    return this.bgmTransposeOverride ?? getDefaultBgmTranspose(this.bgmMood);
  }

  public setBgmTranspose(semitones: number | null) {
    this.bgmTransposeOverride =
      semitones === null ? null : Math.max(-12, Math.min(12, Math.round(semitones)));
  }

  public setBgmMood(mood: BgmMood) {
    if (this.bgmMood === mood) return;
    const prev = this.bgmMood;
    this.bgmMood = mood;
    // Keep the 16-bar loop rolling seamlessly across match <-> urgent <-> fever
    if (!(isMatchFamily(prev) && isMatchFamily(mood))) {
      this.bgmStep = 0;
      if (this.ctx) {
        this.nextNoteTime = this.ctx.currentTime + 0.04;
      }
    }
    this.updateBgmColor(mood);
    this.syncBgmTimer();
  }

  private getBgmBpm(mood: BgmMood): number {
    switch (mood) {
      case 'fever':
        return 172;
      case 'urgent':
        return 166;
      case 'match':
        return 160;
      case 'dojo':
        return 96;
      default:
        return 0;
    }
  }

  private getBgmColor(mood: BgmMood) {
    // Tighter handheld DS ceiling for punchy, rough lo-fi bite
    const cutoff =
      mood === 'fever' ? 12400 : mood === 'urgent' ? 11600 : mood === 'dojo' ? 8800 : 11200;
    const gain = mood === 'off' ? 0.0001 : mood === 'fever' ? 0.32 : mood === 'dojo' ? 0.27 : 0.3;
    // Near-dry slap send (removes echoey wash while keeping crisp snap)
    const delaySend = mood === 'dojo' ? 0.045 : mood === 'fever' ? 0.018 : 0.012;
    const slapTime = mood === 'dojo' ? 0.095 : 0.064;
    return { cutoff, gain, delaySend, slapTime };
  }

  private updateBgmColor(mood: BgmMood) {
    if (!this.ctx || !this.bgmFilter || !this.bgmBus || !this.bgmDelaySend) return;
    const now = this.ctx.currentTime;
    const { cutoff, gain, delaySend, slapTime } = this.getBgmColor(mood);

    this.bgmFilter.frequency.cancelScheduledValues(now);
    this.bgmFilter.frequency.setTargetAtTime(cutoff, now, 0.08);
    this.bgmBus.gain.cancelScheduledValues(now);
    this.bgmBus.gain.setTargetAtTime(gain, now, 0.05);
    this.bgmDelaySend.gain.setTargetAtTime(delaySend, now, 0.08);

    if (this.bgmDelay) {
      this.bgmDelay.delayTime.setTargetAtTime(slapTime, now, 0.1);
    }
  }

  private stopBgmTimer() {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.ctx && this.bgmBus) {
      this.bgmBus.gain.cancelScheduledValues(this.ctx.currentTime);
      this.bgmBus.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.035);
    }
  }

  private syncBgmTimer() {
    if (this.muted || this.bgmMuted || this.bgmMood === 'off') {
      this.stopBgmTimer();
      return;
    }
    this.updateBgmColor(this.bgmMood);
    if (this.bgmTimer !== null) return;
    if (this.ctx) {
      this.nextNoteTime = Math.max(this.nextNoteTime, this.ctx.currentTime + 0.04);
    }
    this.bgmTimer = window.setInterval(() => this.schedulerTick(), SCHEDULER_TICK_MS);
  }

  private schedulerTick() {
    if (this.muted || this.bgmMuted || this.bgmMood === 'off') return;
    const ctx = this.ready();
    if (!ctx) return;
    const bpm = this.getBgmBpm(this.bgmMood);
    if (bpm <= 0) return;

    const sixteenth = 60 / bpm / 4;
    if (this.nextNoteTime < ctx.currentTime - 0.08 || this.nextNoteTime > ctx.currentTime + 1.0) {
      this.nextNoteTime = ctx.currentTime + 0.04;
    }

    while (this.nextNoteTime < ctx.currentTime + LOOKAHEAD_SEC) {
      const step = this.bgmStep;
      if (this.bgmMood === 'dojo') {
        this.scheduleDojoStep(ctx, step, this.nextNoteTime, sixteenth);
      } else {
        this.scheduleDsMatchStep(ctx, step, this.nextNoteTime, sixteenth, this.bgmMood);
      }
      this.nextNoteTime += sixteenth;
      this.bgmStep = (this.bgmStep + 1) % 256; // 16 bars * 16 steps
    }
  }

  private scheduleDsMatchStep(
    ctx: BaseAudioContext,
    globalStep: number,
    t: number,
    stepDur: number,
    mood: 'match' | 'urgent' | 'fever',
  ) {
    if (!this.bgmBus) return;
    const barIdx = Math.floor(globalStep / 16) % MATCH_BARS.length;
    const step = globalStep % 16;
    const bar = MATCH_BARS[barIdx];
    const isChorus = barIdx >= 8;
    const isFever = mood === 'fever';
    const isUrgent = mood === 'urgent';
    const tr = this.bgmTransposeOverride ?? getDefaultBgmTranspose(mood);
    const useAlt = bar.altBass !== undefined && bar.altChord !== undefined && step >= 8;
    const rootMidi = (useAlt ? bar.altBass! : bar.bass) + tr;
    const chordMidis = (useAlt ? bar.altChord! : bar.chord).map((m) => m + tr);

    const isOddBar = barIdx % 2 === 1;
    const isChorusTomBreak = barIdx === 11 && step >= 12;
    const kickHit =
      !isChorusTomBreak &&
      (isFever
        ? step % 4 === 0 || (isOddBar && step === 14)
        : step === 0 ||
          step === 8 ||
          (isChorus && (step === 6 || (isOddBar && step === 14))) ||
          (!isChorus && isOddBar && step === 10) ||
          (isUrgent && step === 14));

    // --- PCM Channels (Ch 0–7): Dry, Crisp DS Idol Piano + Deep Sustained Bass ---
    const useChorusGroove = isFever || isChorus;
    const epGroove = useChorusGroove ? CHORUS_EP_GROOVE[bar.chorusType] : EP_GROOVE;
    const epHit = epGroove[step];
    if (epHit > 0 && this.pcmEp) {
      const dur = useChorusGroove
        ? stepDur * (epHit === 3 ? 3.85 : epHit === 1 ? 0.92 : 0.8)
        : stepDur * (epHit === 1 ? 1.05 : 0.68);
      // Trim EP slightly on beats 1 & 3 so kick + bass + lead never stack into clipping
      const downbeatTrim = step === 0 || step === 8 ? 0.78 : 1.0;
      const vol = (epHit === 2 ? 0.056 : 0.086) * downbeatTrim * (isFever ? 1.08 : isChorus ? 1.04 : 0.96);
      const epPans = [-0.36, 0.08, 0.38];
      chordMidis.forEach((m, idx) => {
        this.dsPcmVoice(ctx, this.pcmEp!, t, midiToHz(m), dur, vol, 4600, false, 1.0, epPans[idx % epPans.length]);
      });
    }

    const bassPattern = isFever ? FEVER_CHIP_BASS : CHIP_BASS;
    const bassType = bassPattern[step];
    if (bassType > 0 && this.pcmBass) {
      const bassMidi = bassType === 2 ? rootMidi + 12 : bassType === 3 ? rootMidi + 7 : rootMidi;
      // Full sustained bass foundation (1.8 steps = 0.45 beats in match/urgent) strictly centered mono
      this.dsByonBass(
        ctx,
        this.pcmBass,
        t,
        midiToHz(bassMidi),
        stepDur * (isFever ? 1.45 : 1.8),
        isFever ? 0.4 : 0.38,
        bassType === 2,
        kickHit,
      );
    }

    // Main singable melody: crisp thin-harmonic DS Piano + dry PSG edge (centered for clear hook)
    const rawLeadMidi = MATCH_LEAD[barIdx][step];
    if (rawLeadMidi > 0) {
      const leadMidi = rawLeadMidi + tr;
      const isHeld =
        step + 1 < 16 && MATCH_LEAD[barIdx][step + 1] === 0 && step + 2 < 16 && MATCH_LEAD[barIdx][step + 2] === 0;
      const dur = stepDur * (isHeld ? 1.85 : 0.98);

      if (this.pcmEp) {
        this.dsPcmVoice(ctx, this.pcmEp, t, midiToHz(leadMidi), dur, isChorus ? 0.135 : 0.122, 6000, false, 1.0, 0);
      }
      // Thin dry PSG pulse edge with crisp attack/release
      this.chipPulse(ctx, t, midiToHz(leadMidi), dur * 0.72, this.pulse25, isFever ? 0.068 : 0.052, isHeld, false, 0);
      if (isFever && isChorus) {
        this.chipPulse(ctx, t, midiToHz(leadMidi + 12), dur * 0.48, this.pulse125, 0.032, false, false, 0.28);
      }
    }

    // Signature crisp DS runs on bars 3, 7, 11, 15 (gentle L->R stereo sweep)
    const runNotes = SPARKLE_RUNS[barIdx];
    if (runNotes && step >= 10 && step < 10 + runNotes.length) {
      const runIdx = step - 10;
      const runMidi = runNotes[runIdx] + tr;
      const runPan = -0.38 + (runIdx / Math.max(1, runNotes.length - 1)) * 0.76;
      if (this.pcmBell) {
        this.dsPcmVoice(ctx, this.pcmBell, t, midiToHz(runMidi), stepDur * 1.12, isFever ? 0.104 : 0.082, 7600, false, 1.0, runPan);
      }
      if (this.pcmEp) {
        this.dsPcmVoice(ctx, this.pcmEp, t, midiToHz(runMidi), stepDur * 0.72, 0.06, 6200, false, 1.0, runPan);
      }
    }

    // Tight PSG rapid chord arpeggio shifted to beats 2 & 4, panned right (clear bar 12 beat 4 for tom roll)
    if (!isChorusTomBreak && (isChorus || isFever || isUrgent) && (step === 4 || step === 12)) {
      const arpNotes = chordMidis.map((m) => m + 12);
      this.chipChordArp(
        ctx,
        t,
        arpNotes,
        stepDur * 2.65,
        isFever ? 0.038 : isChorus ? 0.028 : 0.022,
        isFever ? 0.024 : 0.032,
        0.42,
      );
    }

    // Harmony panned left for clear stereo separation above 150Hz
    const rawHarmMidi = MATCH_HARMONY[barIdx][step];
    if (rawHarmMidi > 0 && (isChorus || isUrgent || isFever)) {
      this.chipPulse(
        ctx,
        t,
        midiToHz(rawHarmMidi + tr),
        stepDur * 0.9,
        this.pulse50,
        isFever ? 0.04 : 0.028,
        false,
        false,
        -0.42,
      );
    }

    // --- Noise Channels (Ch 14–15): Reference-tuned Drum Kit (A/B/C/D + 6kHz+ white hats + 400->200Hz toms) ---
    const isPhraseStart = step === 0 && (barIdx === 0 || barIdx === 8);
    const isHalfTurn = barIdx === 3 || barIdx === 11;
    const isFullTurn = barIdx === 7 || barIdx === 15;

    // 1) Airy white-noise crash cymbal on loop start (bar 0) and Chorus drop (bar 8)
    if (isPhraseStart) {
      this.dsCrash(ctx, t, barIdx === 8 ? (isFever ? 0.078 : 0.066) : 0.054);
    }

    // 2) Clean mono sine kick (130Hz -> 60Hz, short ~0.085s decay)
    if (kickHit) {
      const kickAccent = step === 0 || step === 8 ? 1.0 : 0.82;
      this.dsKick(ctx, t, (isFever ? 0.36 : 0.34) * kickAccent);
    }

    // 3) High drums A/B/D: bright snare (A ~0.1s), wider layered clap (B ~0.11-0.12s), soft ghost (D ~0.07s)
    const backbeat = step === 4 || step === 12;
    const isChorusTomRoll = barIdx === 11;
    // Double-clap ("パパン！") on 8th-note positions 6 & 7 (steps 10 & 12) of bars 2, 6, 10, 14
    const isDoubleClapBar = barIdx === 1 || barIdx === 5 || barIdx === 9 || barIdx === 13;
    const snareFill =
      (isFullTurn && (step === 14 || step === 15) && isFever) ||
      (barIdx === 3 && step === 15 && !isFever);
    if (backbeat && !isFullTurn && !(isChorusTomRoll && step === 12)) {
      const isSecondDoubleClap = isDoubleClapBar && step === 12;
      const snareScale = isSecondDoubleClap ? 0.68 : 1.0;
      this.dsLfsrSnare(ctx, t, (isFever ? 0.19 : 0.16) * snareScale, isChorus || isFever);
      if (isChorus || isFever || isUrgent || isSecondDoubleClap) {
        this.dsClap(
          ctx,
          t,
          isSecondDoubleClap
            ? isFever ? 0.14 : isChorus ? 0.128 : 0.116
            : isFever ? 0.128 : isChorus ? 0.116 : 0.102,
          isSecondDoubleClap,
        );
      }
    } else if (backbeat && isFullTurn) {
      this.dsLfsrSnare(ctx, t, isFever ? 0.19 : 0.16, false);
    } else if (isChorusTomRoll && step === 12) {
      // Backbeat clap layered cleanly at the start of the bar 12 -> 13 tom roll
      this.dsClap(ctx, t, isFever ? 0.132 : isChorus ? 0.12 : 0.106, false);
    } else if (isDoubleClapBar && step === 10) {
      // First clap on position 6 (3拍裏 -> 4拍表 "パパン！")
      this.dsClap(ctx, t, isFever ? 0.128 : isChorus ? 0.116 : 0.102, false);
    } else if (snareFill) {
      this.dsLfsrSnare(ctx, t, step === 15 ? 0.15 : 0.115, false);
    } else if ((step === 7 || step === 15) && !isFullTurn && !isHalfTurn) {
      // Type D soft short ghost note (~0.07s)
      this.dsLfsrSnare(ctx, t, isChorus || isFever ? 0.05 : 0.036, false, true);
    }

    // 4) High-passed white-noise hi-hats (>= 6.2kHz, ~0.05s crisp grains), panned slightly off-center
    const isOffbeatOpen = step % 4 === 2;
    const isDownbeat = step === 0 || step === 8;
    if (!isChorusTomBreak) {
      if (isChorus || isFever || isUrgent) {
        if (isOffbeatOpen) {
          this.dsMetalHat(ctx, t, true, isFever ? 0.08 : 0.066, isFever ? 1.15 : 1.02, 0.34);
          if (isChorus || isFever) {
            this.dsTambourine(ctx, t, isFever ? 0.058 : 0.044, -0.38);
          }
        } else if (step % 2 === 0 && !isDownbeat) {
          this.dsMetalHat(ctx, t, false, 0.044, 1.18, 0.3);
        } else if ((isFever || isChorus) && !isDownbeat) {
          this.dsMetalHat(ctx, t, false, step % 4 === 3 ? 0.032 : 0.024, 1.38, -0.22);
        }
      } else {
        if (isOffbeatOpen) {
          this.dsMetalHat(ctx, t, true, 0.058, 1.05, 0.32);
        } else if (step === 4 || step === 12) {
          this.dsMetalHat(ctx, t, false, 0.034, 1.2, 0.28);
        } else if (step === 7 || step === 15) {
          this.dsMetalHat(ctx, t, false, 0.026, 1.4, -0.2);
        }
      }
    }

    // 5) Type C darker short low-mid knock (drum_C: ~490–620Hz rounded body, ~0.068s), gently panned L/R
    if (!isFullTurn && !isHalfTurn) {
      if (!isChorus && (step === 3 || (isOddBar && step === 11) || (!isOddBar && step === 14))) {
        this.dsWoodblock(ctx, t, step === 3 ? 610 : 510, isUrgent ? 0.082 : 0.07, step === 3 ? -0.3 : 0.3);
      } else if (isChorus && (step === 1 || step === 11)) {
        this.dsWoodblock(ctx, t, step === 1 ? 620 : 520, isFever ? 0.076 : 0.064, step === 1 ? -0.32 : 0.32);
      }
    }

    // 6) Fat rounded descending tom fills (reference 400Hz -> 200Hz & 260Hz -> 145Hz punch), sweeping L->R
    if (isChorusTomRoll && step >= 12) {
      // 5-hit descending round tom roll (matched in volume to the other fills) launching bar 12 -> 13
      const tomStartHz = [400, 345, 290, 250];
      const tomRates = [1.02, 0.9, 0.78, 0.68];
      const tomPans = [-0.4, -0.15, 0.12, 0.34];
      const tomVols = [0.195, 0.207, 0.219, 0.231];
      const i = step - 12;
      this.dsNoiseTom(ctx, t, tomRates[i], tomVols[i], tomStartHz[i], tomPans[i]);
      if (step === 15) {
        this.dsNoiseTom(ctx, t + stepDur * 0.5, 0.6, 0.24, 220, 0.42);
      }
    } else if (isFullTurn && step >= 12 && !isFever) {
      const tomStartHz = [390, 330, 270, 225];
      const tomRates = [0.98, 0.86, 0.74, 0.62];
      const tomPans = [-0.35, -0.12, 0.14, 0.36];
      const i = step - 12;
      this.dsNoiseTom(ctx, t, tomRates[i], 0.195 + i * 0.012, tomStartHz[i], tomPans[i]);
    } else if (barIdx === 3 && (step === 13 || step === 14) && !isFever) {
      this.dsNoiseTom(
        ctx,
        t,
        step === 13 ? 0.96 : 0.74,
        0.165,
        step === 13 ? 380 : 250,
        step === 13 ? -0.25 : 0.25,
      );
    }
  }

  private scheduleDojoStep(ctx: BaseAudioContext, globalStep: number, t: number, stepDur: number) {
    if (!this.bgmBus) return;
    const barIdx = Math.floor(globalStep / 16) % DOJO_ROOTS.length;
    const step = globalStep % 16;
    const rootMidi = DOJO_ROOTS[barIdx];

    // DS PCM shamisen/bass pulse
    if (this.pcmBass && (step === 0 || step === 8 || step === 14)) {
      const midi = step === 14 ? rootMidi + 7 : rootMidi;
      this.dsPcmVoice(ctx, this.pcmBass, t, midiToHz(midi), stepDur * 1.45, step === 0 ? 0.24 : 0.16, 1550, false);
    }

    // DS PCM koto + subtle 12.5% pulse harmonic edge
    const kotoMidi = DOJO_KOTO[barIdx][step];
    if (kotoMidi > 0) {
      if (this.pcmKoto) {
        this.dsPcmVoice(ctx, this.pcmKoto, t, midiToHz(kotoMidi), stepDur * 1.65, 0.16, 4200, true, 1.022);
      }
      this.chipPulse(ctx, t, midiToHz(kotoMidi + 12), stepDur * 0.62, this.pulse125, 0.036, false, false);
    }

    // Taiko + crunchy LFSR metallic shaker & wooden hyoshigi click
    if (step === 0 || step === 10) {
      this.dsKick(ctx, t, step === 0 ? 0.28 : 0.2);
    }
    if (step === 4 || step === 12) {
      this.dsMetalHat(ctx, t, false, 0.075, 0.82);
      this.chipPulse(ctx, t, 1480, 0.026, this.pulse125, 0.044, false, false);
    } else if (step % 4 === 2) {
      this.dsMetalHat(ctx, t, false, 0.038, 1.25);
    }
  }

  // ---- DS Hybrid Voice Primitives ----

  private routeToBus(ctx: BaseAudioContext, node: AudioNode, pan = 0, withDelay = false) {
    if (!this.bgmBus) return;
    if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(panner);
      panner.connect(this.bgmBus);
      if (withDelay && this.bgmDelaySend) panner.connect(this.bgmDelaySend);
    } else {
      node.connect(this.bgmBus);
      if (withDelay && this.bgmDelaySend) node.connect(this.bgmDelaySend);
    }
  }

  private dsPcmVoice(
    ctx: BaseAudioContext,
    sample: DsPcmSample,
    t: number,
    freq: number,
    dur: number,
    vol: number,
    lpStartHz: number,
    withDelay: boolean,
    startBend = 1.0,
    pan = 0,
  ) {
    if (!this.bgmBus) return;
    const src = ctx.createBufferSource();
    src.buffer = sample.buffer;
    src.loop = true;

    const rate = Math.max(0.1, freq / sample.baseHz);
    if (startBend !== 1.0) {
      src.playbackRate.setValueAtTime(rate * startBend, t);
      src.playbackRate.setValueAtTime(rate, t + 0.025);
    } else {
      src.playbackRate.setValueAtTime(rate, t);
    }

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(lpStartHz, t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(920, lpStartHz * 0.45), t + dur);

    // Fastest attack & crisp note separation
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.002);
    g.gain.exponentialRampToValueAtTime(vol * 0.34, t + Math.min(dur * 0.32, 0.085));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(lp);
    lp.connect(g);
    this.routeToBus(ctx, g, pan, withDelay);

    src.start(t);
    src.stop(t + dur + 0.012);
  }

  private dsByonBass(
    ctx: BaseAudioContext,
    sample: DsPcmSample,
    t: number,
    freq: number,
    dur: number,
    vol: number,
    isAccent: boolean,
    duckForKick = false,
  ) {
    if (!this.bgmBus) return;
    // Slight sidechain offset so bass never peaks on the exact millisecond of a kick hit
    const startAt = duckForKick ? t + 0.014 : t;
    const attack = duckForKick ? 0.014 : 0.004;

    // Restrained single-voice low harmonic layer (keeps <150Hz tight & centered mono)
    const src = ctx.createBufferSource();
    src.buffer = sample.buffer;
    src.loop = true;

    const rate = Math.max(0.1, freq / sample.baseHz);
    const startMult = isAccent ? 0.985 : 0.99;
    src.playbackRate.setValueAtTime(rate * startMult, startAt);
    src.playbackRate.exponentialRampToValueAtTime(rate, startAt + 0.016);

    // Smooth lowpass 500–800Hz (zero honky resonance)
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 1.0;
    lp.frequency.setValueAtTime(isAccent ? 780 : 620, startAt);
    lp.frequency.exponentialRampToValueAtTime(isAccent ? 560 : 480, startAt + Math.max(0.08, dur * 0.9));

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, startAt);
    g.gain.linearRampToValueAtTime(vol * 0.24, startAt + attack);
    g.gain.setValueAtTime(vol * 0.2, startAt + Math.max(attack + 0.005, dur * 0.72));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(lp);
    lp.connect(g);
    g.connect(this.bgmBus);

    // Overwhelmingly strong, sustained sine fundamental (mono foundation)
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq * startMult, startAt);
    sub.frequency.exponentialRampToValueAtTime(freq, startAt + 0.016);

    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.0001, startAt);
    sg.gain.linearRampToValueAtTime(vol * 0.88, startAt + attack);
    sg.gain.setValueAtTime(vol * 0.76, startAt + Math.max(attack + 0.005, dur * 0.78));
    sg.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    sub.connect(sg);
    sg.connect(this.bgmBus);

    src.start(startAt);
    sub.start(startAt);
    src.stop(t + dur + 0.015);
    sub.stop(t + dur + 0.015);
  }

  private chipPulse(
    ctx: BaseAudioContext,
    t: number,
    freq: number,
    dur: number,
    wave: PeriodicWave | null,
    vol: number,
    vibrato: boolean,
    withDelay: boolean,
    pan = 0,
  ) {
    if (!this.bgmBus) return;
    const osc = ctx.createOscillator();
    if (wave) osc.setPeriodicWave(wave);
    else osc.type = 'square';
    osc.frequency.setValueAtTime(freq, t);

    if (vibrato && dur > 0.16) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 6.2;
      lfoGain.gain.setValueAtTime(0, t);
      lfoGain.gain.setValueAtTime(0, t + 0.07);
      lfoGain.gain.linearRampToValueAtTime(freq * 0.011, t + 0.14);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + dur + 0.015);
    }

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.002);
    g.gain.setValueAtTime(vol * 0.68, t + Math.min(dur * 0.3, 0.042));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(g);
    this.routeToBus(ctx, g, pan, withDelay);

    osc.start(t);
    osc.stop(t + dur + 0.015);
  }

  private chipChordArp(
    ctx: BaseAudioContext,
    t: number,
    midis: readonly number[],
    dur: number,
    vol: number,
    hopSec: number,
    pan = 0,
  ) {
    if (!this.bgmBus || midis.length === 0) return;
    const osc = ctx.createOscillator();
    if (this.pulse125) osc.setPeriodicWave(this.pulse125);
    else osc.type = 'square';

    let cursor = t;
    let i = 0;
    while (cursor < t + dur) {
      osc.frequency.setValueAtTime(midiToHz(midis[i % midis.length]), cursor);
      cursor += hopSec;
      i++;
    }

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.002);
    g.gain.setValueAtTime(vol * 0.62, t + dur * 0.58);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(g);
    this.routeToBus(ctx, g, pan, false);

    osc.start(t);
    osc.stop(t + dur + 0.012);
  }

  private dsKick(ctx: BaseAudioContext, t: number, vol: number) {
    if (!this.bgmBus) return;
    // Reference-tuned mono kick: deep sub sweep (130->60Hz) + short warm 250->135Hz beater punch
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(132, t);
    osc.frequency.exponentialRampToValueAtTime(60, t + 0.068);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol * 0.92, t + 0.0025);
    g.gain.exponentialRampToValueAtTime(vol * 0.14, t + 0.072);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.092);

    osc.connect(g);
    g.connect(this.bgmBus);
    osc.start(t);
    osc.stop(t + 0.1);

    // Tight low-mid woody attack (matches reference WAV's strong 200-260Hz -> 130Hz knock)
    const knock = ctx.createOscillator();
    knock.type = 'sine';
    knock.frequency.setValueAtTime(255, t);
    knock.frequency.exponentialRampToValueAtTime(135, t + 0.036);

    const kg = ctx.createGain();
    kg.gain.setValueAtTime(0.0001, t);
    kg.gain.linearRampToValueAtTime(vol * 0.42, t + 0.002);
    kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.044);

    knock.connect(kg);
    kg.connect(this.bgmBus);
    knock.start(t);
    knock.stop(t + 0.05);
  }

  private dsLfsrSnare(ctx: BaseAudioContext, t: number, vol: number, big: boolean, ghost = false) {
    if (!this.bgmBus) return;
    // Reference-tuned drum_A (warm 550-620Hz mid snap + tight 310->155Hz chest) & drum_D (soft ghost ~0.064s)
    if (this.lfsrWhite) {
      const taps = big && !ghost ? [0, 0.008] : [0];
      taps.forEach((off, idx) => {
        const src = ctx.createBufferSource();
        src.buffer = this.lfsrWhite;
        src.playbackRate.setValueAtTime(idx === 0 ? 0.86 : 1.04, t + off);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(ghost ? 980 : 1280, t + off);
        bp.frequency.exponentialRampToValueAtTime(ghost ? 560 : 620, t + off + (ghost ? 0.048 : 0.082));
        bp.Q.value = ghost ? 1.35 : 0.95;

        const g = ctx.createGain();
        const dur = ghost ? 0.062 : idx === taps.length - 1 ? 0.095 : 0.018;
        g.gain.setValueAtTime(vol * (idx === taps.length - 1 ? 0.96 : 0.56), t + off);
        g.gain.exponentialRampToValueAtTime(0.0001, t + off + dur);

        src.connect(bp);
        bp.connect(g);
        this.routeToBus(ctx, g, ghost ? -0.18 : 0, false);
        src.start(t + off);
        src.stop(t + off + dur + 0.01);
      });

      // Subtle upper wire crack so the snare cuts cleanly without harshness
      if (!ghost) {
        const top = ctx.createBufferSource();
        top.buffer = this.lfsrWhite;
        top.playbackRate.setValueAtTime(1.18, t);
        const tbp = ctx.createBiquadFilter();
        tbp.type = 'bandpass';
        tbp.frequency.value = 2600;
        tbp.Q.value = 1.2;
        const tg = ctx.createGain();
        tg.gain.setValueAtTime(vol * 0.28, t);
        tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
        top.connect(tbp);
        tbp.connect(tg);
        this.routeToBus(ctx, tg, 0, false);
        top.start(t);
        top.stop(t + 0.062);
      }
    }

    if (ghost) return;

    // Punchy rounded drum_A chest (310Hz -> 155Hz)
    const blip = ctx.createOscillator();
    blip.type = 'sine';
    blip.frequency.setValueAtTime(310, t);
    blip.frequency.exponentialRampToValueAtTime(155, t + 0.042);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.0001, t);
    bg.gain.linearRampToValueAtTime(vol * 0.62, t + 0.002);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.052);
    blip.connect(bg);
    bg.connect(this.bgmBus);
    blip.start(t);
    blip.stop(t + 0.06);
  }

  private dsClap(ctx: BaseAudioContext, t: number, vol: number, accented = false) {
    if (!this.bgmBus || !this.lfsrWhite) return;
    // Hybrid drum_B warm mid body (560Hz) + bright crisp higher-pitched clap snap with gentle L/R width
    const offsets = accented ? [0, 0.011, 0.022] : [0, 0.008, 0.017];
    const pans = [-0.22, 0.22, 0];
    offsets.forEach((off, idx) => {
      const src = ctx.createBufferSource();
      src.buffer = this.lfsrWhite!;
      src.playbackRate.setValueAtTime(1.18 + idx * 0.12, t + off);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = (accented ? 2250 : 2520) + idx * 230;
      bp.Q.value = 1.1;

      const isLast = idx === offsets.length - 1;
      const dur = isLast ? (accented ? 0.108 : 0.088) : 0.014;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol * (isLast ? 0.96 : 0.64), t + off);
      g.gain.exponentialRampToValueAtTime(0.0001, t + off + dur);

      src.connect(bp);
      bp.connect(g);
      this.routeToBus(ctx, g, pans[idx], false);
      src.start(t + off);
      src.stop(t + off + dur + 0.01);
    });

    // Warm drum_B chest resonance (~560Hz -> 360Hz) so the clap sits inside the same kit as snare/toms
    const body = ctx.createOscillator();
    body.type = 'sine';
    body.frequency.setValueAtTime(accented ? 560 : 590, t);
    body.frequency.exponentialRampToValueAtTime(340, t + 0.048);
    const bodyG = ctx.createGain();
    bodyG.gain.setValueAtTime(0.0001, t);
    bodyG.gain.linearRampToValueAtTime(vol * (accented ? 0.42 : 0.34), t + 0.003);
    bodyG.gain.exponentialRampToValueAtTime(0.0001, t + 0.068);
    body.connect(bodyG);
    this.routeToBus(ctx, bodyG, 0, false);
    body.start(t);
    body.stop(t + 0.075);
  }

  private dsTambourine(ctx: BaseAudioContext, t: number, vol: number, pan = -0.36) {
    if (!this.bgmBus || !this.lfsrWhite) return;
    // Crisp high jingle grain burst panned left to balance hi-hats
    const src = ctx.createBufferSource();
    src.buffer = this.lfsrWhite;
    src.playbackRate.setValueAtTime(1.65, t);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7200;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);

    src.connect(hp);
    hp.connect(g);
    this.routeToBus(ctx, g, pan, false);
    src.start(t);
    src.stop(t + 0.068);
  }

  private dsWoodblock(ctx: BaseAudioContext, t: number, freq: number, vol: number, pan = 0) {
    if (!this.bgmBus) return;
    // Reference-tuned drum_C: warm rounded low-mid knock (~490–620Hz, short ~0.068s, dark above 2kHz)
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.24, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.78, t + 0.038);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = Math.max(900, freq * 2.1);
    lp.Q.value = 1.2;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol * 1.12, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.072);

    osc.connect(lp);
    lp.connect(g);
    this.routeToBus(ctx, g, pan, false);
    osc.start(t);
    osc.stop(t + 0.078);
  }

  private dsCrash(ctx: BaseAudioContext, t: number, vol: number) {
    if (!this.bgmBus || !this.lfsrWhite) return;
    // Airy white-noise crash (>= 6kHz)
    const src = ctx.createBufferSource();
    src.buffer = this.lfsrWhite;
    src.playbackRate.setValueAtTime(1.15, t);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(6000, t);
    hp.frequency.exponentialRampToValueAtTime(7200, t + 0.22);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(vol * 0.28, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);

    src.connect(hp);
    hp.connect(g);
    this.routeToBus(ctx, g, 0.14, false);
    src.start(t);
    src.stop(t + 0.26);
  }

  private dsMetalHat(ctx: BaseAudioContext, t: number, open: boolean, vol: number, rate: number, pan = 0.3) {
    if (!this.bgmBus || !this.lfsrWhite) return;
    // Subtle feathery white-noise hat (>= 6.2kHz, tight ~0.04–0.056s grains so warm drum bodies lead)
    const src = ctx.createBufferSource();
    src.buffer = this.lfsrWhite;
    src.playbackRate.setValueAtTime(rate, t);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = open ? 6200 : 6800;

    const g = ctx.createGain();
    const dur = open ? 0.056 : 0.038;
    g.gain.setValueAtTime(vol * 0.86, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(hp);
    hp.connect(g);
    this.routeToBus(ctx, g, pan, false);
    src.start(t);
    src.stop(t + dur + 0.008);
  }

  private dsNoiseTom(ctx: BaseAudioContext, t: number, rate: number, vol: number, startHz = 400, pan = 0) {
    if (!this.bgmBus) return;
    // Reference-tuned fat round tom: thick sine core + subtle triangle skin (exact 1-octave drop, e.g. 400->200Hz)
    const endHz = Math.max(95, startHz * 0.5);
    const body = ctx.createOscillator();
    body.type = 'sine';
    body.frequency.setValueAtTime(startHz, t);
    body.frequency.exponentialRampToValueAtTime(endHz, t + 0.082);

    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.0001, t);
    bg.gain.linearRampToValueAtTime(vol * 1.12, t + 0.002);
    bg.gain.exponentialRampToValueAtTime(vol * 0.2, t + 0.072);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.112);
    body.connect(bg);
    this.routeToBus(ctx, bg, pan, false);
    body.start(t);
    body.stop(t + 0.12);

    // Light warm triangle overtone for classic pop-drum roundness (keeps fizz minimal)
    const harm = ctx.createOscillator();
    harm.type = 'triangle';
    harm.frequency.setValueAtTime(startHz, t);
    harm.frequency.exponentialRampToValueAtTime(endHz, t + 0.07);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = Math.max(680, startHz * 2.2);

    const hg = ctx.createGain();
    hg.gain.setValueAtTime(0.0001, t);
    hg.gain.linearRampToValueAtTime(vol * 0.28, t + 0.002);
    hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.068);
    harm.connect(lp);
    lp.connect(hg);
    this.routeToBus(ctx, hg, pan, false);
    harm.start(t);
    harm.stop(t + 0.076);

    // Warm woody drumhead transient (~520–680Hz, matching drum_C / reference tom attacks)
    if (!this.lfsrWhite) return;
    const src = ctx.createBufferSource();
    src.buffer = this.lfsrWhite;
    src.playbackRate.setValueAtTime(rate, t);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = Math.max(520, startHz * 1.65);
    bp.Q.value = 1.45;

    const g = ctx.createGain();
    g.gain.setValueAtTime(vol * 0.34, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.036);

    src.connect(bp);
    bp.connect(g);
    this.routeToBus(ctx, g, pan, false);
    src.start(t);
    src.stop(t + 0.044);
  }

  // ---- Context & DS Master Bus Setup ----

  private initDsAssets(ctx: BaseAudioContext) {
    this.pulse125 = createPulseWave(ctx, 0.125);
    this.pulse25 = createPulseWave(ctx, 0.25);
    this.pulse50 = createPulseWave(ctx, 0.5);

    // Gritty DS Idol Piano / Electric Key (coarser sample-and-hold + quantization)
    this.pcmEp = createDsPcmCycle(
      ctx,
      261.63,
      5,
      24,
      (p) =>
        Math.sin(2 * Math.PI * p) * 0.62 +
        Math.sin(4 * Math.PI * p) * 0.38 +
        Math.sin(6 * Math.PI * p) * 0.28 +
        Math.sin(8 * Math.PI * p) * 0.18 +
        Math.sin(12 * Math.PI * p) * 0.12,
    );
    this.pcmBass = createDsPcmCycle(
      ctx,
      130.81,
      5,
      20,
      (p) =>
        (2 * p - 1) * 0.78 +
        (p < 0.25 ? 0.55 : -0.22) +
        Math.sin(2 * Math.PI * p) * 0.35,
    );
    this.pcmBell = createDsPcmCycle(
      ctx,
      523.25,
      4,
      24,
      (p) =>
        Math.sin(2 * Math.PI * p) * 0.7 +
        Math.sin(4 * Math.PI * p) * 0.35 +
        Math.sin(6 * Math.PI * p) * 0.42 +
        Math.sin(12 * Math.PI * p) * 0.15,
    );
    this.pcmKoto = createDsPcmCycle(
      ctx,
      261.63,
      5,
      20,
      (p) =>
        (p < 0.22 ? 0.9 : -0.45 + p * 0.5) * 0.6 +
        Math.sin(2 * Math.PI * p) * 0.45 +
        Math.sin(6 * Math.PI * p) * 0.22,
    );

    this.lfsrWhite = createLfsrWhiteBuffer(ctx, 0.5, 4);
    this.lfsrMetal = createLfsrMetalBuffer(ctx, 2);
  }

  public static async renderBgmWav(
    mood: Exclude<BgmMood, 'off'>,
    transpose?: number,
    loops = 1,
    sampleRate = 44100,
  ): Promise<Blob> {
    const temp = new ArcadeAudio();
    const bpm = temp.getBgmBpm(mood);
    const stepDur = 60 / bpm / 4;
    const stepsPerLoop = mood === 'dojo' ? DOJO_ROOTS.length * 16 : MATCH_BARS.length * 16;
    const safeLoops = Math.max(1, Math.min(4, Math.round(loops)));
    const totalSteps = stepsPerLoop * safeLoops;
    const tailSec = 0.55;
    const durationSec = totalSteps * stepDur + tailSec;
    const offline = new OfflineAudioContext(2, Math.ceil(durationSec * sampleRate), sampleRate);

    temp.bgmMood = mood;
    temp.setBgmTranspose(transpose ?? getDefaultBgmTranspose(mood));
    temp.initDsAssets(offline);
    temp.createBgmBus(offline);

    // Apply target mood bus parameters right at sample 0 (no ramp delay)
    const { cutoff, gain, delaySend, slapTime } = temp.getBgmColor(mood);
    temp.bgmFilter?.frequency.setValueAtTime(cutoff, 0);
    temp.bgmBus?.gain.setValueAtTime(gain, 0);
    temp.bgmDelaySend?.gain.setValueAtTime(delaySend, 0);
    temp.bgmDelay?.delayTime.setValueAtTime(slapTime, 0);

    for (let step = 0; step < totalSteps; step++) {
      const t = step * stepDur;
      if (mood === 'dojo') {
        temp.scheduleDojoStep(offline, step, t, stepDur);
      } else {
        temp.scheduleDsMatchStep(offline, step, t, stepDur, mood);
      }
    }

    const rendered = await offline.startRendering();
    return audioBufferToWavBlob(rendered);
  }

  public static renderBgmMidi(
    mood: Exclude<BgmMood, 'off'>,
    transpose?: number,
    loops = 1,
  ): Blob {
    const temp = new ArcadeAudio();
    const bpm = temp.getBgmBpm(mood);
    const tr = Math.max(-12, Math.min(12, Math.round(transpose ?? getDefaultBgmTranspose(mood))));
    const safeLoops = Math.max(1, Math.min(4, Math.round(loops)));
    const TPQ = 480;
    const stepTicks = TPQ / 4; // 120 ticks per 16th note
    const clampMidi = (m: number) => Math.max(0, Math.min(127, Math.round(m)));
    const clampVel = (v: number) => Math.max(1, Math.min(127, Math.round(v)));

    const leadNotes: MidiNoteEvent[] = [];
    const epNotes: MidiNoteEvent[] = [];
    const bassNotes: MidiNoteEvent[] = [];
    const harmNotes: MidiNoteEvent[] = [];
    const bellNotes: MidiNoteEvent[] = [];
    const arpNotes: MidiNoteEvent[] = [];
    const drumNotes: MidiNoteEvent[] = [];

    if (mood === 'dojo') {
      const stepsPerLoop = DOJO_ROOTS.length * 16;
      const totalSteps = stepsPerLoop * safeLoops;
      for (let globalStep = 0; globalStep < totalSteps; globalStep++) {
        const barIdx = Math.floor(globalStep / 16) % DOJO_ROOTS.length;
        const step = globalStep % 16;
        const rootMidi = DOJO_ROOTS[barIdx] + tr;
        const tick = globalStep * stepTicks;

        if (step === 0 || step === 8 || step === 14) {
          const midi = step === 14 ? rootMidi + 7 : rootMidi;
          bassNotes.push({ tick, dur: Math.round(stepTicks * 1.45), note: clampMidi(midi), vel: step === 0 ? 102 : 80 });
        }
        const kotoMidi = DOJO_KOTO[barIdx][step];
        if (kotoMidi > 0) {
          leadNotes.push({ tick, dur: Math.round(stepTicks * 1.55), note: clampMidi(kotoMidi + tr), vel: 96 });
        }
        if (step === 0 || step === 10) {
          drumNotes.push({ tick, dur: 90, note: 36, vel: step === 0 ? 108 : 88 });
        }
        if (step === 4 || step === 12) {
          drumNotes.push({ tick, dur: 60, note: 76, vel: 88 });
        } else if (step % 4 === 2) {
          drumNotes.push({ tick, dur: 60, note: 42, vel: 58 });
        }
      }
      return buildMidiBlob({
        bpm,
        tpq: TPQ,
        tracks: [
          { name: 'Koto Lead', channel: 0, program: 107, notes: leadNotes },
          { name: 'Shamisen Bass', channel: 2, program: 106, notes: bassNotes },
          { name: 'Dojo Drums', channel: 9, notes: drumNotes },
        ],
      });
    }

    const isFever = mood === 'fever';
    const isUrgent = mood === 'urgent';
    const totalSteps = MATCH_BARS.length * 16 * safeLoops;

    for (let globalStep = 0; globalStep < totalSteps; globalStep++) {
      const barIdx = Math.floor(globalStep / 16) % MATCH_BARS.length;
      const step = globalStep % 16;
      const bar = MATCH_BARS[barIdx];
      const isChorus = barIdx >= 8;
      const isOddBar = barIdx % 2 === 1;
      const tick = globalStep * stepTicks;

      const useAlt = bar.altBass !== undefined && bar.altChord !== undefined && step >= 8;
      const rootMidi = (useAlt ? bar.altBass! : bar.bass) + tr;
      const chordMidis = (useAlt ? bar.altChord! : bar.chord).map((m) => m + tr);

      const isChorusTomBreak = barIdx === 11 && step >= 12;
      const kickHit =
        !isChorusTomBreak &&
        (isFever
          ? step % 4 === 0 || (isOddBar && step === 14)
          : step === 0 ||
            step === 8 ||
            (isChorus && (step === 6 || (isOddBar && step === 14))) ||
            (!isChorus && isOddBar && step === 10) ||
            (isUrgent && step === 14));

      // EP chords
      const useChorusGroove = isFever || isChorus;
      const epGroove = useChorusGroove ? CHORUS_EP_GROOVE[bar.chorusType] : EP_GROOVE;
      const epHit = epGroove[step];
      if (epHit > 0) {
        const durSteps = useChorusGroove ? (epHit === 3 ? 3.85 : epHit === 1 ? 0.95 : 0.85) : epHit === 1 ? 1.15 : 0.72;
        const downbeatTrim = step === 0 || step === 8 ? 0.78 : 1.0;
        const vel = clampVel((epHit === 2 ? 64 : 92) * downbeatTrim * (isFever ? 1.08 : isChorus ? 1.04 : 0.98));
        chordMidis.forEach((m) => {
          epNotes.push({ tick, dur: Math.round(stepTicks * durSteps), note: clampMidi(m), vel });
        });
      }

      // Bass
      const bassPattern = isFever ? FEVER_CHIP_BASS : CHIP_BASS;
      const bassType = bassPattern[step];
      if (bassType > 0) {
        const bassMidi = bassType === 2 ? rootMidi + 12 : bassType === 3 ? rootMidi + 7 : rootMidi;
        bassNotes.push({
          tick,
          dur: Math.round(stepTicks * (isFever ? 1.45 : 1.8)),
          note: clampMidi(bassMidi),
          vel: clampVel(bassType === 2 ? 108 : 98),
        });
      }

      // Lead melody
      const rawLeadMidi = MATCH_LEAD[barIdx][step];
      if (rawLeadMidi > 0) {
        const isHeld =
          step + 1 < 16 && MATCH_LEAD[barIdx][step + 1] === 0 && step + 2 < 16 && MATCH_LEAD[barIdx][step + 2] === 0;
        const durSteps = isHeld ? 1.9 : 1.0;
        leadNotes.push({
          tick,
          dur: Math.round(stepTicks * durSteps),
          note: clampMidi(rawLeadMidi + tr),
          vel: isChorus ? 108 : 98,
        });
      }

      // Signature bell runs (bars 3, 7, 11, 15)
      const runNotes = SPARKLE_RUNS[barIdx];
      if (runNotes && step >= 10 && step < 10 + runNotes.length) {
        bellNotes.push({
          tick,
          dur: Math.round(stepTicks * 1.1),
          note: clampMidi(runNotes[step - 10] + tr),
          vel: isFever ? 102 : 90,
        });
      }

      // Rapid chord arpeggio on beats 2 & 4 (Chorus / Urgent / Fever)
      if (!isChorusTomBreak && (isChorus || isFever || isUrgent) && (step === 4 || step === 12)) {
        const arpMidis = chordMidis.map((m) => m + 12);
        const hopTicks = isFever ? 30 : 40;
        const totalArpTicks = Math.round(stepTicks * 2.8);
        let cursor = 0;
        let i = 0;
        while (cursor < totalArpTicks) {
          const d = Math.min(hopTicks, totalArpTicks - cursor);
          arpNotes.push({
            tick: tick + cursor,
            dur: Math.max(15, d - 2),
            note: clampMidi(arpMidis[i % arpMidis.length]),
            vel: isFever ? 74 : isChorus ? 64 : 56,
          });
          cursor += hopTicks;
          i++;
        }
      }

      // Harmony
      const rawHarmMidi = MATCH_HARMONY[barIdx][step];
      if (rawHarmMidi > 0 && (isChorus || isUrgent || isFever)) {
        harmNotes.push({
          tick,
          dur: Math.round(stepTicks * 0.95),
          note: clampMidi(rawHarmMidi + tr),
          vel: isFever ? 78 : 66,
        });
      }

      // Drums (GM Channel 10 -> index 9)
      const isPhraseStart = step === 0 && (barIdx === 0 || barIdx === 8);
      const isHalfTurn = barIdx === 3 || barIdx === 11;
      const isFullTurn = barIdx === 7 || barIdx === 15;

      if (isPhraseStart) {
        drumNotes.push({ tick, dur: stepTicks * 2, note: 49, vel: barIdx === 8 ? 96 : 84 });
      }
      if (kickHit) {
        const kickVel = step === 0 || step === 8 ? (isFever ? 116 : 108) : 92;
        drumNotes.push({ tick, dur: 90, note: 36, vel: kickVel });
      }

      const backbeat = step === 4 || step === 12;
      const isChorusTomRoll = barIdx === 11;
      const isDoubleClapBar = barIdx === 1 || barIdx === 5 || barIdx === 9 || barIdx === 13;
      const snareFill =
        (isFullTurn && (step === 14 || step === 15) && isFever) ||
        (barIdx === 3 && step === 15 && !isFever);
      if (backbeat && !isFullTurn && !(isChorusTomRoll && step === 12)) {
        const isSecondDoubleClap = isDoubleClapBar && step === 12;
        drumNotes.push({ tick, dur: 80, note: 38, vel: isSecondDoubleClap ? 80 : 106 });
        if (isChorus || isFever || isUrgent || isSecondDoubleClap) {
          drumNotes.push({
            tick,
            dur: 70,
            note: 39,
            vel: isSecondDoubleClap ? (isFever ? 112 : 104) : isFever ? 106 : 98,
          });
        }
      } else if (backbeat && isFullTurn) {
        drumNotes.push({ tick, dur: 80, note: 38, vel: 106 });
      } else if (isChorusTomRoll && step === 12) {
        drumNotes.push({ tick, dur: 70, note: 39, vel: isFever ? 106 : 98 });
      } else if (isDoubleClapBar && step === 10) {
        drumNotes.push({ tick, dur: 70, note: 39, vel: isFever ? 106 : 98 });
      } else if (snareFill) {
        drumNotes.push({ tick, dur: 70, note: 38, vel: step === 15 ? 98 : 80 });
      } else if ((step === 7 || step === 15) && !isFullTurn && !isHalfTurn) {
        drumNotes.push({ tick, dur: 50, note: 38, vel: isChorus || isFever ? 46 : 38 });
      }

      const isOffbeatOpen = step % 4 === 2;
      const isDownbeat = step === 0 || step === 8;
      if (!isChorusTomBreak) {
        if (isChorus || isFever || isUrgent) {
          if (isOffbeatOpen) {
            drumNotes.push({ tick, dur: 90, note: 46, vel: isFever ? 88 : 78 });
            if (isChorus || isFever) {
              drumNotes.push({ tick, dur: 80, note: 54, vel: isFever ? 76 : 64 });
            }
          } else if (step % 2 === 0 && !isDownbeat) {
            drumNotes.push({ tick, dur: 45, note: 42, vel: 62 });
          } else if ((isFever || isChorus) && !isDownbeat) {
            drumNotes.push({ tick, dur: 40, note: 42, vel: step % 4 === 3 ? 52 : 42 });
          }
        } else {
          if (isOffbeatOpen) {
            drumNotes.push({ tick, dur: 90, note: 46, vel: 70 });
          } else if (step === 4 || step === 12) {
            drumNotes.push({ tick, dur: 45, note: 42, vel: 54 });
          } else if (step === 7 || step === 15) {
            drumNotes.push({ tick, dur: 40, note: 42, vel: 44 });
          }
        }
      }

      if (!isFullTurn && !isHalfTurn) {
        if (!isChorus && (step === 3 || (isOddBar && step === 11) || (!isOddBar && step === 14))) {
          drumNotes.push({ tick, dur: 50, note: step === 3 ? 76 : 77, vel: isUrgent ? 74 : 66 });
        } else if (isChorus && (step === 1 || step === 11)) {
          drumNotes.push({ tick, dur: 50, note: step === 1 ? 76 : 77, vel: isFever ? 68 : 60 });
        }
      }

      if (isChorusTomRoll && step >= 12) {
        const tomNotes = [48, 47, 45, 43];
        const i = step - 12;
        drumNotes.push({ tick, dur: 100, note: tomNotes[i], vel: 92 + i * 4 });
        if (step === 15) {
          drumNotes.push({ tick: tick + Math.round(stepTicks * 0.5), dur: 90, note: 41, vel: 108 });
        }
      } else if (isFullTurn && step >= 12 && !isFever) {
        const tomNotes = [48, 47, 45, 43];
        const i = step - 12;
        drumNotes.push({ tick, dur: 90, note: tomNotes[i], vel: 92 + i * 4 });
      } else if (barIdx === 3 && (step === 13 || step === 14) && !isFever) {
        drumNotes.push({ tick, dur: 90, note: step === 13 ? 48 : 45, vel: 88 });
      }
    }

    return buildMidiBlob({
      bpm,
      tpq: TPQ,
      tracks: [
        { name: 'Lead (EP + Pulse)', channel: 0, program: 80, notes: leadNotes },
        { name: 'EP Chords', channel: 1, program: 4, notes: epNotes },
        { name: 'Bass', channel: 2, program: 38, notes: bassNotes },
        { name: 'Harmony', channel: 3, program: 80, notes: harmNotes },
        { name: 'Bell Runs', channel: 4, program: 10, notes: bellNotes },
        { name: 'Chord Arp', channel: 5, program: 81, notes: arpNotes },
        { name: 'Drums', channel: 9, notes: drumNotes },
      ],
    });
  }

  public unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.initDsAssets(this.ctx);
      this.createNoiseBuffer();
      this.createBgmBus(this.ctx);
      this.updateBgmColor(this.bgmMood);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => {
          if (this.ctx) this.nextNoteTime = this.ctx.currentTime + 0.04;
          this.syncBgmTimer();
        })
        .catch(() => {});
    }
  }

  private createBgmBus(ctx: BaseAudioContext) {
    // Tight, gritty DS ARM7 signal chain with clean headroom (zero AudioWorklet, fast on mobile):
    // bus -> HPF -> Low shelf -> Presence -> preCrush -> 8-bit DAC WaveShaper -> postCrush -> Nyquist LPF -> Comp -> dest
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -13;
    comp.knee.value = 14;
    comp.ratio.value = 3.4;
    comp.attack.value = 0.006;
    comp.release.value = 0.11;
    comp.connect(ctx.destination);

    // Rougher handheld ceiling approximation
    const nyquistLpf = ctx.createBiquadFilter();
    nyquistLpf.type = 'lowpass';
    nyquistLpf.frequency.value = 11200;
    nyquistLpf.Q.value = 0.72;
    nyquistLpf.connect(comp);

    // Make-up scaling after DAC quantizer
    const postCrush = ctx.createGain();
    postCrush.gain.value = 1.05;
    postCrush.connect(nyquistLpf);

    // Crisp 8-bit DS PWM DAC texture (gritty without speaker-crackle distortion)
    const dacCrush = ctx.createWaveShaper();
    dacCrush.curve = createDsQuantizerCurve(8);
    dacCrush.oversample = 'none';
    dacCrush.connect(postCrush);

    // Keep peak safely inside [-1, 1] so the WaveShaper never hard-clips
    const preCrush = ctx.createGain();
    preCrush.gain.value = 0.9;
    preCrush.connect(dacCrush);

    // Light DS upper-mid clarity (+1.6dB @ 3.2kHz) without overpowering low end
    const presence = ctx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = 3200;
    presence.Q.value = 1.2;
    presence.gain.value = 1.6;
    presence.connect(preCrush);

    // Solid low-end foundation (~120Hz weight per reference guide)
    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.value = 115;
    lowShelf.gain.value = 3.4;
    lowShelf.connect(presence);

    // Low roll-off (~42Hz) so all bass fundamentals (65–110Hz) stay full and thick
    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = 42;
    hpf.Q.value = 0.7;
    hpf.connect(lowShelf);

    const bus = ctx.createGain();
    bus.gain.value = this.bgmMood === 'off' ? 0.0001 : 0.3;
    bus.connect(hpf);

    // Ultra-short dry-leaning slapback send (eliminates blurry echo)
    const delaySend = ctx.createGain();
    delaySend.gain.value = 0.014;
    const delay = ctx.createDelay(0.25);
    delay.delayTime.value = 0.068;
    const delayLp = ctx.createBiquadFilter();
    delayLp.type = 'lowpass';
    delayLp.frequency.value = 2200;
    const delayFb = ctx.createGain();
    delayFb.gain.value = 0.05;
    delaySend.connect(delay);
    delay.connect(delayLp);
    delayLp.connect(delayFb);
    delayFb.connect(delay);
    delayLp.connect(bus);

    this.bgmBus = bus;
    this.bgmFilter = nyquistLpf;
    this.bgmDelay = delay;
    this.bgmDelaySend = delaySend;
  }

  private createNoiseBuffer() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 1.2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  private ready(): AudioContext | null {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  public tone(
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType = 'triangle',
    vol = 0.08,
    delay = 0,
  ) {
    const ctx = this.ready();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  public playStart() {
    this.unlock();
    this.tone(440, 440, 0.09, 'triangle', 0.09, 0);
    this.tone(554.37, 554.37, 0.09, 'triangle', 0.09, 0.08);
    this.tone(659.25, 880, 0.24, 'triangle', 0.11, 0.16);
  }

  public playScanTick() {
    this.tone(1380, 1180, 0.035, 'square', 0.022);
  }

  public playScanLock() {
    this.tone(1046.5, 1318.5, 0.08, 'sine', 0.06, 0);
    this.tone(1568, 1760, 0.11, 'sine', 0.055, 0.06);
  }

  public playPop() {
    this.unlock();
    this.tone(520, 820, 0.08, 'sine', 0.065, 0);
    this.tone(780, 1080, 0.09, 'triangle', 0.04, 0.04);
  }

  public playPickup(gold: boolean) {
    this.tone(480, 820, 0.09, 'triangle', 0.085);
    if (gold) {
      this.tone(1046.5, 1318.5, 0.12, 'sine', 0.06, 0.06);
      this.tone(1568, 2093, 0.18, 'sine', 0.05, 0.11);
    }
  }

  public playHoopLock() {
    this.tone(880, 1180, 0.06, 'triangle', 0.05);
  }

  public playSqueak() {
    this.tone(2450 + Math.random() * 500, 1800, 0.055, 'sine', 0.018);
  }

  public playJump(powerSlam: boolean) {
    this.tone(powerSlam ? 190 : 240, powerSlam ? 420 : 480, 0.26, 'sawtooth', 0.045);
    this.noiseBurst(0.2, 800, 2200, 0.035);
  }

  public playDunk(combo: number, gold: boolean, powerSlam: boolean) {
    // Deep bass slam
    this.tone(powerSlam ? 150 : 130, 38, 0.42, 'triangle', powerSlam ? 0.19 : 0.14);
    this.tone(210, 58, 0.22, 'sawtooth', 0.065);
    // Metallic rim clang
    this.tone(620, 410, 0.16, 'square', 0.035, 0.02);
    // Net swish filtered noise
    this.noiseBurst(0.26, 2400, 900, 0.075, 0.05);
    // Rising harmonic combo chime
    const note = PENTATONIC[Math.min(PENTATONIC.length - 1, Math.max(0, combo - 1))];
    this.tone(note, note * 1.01, 0.24, 'triangle', 0.085, 0.04);
    if (gold) {
      this.tone(note * 1.25, note * 1.25, 0.22, 'sine', 0.07, 0.09);
      this.tone(note * 1.5, note * 1.5, 0.3, 'sine', 0.07, 0.15);
    }
    // Crowd cheer swell
    this.playCheer(gold || combo >= 3 ? 0.9 : 0.55);
  }

  public playFeverStart() {
    // Joyful retro rainbow arpeggio when entering FEVER Nyan Cat mode!
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.02, 0.14, 'square', 0.042, 0.06 + i * 0.055);
      this.tone(n * 0.5, n * 0.5, 0.12, 'triangle', 0.038, 0.06 + i * 0.055);
    });
  }

  public playMiss() {
    this.tone(220, 140, 0.22, 'sawtooth', 0.08, 0);
    this.tone(165, 95, 0.32, 'square', 0.06, 0.12);
  }

  public playShojiBreak(combo: number, gold: boolean) {
    // Crisp tearing washi paper burst (layered bandpass noise)
    this.noiseBurst(0.24, 3400, 1100, 0.13, 0);
    this.noiseBurst(0.18, 2200, 750, 0.1, 0.03);
    // Wooden lattice snap + punchy breakthrough bass
    this.tone(175, 48, 0.28, 'triangle', 0.15, 0);
    this.tone(720, 420, 0.07, 'square', 0.045, 0.01);
    // Rising pentatonic dojo chime (hyoshigi-inspired clarity)
    const note = PENTATONIC[Math.min(PENTATONIC.length - 1, Math.max(0, combo - 1))];
    this.tone(note, note * 1.015, 0.26, 'triangle', 0.08, 0.04);
    if (gold) {
      this.tone(note * 1.25, note * 1.25, 0.24, 'sine', 0.065, 0.08);
      this.tone(note * 1.5, note * 1.5, 0.32, 'sine', 0.07, 0.13);
    }
  }

  public playShojiThud() {
    // Comical wooden frame bounce when hitting the wrong shoji door
    this.tone(165, 92, 0.18, 'triangle', 0.13, 0);
    this.tone(120, 78, 0.16, 'sawtooth', 0.055, 0.06);
    this.noiseBurst(0.08, 520, 260, 0.06, 0);
  }

  public playCountdown(finalTick: boolean) {
    this.tone(finalTick ? 880 : 620, finalTick ? 880 : 620, finalTick ? 0.14 : 0.09, 'square', 0.05);
  }

  public playBuzzer() {
    this.tone(140, 132, 0.65, 'sawtooth', 0.09, 0);
    this.tone(186, 178, 0.65, 'square', 0.045, 0);
  }

  public playDojoFinish() {
    // Warm traditional wooden clapper / bell cadence for finishing practice
    this.tone(587.33, 587.33, 0.16, 'triangle', 0.085, 0);
    this.tone(880, 880, 0.2, 'triangle', 0.08, 0.12);
    this.tone(1174.66, 1174.66, 0.42, 'sine', 0.075, 0.26);
  }

  public playCheer(dur = 0.7) {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, t0);
    filter.frequency.exponentialRampToValueAtTime(1400, t0 + dur * 0.4);
    filter.frequency.exponentialRampToValueAtTime(750, t0 + dur);
    filter.Q.value = 1.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(0.05, t0 + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  private noiseBurst(dur: number, startFreq: number, endFreq: number, vol: number, delay = 0) {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(startFreq, t0);
    filter.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
    filter.Q.value = 1.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.03);
  }

  public dispose() {
    this.stopBgmTimer();
    this.lfsrWhite = null;
    this.lfsrMetal = null;
    this.pulse125 = null;
    this.pulse25 = null;
    this.pulse50 = null;
    this.pcmEp = null;
    this.pcmBass = null;
    this.pcmBell = null;
    this.pcmKoto = null;
    this.bgmBus = null;
    this.bgmFilter = null;
    this.bgmDelay = null;
    this.bgmDelaySend = null;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

// Encode rendered AudioBuffer to 16-bit PCM WAV with gentle peak normalization (-1 dBFS)
function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const channels: Float32Array[] = [];
  let peak = 0;

  for (let ch = 0; ch < numChannels; ch++) {
    const data = buffer.getChannelData(ch);
    channels.push(data);
    for (let i = 0; i < numFrames; i++) {
      const av = Math.abs(data[i]);
      if (av > peak) peak = av;
    }
  }

  const normGain = peak > 0.001 && peak < 0.89 ? 0.89 / peak : 1.0;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const out = new ArrayBuffer(44 + dataSize);
  const view = new DataView(out);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const s = Math.max(-1, Math.min(1, channels[ch][i] * normGain));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([out], { type: 'audio/wav' });
}

interface MidiNoteEvent {
  tick: number;
  dur: number;
  note: number;
  vel: number;
}

interface MidiTrackSpec {
  name: string;
  channel: number;
  program?: number;
  notes: MidiNoteEvent[];
}

function writeVlq(value: number): number[] {
  let v = Math.max(0, Math.round(value));
  const bytes = [v & 0x7f];
  while ((v >>= 7) > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
  }
  return bytes;
}

function encodeAscii(str: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    bytes.push(str.charCodeAt(i) & 0x7f);
  }
  return bytes;
}

function pushU32BE(out: number[], val: number) {
  out.push((val >>> 24) & 0xff, (val >>> 16) & 0xff, (val >>> 8) & 0xff, val & 0xff);
}

function pushU16BE(out: number[], val: number) {
  out.push((val >>> 8) & 0xff, val & 0xff);
}

function encodeTrackChunk(events: { tick: number; order: number; data: number[] }[]): number[] {
  events.sort((a, b) => a.tick - b.tick || a.order - b.order);
  const body: number[] = [];
  let prevTick = 0;
  for (const ev of events) {
    const delta = Math.max(0, ev.tick - prevTick);
    prevTick = ev.tick;
    body.push(...writeVlq(delta), ...ev.data);
  }
  // End of Track meta event
  body.push(0x00, 0xff, 0x2f, 0x00);

  const chunk: number[] = [...encodeAscii('MTrk')];
  pushU32BE(chunk, body.length);
  chunk.push(...body);
  return chunk;
}

function buildMidiBlob(spec: { bpm: number; tpq: number; tracks: MidiTrackSpec[] }): Blob {
  const mpqn = Math.round(60_000_000 / Math.max(20, spec.bpm));
  const activeTracks = spec.tracks.filter((t) => t.notes.length > 0);
  const numTracks = 1 + activeTracks.length;

  const out: number[] = [...encodeAscii('MThd')];
  pushU32BE(out, 6);
  pushU16BE(out, 1); // Format 1 (multi-track synchronous)
  pushU16BE(out, numTracks);
  pushU16BE(out, spec.tpq);

  // Track 0: tempo & time signature
  const titleBytes = encodeAscii('DS Idol Pop');
  out.push(
    ...encodeTrackChunk([
      { tick: 0, order: 0, data: [0xff, 0x03, titleBytes.length, ...titleBytes] },
      { tick: 0, order: 1, data: [0xff, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08] }, // 4/4
      { tick: 0, order: 2, data: [0xff, 0x51, 0x03, (mpqn >>> 16) & 0xff, (mpqn >>> 8) & 0xff, mpqn & 0xff] },
    ]),
  );

  for (const trk of activeTracks) {
    const ch = trk.channel & 0x0f;
    const nameBytes = encodeAscii(trk.name);
    const events: { tick: number; order: number; data: number[] }[] = [
      { tick: 0, order: 0, data: [0xff, 0x03, nameBytes.length, ...nameBytes] },
    ];
    if (trk.program !== undefined && ch !== 9) {
      events.push({ tick: 0, order: 1, data: [0xc0 | ch, trk.program & 0x7f] });
    }
    for (const n of trk.notes) {
      events.push({ tick: n.tick, order: 3, data: [0x90 | ch, n.note & 0x7f, n.vel & 0x7f] });
      events.push({ tick: n.tick + Math.max(1, n.dur), order: 2, data: [0x80 | ch, n.note & 0x7f, 0x00] });
    }
    out.push(...encodeTrackChunk(events));
  }

  return new Blob([new Uint8Array(out)], { type: 'audio/midi' });
}
