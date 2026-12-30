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
const EP_GROOVE: readonly number[] = [1, 0, 0, 0, 2, 0, 2, 0, 1, 0, 0, 0, 2, 0, 2, 0];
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

function createPulseWave(ctx: AudioContext, duty: number, harmonics = 28): PeriodicWave {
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
  ctx: AudioContext,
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
function createLfsrWhiteBuffer(ctx: AudioContext, durSec: number, hold: number): AudioBuffer {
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
function createLfsrMetalBuffer(ctx: AudioContext, hold: number): AudioBuffer {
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
  private bgmTranspose = 0;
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
    return this.bgmTranspose;
  }

  public setBgmTranspose(semitones: number) {
    this.bgmTranspose = Math.max(-12, Math.min(12, Math.round(semitones)));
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
        return 162;
      case 'urgent':
        return 154;
      case 'match':
        return 144;
      case 'dojo':
        return 96;
      default:
        return 0;
    }
  }

  private updateBgmColor(mood: BgmMood) {
    if (!this.ctx || !this.bgmFilter || !this.bgmBus || !this.bgmDelaySend) return;
    const now = this.ctx.currentTime;
    // Tighter handheld DS ceiling for punchy, rough lo-fi bite
    const targetCutoff =
      mood === 'fever' ? 12400 : mood === 'urgent' ? 11600 : mood === 'dojo' ? 8800 : 10800;
    const targetGain = mood === 'off' ? 0.0001 : mood === 'fever' ? 0.31 : mood === 'dojo' ? 0.27 : 0.29;
    // Near-dry slap send (removes echoey wash while keeping crisp snap)
    const targetDelay = mood === 'dojo' ? 0.045 : mood === 'fever' ? 0.02 : 0.014;

    this.bgmFilter.frequency.cancelScheduledValues(now);
    this.bgmFilter.frequency.setTargetAtTime(targetCutoff, now, 0.08);
    this.bgmBus.gain.cancelScheduledValues(now);
    this.bgmBus.gain.setTargetAtTime(targetGain, now, 0.05);
    this.bgmDelaySend.gain.setTargetAtTime(targetDelay, now, 0.08);

    if (this.bgmDelay) {
      const slapTime = mood === 'dojo' ? 0.095 : 0.068;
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
    ctx: AudioContext,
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
    const tr = this.bgmTranspose;
    const useAlt = bar.altBass !== undefined && bar.altChord !== undefined && step >= 8;
    const rootMidi = (useAlt ? bar.altBass! : bar.bass) + tr;
    const chordMidis = (useAlt ? bar.altChord! : bar.chord).map((m) => m + tr);

    // --- PCM Channels (Ch 0–7): Dry, Gritty DS Idol Piano + Fat Bass + Celesta ---
    const useChorusGroove = isFever || isChorus;
    const epGroove = useChorusGroove ? CHORUS_EP_GROOVE[bar.chorusType] : EP_GROOVE;
    const epHit = epGroove[step];
    if (epHit > 0 && this.pcmEp) {
      const dur = useChorusGroove
        ? stepDur * (epHit === 3 ? 3.85 : epHit === 1 ? 0.95 : 0.85)
        : stepDur * (epHit === 1 ? 1.28 : 0.72);
      const vol = (epHit === 2 ? 0.062 : 0.098) * (isFever ? 1.12 : isChorus ? 1.06 : 0.98);
      chordMidis.forEach((m) => {
        this.dsPcmVoice(ctx, this.pcmEp!, t, midiToHz(m), dur, vol, 4400, false);
      });
    }

    const bassPattern = isFever ? FEVER_CHIP_BASS : CHIP_BASS;
    const bassType = bassPattern[step];
    if (bassType > 0 && this.pcmBass) {
      const bassMidi = bassType === 2 ? rootMidi + 12 : bassType === 3 ? rootMidi + 7 : rootMidi;
      this.dsByonBass(
        ctx,
        this.pcmBass,
        t,
        midiToHz(bassMidi),
        stepDur * (isFever ? 1.04 : 1.32),
        isFever ? 0.34 : 0.31,
        bassType === 2,
      );
    }

    // Main singable melody: tight staccato DS Piano + gritty Celesta + dry PSG edge
    const rawLeadMidi = MATCH_LEAD[barIdx][step];
    if (rawLeadMidi > 0) {
      const leadMidi = rawLeadMidi + tr;
      const isHeld =
        step + 1 < 16 && MATCH_LEAD[barIdx][step + 1] === 0 && step + 2 < 16 && MATCH_LEAD[barIdx][step + 2] === 0;
      const dur = stepDur * (isHeld ? 1.95 : 1.08);

      if (this.pcmEp) {
        this.dsPcmVoice(ctx, this.pcmEp, t, midiToHz(leadMidi), dur, isChorus ? 0.15 : 0.135, 5800, false);
      }
      if (this.pcmBell && (isChorus || isFever)) {
        this.dsPcmVoice(ctx, this.pcmBell, t, midiToHz(leadMidi), dur * 0.92, isFever ? 0.098 : 0.072, 7400, true);
      }
      // Dry PSG pulse kiss underneath for unmistakable crunchy DS bite
      this.chipPulse(ctx, t, midiToHz(leadMidi), dur * 0.78, this.pulse25, isFever ? 0.084 : 0.064, isHeld, false);
      if (isFever && isChorus) {
        this.chipPulse(ctx, t, midiToHz(leadMidi + 12), dur * 0.52, this.pulse125, 0.044, false, false);
      }
    }

    // Signature crisp DS sparkle runs on bars 3, 7, 11, 15 (tight, zero wash)
    const runNotes = SPARKLE_RUNS[barIdx];
    if (runNotes && step >= 10 && step < 10 + runNotes.length) {
      const runMidi = runNotes[step - 10] + tr;
      if (this.pcmBell) {
        this.dsPcmVoice(ctx, this.pcmBell, t, midiToHz(runMidi), stepDur * 1.18, isFever ? 0.118 : 0.092, 7800, false);
      }
      if (this.pcmEp) {
        this.dsPcmVoice(ctx, this.pcmEp, t, midiToHz(runMidi), stepDur * 0.78, 0.072, 6200, false);
      }
    }

    // Tight PSG rapid chord arpeggio in Chorus / Fever / Urgent
    if ((isChorus || isFever || isUrgent) && step % 4 === 0) {
      const arpNotes = chordMidis.map((m) => m + 12);
      this.chipChordArp(
        ctx,
        t,
        arpNotes,
        stepDur * 2.85,
        isFever ? 0.046 : isChorus ? 0.032 : 0.026,
        isFever ? 0.026 : 0.034,
      );
    }

    const rawHarmMidi = MATCH_HARMONY[barIdx][step];
    if (rawHarmMidi > 0 && (isChorus || isUrgent || isFever)) {
      this.chipPulse(
        ctx,
        t,
        midiToHz(rawHarmMidi + tr),
        stepDur * 0.98,
        this.pulse50,
        isFever ? 0.046 : 0.032,
        false,
        false,
      );
    }

    // --- Noise Channels (Ch 14–15): Groovy DS Drum Kit + Cute Aux Percussion ---
    const isPhraseStart = step === 0 && (barIdx === 0 || barIdx === 8);
    const isHalfTurn = barIdx === 3 || barIdx === 11;
    const isFullTurn = barIdx === 7 || barIdx === 15;
    const isOddBar = barIdx % 2 === 1;

    // 1) Crispy airy LFSR crash cymbal on loop start (bar 0) and Chorus drop (bar 8)
    if (isPhraseStart) {
      this.dsCrash(ctx, t, barIdx === 8 ? (isFever ? 0.088 : 0.075) : 0.062);
    }

    // 2) Punchy kick with syncopated pickups for lively idol-pop bounce
    const kickHit = isFever
      ? step % 4 === 0 || (isOddBar && step === 14)
      : step === 0 ||
        step === 8 ||
        (isChorus && (step === 6 || (isOddBar && step === 14))) ||
        (!isChorus && isOddBar && step === 10) ||
        (isUrgent && step === 14);
    if (kickHit) {
      const kickAccent = step === 0 || step === 8 ? 1.0 : 0.78;
      this.dsKick(ctx, t, (isFever ? 0.29 : 0.26) * kickAccent);
    }

    // 3) Snare / Clap / Double-clap (bars 2, 6, 10, 14 beat 4) / Ghost notes
    const backbeat = step === 4 || step === 12;
    const isDoubleClapBar = barIdx === 1 || barIdx === 5 || barIdx === 9 || barIdx === 13;
    const snareFill =
      (isFullTurn && (step === 14 || step === 15) && isFever) ||
      (isHalfTurn && step === 15 && !isFever);
    if (backbeat && !isFullTurn) {
      const snareScale = isDoubleClapBar && step === 12 ? 0.72 : 1.0;
      this.dsLfsrSnare(ctx, t, (isFever ? 0.22 : 0.18) * snareScale, isChorus || isFever);
      if (isChorus || isFever || isUrgent || (isDoubleClapBar && step === 12)) {
        this.dsClap(ctx, t, isFever ? 0.14 : isChorus ? 0.12 : 0.105);
      }
    } else if (backbeat && isFullTurn) {
      this.dsLfsrSnare(ctx, t, isFever ? 0.22 : 0.17, false);
    } else if (isDoubleClapBar && step === 14) {
      // Catchy idol-pop second clap ("パパン！")
      this.dsClap(ctx, t, isFever ? 0.145 : isChorus ? 0.13 : 0.115);
    } else if (snareFill) {
      this.dsLfsrSnare(ctx, t, step === 15 ? 0.16 : 0.12, false);
    } else if ((step === 7 || step === 15) && !isFullTurn && !isHalfTurn) {
      // Subtle LFSR ghost note so the beat breathes & rolls
      this.dsLfsrSnare(ctx, t, isChorus || isFever ? 0.055 : 0.04, false, true);
    }

    // 4) Velocity-shaped LFSR hi-hats (keeps 8ths/16ths bouncing instead of flat ticks)
    const isOffbeatOpen = step % 4 === 2;
    if (isChorus || isFever || isUrgent) {
      if (isOffbeatOpen) {
        this.dsMetalHat(ctx, t, true, isFever ? 0.092 : 0.075, isFever ? 1.15 : 1.02);
        // Bright tambourine accent on upbeat offbeats in Chorus / Fever
        if (isChorus || isFever) {
          this.dsTambourine(ctx, t, isFever ? 0.07 : 0.052);
        }
      } else if (step % 2 === 0) {
        this.dsMetalHat(ctx, t, false, step % 4 === 0 ? 0.04 : 0.048, 1.18);
      } else if (isFever || isChorus) {
        this.dsMetalHat(ctx, t, false, step % 4 === 3 ? 0.036 : 0.026, 1.48);
      }
    } else {
      // Verse: light playful 8th-note pocket + subtle 16th sandy tick on upbeat pickups
      if (isOffbeatOpen) {
        this.dsMetalHat(ctx, t, true, 0.062, 1.08);
      } else if (step % 4 === 0) {
        this.dsMetalHat(ctx, t, false, 0.034, 1.2);
      } else if (step === 7 || step === 15) {
        this.dsMetalHat(ctx, t, false, 0.028, 1.5);
      }
    }

    // 5) Cute Nintendo DS woodblock / clave pops on playful syncopated gaps
    if (!isFullTurn && !isHalfTurn) {
      if (!isChorus && (step === 3 || (isOddBar && step === 11) || (!isOddBar && step === 14))) {
        this.dsWoodblock(ctx, t, step === 3 ? 1180 : 980, isUrgent ? 0.068 : 0.058);
      } else if (isChorus && (step === 1 || step === 11)) {
        this.dsWoodblock(ctx, t, step === 1 ? 1320 : 1040, isFever ? 0.058 : 0.048);
      }
    }

    // 6) Playful pitched LFSR tom fills on turnarounds (bars 3, 7, 11, 15)
    if (isFullTurn && step >= 12 && !isFever) {
      const tomPitches = [260, 220, 180, 145];
      const tomRates = [1.0, 0.86, 0.72, 0.58];
      const i = step - 12;
      this.dsNoiseTom(ctx, t, tomRates[i], 0.115 + i * 0.008, tomPitches[i]);
    } else if (isHalfTurn && (step === 13 || step === 14) && !isFever) {
      this.dsNoiseTom(ctx, t, step === 13 ? 0.96 : 0.78, 0.095, step === 13 ? 280 : 210);
    }
  }

  private scheduleDojoStep(ctx: AudioContext, globalStep: number, t: number, stepDur: number) {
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

  private dsPcmVoice(
    ctx: AudioContext,
    sample: DsPcmSample,
    t: number,
    freq: number,
    dur: number,
    vol: number,
    lpStartHz: number,
    withDelay: boolean,
    startBend = 1.0,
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

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.003);
    g.gain.exponentialRampToValueAtTime(vol * 0.36, t + Math.min(dur * 0.35, 0.095));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(lp);
    lp.connect(g);
    g.connect(this.bgmBus);
    if (withDelay && this.bgmDelaySend) g.connect(this.bgmDelaySend);

    src.start(t);
    src.stop(t + dur + 0.015);
  }

  private dsByonBass(
    ctx: AudioContext,
    sample: DsPcmSample,
    t: number,
    freq: number,
    dur: number,
    vol: number,
    isAccent: boolean,
  ) {
    if (!this.bgmBus) return;
    const src = ctx.createBufferSource();
    src.buffer = sample.buffer;
    src.loop = true;

    // Slightly detuned twin voice for wide, fat synth-bass thickness
    const src2 = ctx.createBufferSource();
    src2.buffer = sample.buffer;
    src2.loop = true;

    // Subtle elastic scoop (keeps fat bounce without excessive "byon" boing)
    const rate = Math.max(0.1, freq / sample.baseHz);
    const detune = 1.006;
    const startMult = isAccent ? 0.92 : 0.94;
    const peakMult = isAccent ? 1.018 : 1.012;
    src.playbackRate.setValueAtTime(rate * startMult, t);
    src.playbackRate.exponentialRampToValueAtTime(rate * peakMult, t + 0.015);
    src.playbackRate.exponentialRampToValueAtTime(rate, t + 0.034);
    src2.playbackRate.setValueAtTime(rate * detune * startMult, t);
    src2.playbackRate.exponentialRampToValueAtTime(rate * detune * peakMult, t + 0.015);
    src2.playbackRate.exponentialRampToValueAtTime(rate * detune, t + 0.034);

    // Warm punchy lowpass sweep (toned-down resonance for grounded fat bass)
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = isAccent ? 3.6 : 2.9;
    lp.frequency.setValueAtTime(240, t);
    lp.frequency.exponentialRampToValueAtTime(isAccent ? 1180 : 920, t + 0.014);
    lp.frequency.exponentialRampToValueAtTime(Math.max(190, freq * 1.8), t + Math.max(0.08, dur * 0.92));

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol * 0.6, t + 0.006);
    g.gain.exponentialRampToValueAtTime(vol * 0.46, t + Math.min(dur * 0.5, 0.09));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(lp);
    src2.connect(lp);
    lp.connect(g);
    g.connect(this.bgmBus);

    // Strong round sine fundamental underneath for thick low-end weight
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq * startMult, t);
    sub.frequency.exponentialRampToValueAtTime(freq * peakMult, t + 0.015);
    sub.frequency.exponentialRampToValueAtTime(freq, t + 0.034);

    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.0001, t);
    sg.gain.linearRampToValueAtTime(vol * 0.78, t + 0.006);
    sg.gain.exponentialRampToValueAtTime(vol * 0.56, t + Math.min(dur * 0.55, 0.1));
    sg.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    sub.connect(sg);
    sg.connect(this.bgmBus);

    src.start(t);
    src2.start(t);
    sub.start(t);
    src.stop(t + dur + 0.015);
    src2.stop(t + dur + 0.015);
    sub.stop(t + dur + 0.015);
  }

  private chipPulse(
    ctx: AudioContext,
    t: number,
    freq: number,
    dur: number,
    wave: PeriodicWave | null,
    vol: number,
    vibrato: boolean,
    withDelay: boolean,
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
      lfo.stop(t + dur + 0.02);
    }

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.setValueAtTime(vol * 0.72, t + Math.min(dur * 0.35, 0.05));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(g);
    g.connect(this.bgmBus);
    if (withDelay && this.bgmDelaySend) g.connect(this.bgmDelaySend);

    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private chipChordArp(
    ctx: AudioContext,
    t: number,
    midis: readonly number[],
    dur: number,
    vol: number,
    hopSec: number,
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
    g.gain.linearRampToValueAtTime(vol, t + 0.003);
    g.gain.setValueAtTime(vol * 0.65, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(g);
    g.connect(this.bgmBus);

    osc.start(t);
    osc.stop(t + dur + 0.015);
  }

  private dsKick(ctx: AudioContext, t: number, vol: number) {
    if (!this.bgmBus) return;
    // Tight punchy DS kick (smooth sine body + soft click so it never slams into the DAC)
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(175, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.072);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);

    osc.connect(g);
    g.connect(this.bgmBus);
    osc.start(t);
    osc.stop(t + 0.1);

    // Gentle beater snap transient
    const snap = ctx.createOscillator();
    snap.type = 'triangle';
    snap.frequency.setValueAtTime(250, t);
    snap.frequency.exponentialRampToValueAtTime(95, t + 0.016);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(vol * 0.16, t);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.02);
    snap.connect(sg);
    sg.connect(this.bgmBus);
    snap.start(t);
    snap.stop(t + 0.024);

    if (this.lfsrWhite) {
      const click = ctx.createBufferSource();
      click.buffer = this.lfsrWhite;
      click.playbackRate.setValueAtTime(1.1, t);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2400;
      bp.Q.value = 1.0;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(vol * 0.12, t);
      cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.01);
      click.connect(bp);
      bp.connect(cg);
      cg.connect(this.bgmBus);
      click.start(t);
      click.stop(t + 0.014);
    }
  }

  private dsLfsrSnare(ctx: AudioContext, t: number, vol: number, big: boolean, ghost = false) {
    if (!this.bgmBus) return;
    // Tight dry DS ch.14 stepped LFSR white noise snap (snappy wires + woody body)
    if (this.lfsrWhite) {
      const taps = big && !ghost ? [0, 0.008] : [0];
      taps.forEach((off, idx) => {
        const src = ctx.createBufferSource();
        src.buffer = this.lfsrWhite;
        src.playbackRate.setValueAtTime(idx === 0 ? 0.85 : 1.08, t + off);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(ghost ? 3400 : 2800, t + off);
        bp.frequency.exponentialRampToValueAtTime(ghost ? 2200 : 1400, t + off + (ghost ? 0.032 : 0.062));
        bp.Q.value = ghost ? 1.2 : 0.72;

        const g = ctx.createGain();
        const dur = ghost ? 0.036 : idx === taps.length - 1 ? 0.07 : 0.016;
        g.gain.setValueAtTime(vol * (idx === taps.length - 1 ? 1.0 : 0.62), t + off);
        g.gain.exponentialRampToValueAtTime(0.0001, t + off + dur);

        src.connect(bp);
        bp.connect(g);
        g.connect(this.bgmBus!);
        src.start(t + off);
        src.stop(t + off + dur + 0.01);
      });
    }

    if (ghost) return;

    // Punchy woody mid body blip
    const blip = ctx.createOscillator();
    blip.type = 'triangle';
    blip.frequency.setValueAtTime(320, t);
    blip.frequency.exponentialRampToValueAtTime(140, t + 0.03);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(vol * 0.52, t);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.036);
    blip.connect(bg);
    bg.connect(this.bgmBus);
    blip.start(t);
    blip.stop(t + 0.042);
  }

  private dsClap(ctx: AudioContext, t: number, vol: number) {
    if (!this.bgmBus || !this.lfsrWhite) return;
    // Classic 3-tap staggered handheld idol handclap ("Pan!")
    const offsets = [0, 0.008, 0.017];
    offsets.forEach((off, idx) => {
      const src = ctx.createBufferSource();
      src.buffer = this.lfsrWhite!;
      src.playbackRate.setValueAtTime(0.95 + idx * 0.12, t + off);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1650 + idx * 140;
      bp.Q.value = 1.15;

      const isLast = idx === offsets.length - 1;
      const dur = isLast ? 0.068 : 0.014;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol * (isLast ? 1.0 : 0.72), t + off);
      g.gain.exponentialRampToValueAtTime(0.0001, t + off + dur);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.bgmBus!);
      src.start(t + off);
      src.stop(t + off + dur + 0.008);
    });
  }

  private dsTambourine(ctx: AudioContext, t: number, vol: number) {
    if (!this.bgmBus || !this.lfsrMetal) return;
    // Crisp high jingle burst layered on offbeat hats during Chorus/Fever
    const src = ctx.createBufferSource();
    src.buffer = this.lfsrMetal;
    src.loop = true;
    src.playbackRate.setValueAtTime(1.85, t);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 7200;
    bp.Q.value = 1.4;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.072);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.bgmBus);
    src.start(t);
    src.stop(t + 0.08);
  }

  private dsWoodblock(ctx: AudioContext, t: number, freq: number, vol: number) {
    if (!this.bgmBus) return;
    // Cute pitched DS woodblock / clave pop for playful syncopated bounce
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.18, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.012);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = 3.2;

    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.036);

    osc.connect(bp);
    bp.connect(g);
    g.connect(this.bgmBus);
    osc.start(t);
    osc.stop(t + 0.042);
  }

  private dsCrash(ctx: AudioContext, t: number, vol: number) {
    if (!this.bgmBus || !this.lfsrWhite) return;
    // Airy white-LFSR crash (avoids tonal metallic "ben!" buzz on beat 1)
    const src = ctx.createBufferSource();
    src.buffer = this.lfsrWhite;
    src.playbackRate.setValueAtTime(1.15, t);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(4800, t);
    hp.frequency.exponentialRampToValueAtTime(6200, t + 0.22);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(vol * 0.28, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);

    src.connect(hp);
    hp.connect(g);
    g.connect(this.bgmBus);
    src.start(t);
    src.stop(t + 0.26);
  }

  private dsMetalHat(ctx: AudioContext, t: number, open: boolean, vol: number, rate: number) {
    if (!this.bgmBus || !this.lfsrMetal) return;
    // DS ch.15 periodic metallic LFSR loop — crisp sandy handheld shaker/hat crunch
    const src = ctx.createBufferSource();
    src.buffer = this.lfsrMetal;
    src.loop = true;
    src.playbackRate.setValueAtTime(rate, t);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = open ? 3900 : 5800;

    const g = ctx.createGain();
    const dur = open ? 0.068 : 0.02;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(hp);
    hp.connect(g);
    g.connect(this.bgmBus);
    src.start(t);
    src.stop(t + dur + 0.008);
  }

  private dsNoiseTom(ctx: AudioContext, t: number, rate: number, vol: number, bodyHz = 200) {
    if (!this.bgmBus) return;
    // Pitched tonal body + gritty LFSR skin attack for unmistakable arcade tom fills
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(bodyHz * 1.4, t);
    osc.frequency.exponentialRampToValueAtTime(bodyHz * 0.72, t + 0.075);

    const og = ctx.createGain();
    og.gain.setValueAtTime(vol * 0.95, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.088);
    osc.connect(og);
    og.connect(this.bgmBus);
    osc.start(t);
    osc.stop(t + 0.095);

    if (!this.lfsrWhite) return;
    const src = ctx.createBufferSource();
    src.buffer = this.lfsrWhite;
    src.playbackRate.setValueAtTime(rate * 1.15, t);
    src.playbackRate.exponentialRampToValueAtTime(Math.max(0.15, rate * 0.65), t + 0.065);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = Math.max(420, bodyHz * 3.1);
    bp.Q.value = 1.6;

    const g = ctx.createGain();
    g.gain.setValueAtTime(vol * 0.58, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.068);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.bgmBus);
    src.start(t);
    src.stop(t + 0.078);
  }

  // ---- Context & DS Master Bus Setup ----

  public unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.pulse125 = createPulseWave(this.ctx, 0.125);
      this.pulse25 = createPulseWave(this.ctx, 0.25);
      this.pulse50 = createPulseWave(this.ctx, 0.5);

      // Gritty DS Idol Piano / Electric Key (coarser sample-and-hold + quantization)
      this.pcmEp = createDsPcmCycle(
        this.ctx,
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
        this.ctx,
        130.81,
        5,
        20,
        (p) =>
          (2 * p - 1) * 0.78 +
          (p < 0.25 ? 0.55 : -0.22) +
          Math.sin(2 * Math.PI * p) * 0.35,
      );
      this.pcmBell = createDsPcmCycle(
        this.ctx,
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
        this.ctx,
        261.63,
        5,
        20,
        (p) =>
          (p < 0.22 ? 0.9 : -0.45 + p * 0.5) * 0.6 +
          Math.sin(2 * Math.PI * p) * 0.45 +
          Math.sin(6 * Math.PI * p) * 0.22,
      );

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

  private createBgmBus(ctx: AudioContext) {
    // Tight, gritty DS ARM7 signal chain with clean headroom (zero AudioWorklet, fast on mobile):
    // bus -> HPF -> Low shelf -> Presence -> preCrush -> 8-bit DAC WaveShaper -> postCrush -> Nyquist LPF -> Comp -> dest
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 14;
    comp.ratio.value = 3.8;
    comp.attack.value = 0.006;
    comp.release.value = 0.11;
    comp.connect(ctx.destination);

    // Rougher handheld ceiling approximation
    const nyquistLpf = ctx.createBiquadFilter();
    nyquistLpf.type = 'lowpass';
    nyquistLpf.frequency.value = 10800;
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
    preCrush.gain.value = 0.92;
    preCrush.connect(dacCrush);

    // Raw DS handheld speaker upper-mid bite (+2.8dB @ 3.2kHz)
    const presence = ctx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = 3200;
    presence.Q.value = 1.2;
    presence.gain.value = 2.8;
    presence.connect(preCrush);

    // Gentle warm low-end shelf (+2.0dB @ 100Hz) for fat bass without overloading
    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.value = 100;
    lowShelf.gain.value = 2.0;
    lowShelf.connect(presence);

    // Tight low-end roll-off (~58Hz) so bass fundamentals (65–110Hz) stay thick and clear
    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = 58;
    hpf.Q.value = 0.7;
    hpf.connect(lowShelf);

    const bus = ctx.createGain();
    bus.gain.value = this.bgmMood === 'off' ? 0.0001 : 0.29;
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
    this.lfsrWhite = createLfsrWhiteBuffer(this.ctx, 0.5, 4);
    this.lfsrMetal = createLfsrMetalBuffer(this.ctx, 2);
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
