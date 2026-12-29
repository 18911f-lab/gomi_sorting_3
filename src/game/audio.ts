// Procedural Web Audio API sound effects — zero external files.

import { readStorageFlag, STORAGE_KEYS, writeStorageFlag } from './storage';

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

export type BgmMood = 'off' | 'match' | 'urgent' | 'fever' | 'dojo';

const MATCH_BASS = [130.81, 0, 130.81, 146.83, 164.81, 0, 196.0, 174.61];
const MATCH_LEAD = [523.25, 0, 659.25, 783.99, 659.25, 587.33, 523.25, 0];
const FEVER_ARP = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1046.5, 783.99, 659.25];
const DOJO_SCALE = [293.66, 0, 329.63, 440.0, 0, 392.0, 329.63, 293.66];

export class ArcadeAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmMood: BgmMood = 'off';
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

  public setBgmMood(mood: BgmMood) {
    if (this.bgmMood === mood) return;
    this.bgmMood = mood;
    this.bgmStep = 0;
    this.syncBgmTimer();
  }

  private getBgmIntervalMs(mood: BgmMood): number {
    switch (mood) {
      case 'fever':
        return 200; // 150 BPM eighth-notes
      case 'urgent':
        return 208; // 144 BPM eighth-notes
      case 'match':
        return 242; // 124 BPM eighth-notes
      case 'dojo':
        return 340; // ~88 BPM calm traditional cadence
      default:
        return 0;
    }
  }

  private stopBgmTimer() {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private syncBgmTimer() {
    this.stopBgmTimer();
    if (this.muted || this.bgmMuted || this.bgmMood === 'off') return;
    const ms = this.getBgmIntervalMs(this.bgmMood);
    if (ms <= 0) return;
    this.bgmTimer = window.setInterval(() => this.playBgmStep(), ms);
  }

  private playBgmStep() {
    if (this.muted || this.bgmMuted || this.bgmMood === 'off') return;
    if (!this.ready()) return;
    const step = this.bgmStep++ % 8;

    if (this.bgmMood === 'dojo') {
      const n = DOJO_SCALE[step];
      if (n > 0) {
        this.tone(n, n * 0.996, 0.28, 'triangle', 0.022);
      }
      if (step === 0) {
        this.tone(146.83, 146.83, 0.45, 'sine', 0.02);
      }
      if (step === 4) {
        this.noiseBurst(0.035, 1600, 900, 0.012);
      }
      return;
    }

    const bass = MATCH_BASS[step];
    if (bass > 0) {
      const bassFreq = this.bgmMood === 'urgent' ? bass * 1.122 : bass;
      this.tone(bassFreq, bassFreq * 0.99, 0.16, 'triangle', this.bgmMood === 'fever' ? 0.034 : 0.026);
    }

    if (this.bgmMood === 'fever') {
      const arp = FEVER_ARP[step];
      this.tone(arp, arp * 1.01, 0.12, 'square', 0.014);
      if (step % 2 === 0) {
        this.tone(110, 48, 0.11, 'sine', 0.036);
      } else {
        this.noiseBurst(0.04, 4200, 2600, 0.015);
      }
      return;
    }

    const lead = MATCH_LEAD[step];
    if (lead > 0) {
      const leadFreq = this.bgmMood === 'urgent' ? lead * 1.122 : lead;
      this.tone(leadFreq, leadFreq, 0.13, 'sine', 0.018);
    }
    if (step % 2 === 1) {
      this.noiseBurst(0.035, 3800, 2200, 0.01);
    }
    if (this.bgmMood === 'urgent' && step % 4 === 2) {
      this.tone(160, 72, 0.09, 'triangle', 0.024);
    }
  }

  public unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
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
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
