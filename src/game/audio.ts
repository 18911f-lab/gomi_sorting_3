// Procedural Web Audio API audio engine — zero external files, mobile-friendly.
// SFX stay instant/dry for snappy feedback.
// BGM emulates Nintendo DS ARM7 sound hardware without heavy .sf2 downloads:
//   - Tiny nearest-neighbor, bit-quantized looped PCM wavetables (EP, bass, bell, koto)
//   - PSG pulse channels (12.5% / 25% / 50% duty cycles) for lead, harmony & fast arps
//   - Stepped LFSR white & metallic noise channels (snare, clap, shaker, hats, noise toms)
//   - DS master bus: handheld HPF -> presence peak -> 9/10-bit WaveShaper DAC -> ~32kHz Nyquist LPF

import { readStorageFlag, STORAGE_KEYS, writeStorageFlag } from './storage';

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

export type BgmMood = 'off' | 'title' | 'match' | 'urgent' | 'fever' | 'dojo';
export type TitleVibe = 'classic' | 'nostalgic' | 'bright' | 'chill';

export function getTitleVibeDefaults(vibe: TitleVibe): { bpm: number; transpose: number; swing: number } {
  switch (vibe) {
    case 'nostalgic':
      return { bpm: 120, transpose: 0, swing: 0.05 }; // F# minor / wistful reharmonization
    case 'bright':
      return { bpm: 125, transpose: 3, swing: 0.05 }; // C major lift (+3 from A) & brighter tempo
    case 'chill':
      return { bpm: 104, transpose: 0, swing: 0.14 }; // Laid-back jazzy A-major lobby bounce
    default:
      return { bpm: 120, transpose: 0, swing: 0.05 }; // A major classic lobby (user demo!)
  }
}

function getTitleSwingOffset(step: number, stepDur: number, swing: number): number {
  if (swing <= 0) return 0;
  // Blend odd-16th swing with a gentle hint of 8th-note lilt for a natural DS bounce
  if (step % 2 === 1) return stepDur * swing;
  if (step % 4 === 2) return stepDur * (swing * 0.25);
  return 0;
}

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

// 24-bar bright, nostalgic DS life-sim lobby theme in A major (120 BPM).
// Based on the user's MIDI demo: A -> G -> D -> Dm (borrowed bVII & minor iv!),
// silky Main B (Dmaj7 -> C#m7 -> Bm7 -> Amaj7 -> Bm7 -> C#m7 -> Dmaj7 -> E9sus4),
// and sparkling outro turnaround (Dmaj7 -> E7 -> C#m7/C#dim7 -> Bm7/E7/B).
type TitleBassPattern = 'walk' | 'hop' | 'sync' | 'drive';

interface TitleBar {
  bass: number; // MIDI root in B1–A2 (35–45)
  chord: readonly number[]; // Warm mid-register 3–4 note voicing (220–900 Hz body)
  fifth?: number; // Secondary bass note (5th)
  step12Bass?: number; // Optional octave lift on step 12 (e.g. bars 22–23)
  pickup?: number;
  altBass?: number; // Optional half-bar bass change
  altChord?: readonly number[]; // Optional half-bar chord change (step >= 8)
  bassPattern: TitleBassPattern;
  stopFrom?: number; // Full-band silence from this 16th step to end of bar ("スッ…!")
  section: 'intro' | 'mainA' | 'mainB' | 'outro';
}

const TITLE_BARS: readonly TitleBar[] = [
  // Intro (bars 0–3): A -> G -> D -> Dm (smooth turnaround into Main A, no hard stop!)
  { bass: 45, chord: [52, 57, 61], fifth: 40, bassPattern: 'hop', section: 'intro' }, // 0: A
  { bass: 43, chord: [50, 55, 59], fifth: 38, bassPattern: 'walk', section: 'intro' }, // 1: G (borrowed bVII!)
  { bass: 38, chord: [50, 54, 57], fifth: 45, bassPattern: 'hop', section: 'intro' }, // 2: D
  { bass: 38, chord: [50, 53, 57], fifth: 45, bassPattern: 'walk', section: 'intro' }, // 3: Dm -> smooth flow!

  // Main A (bars 4–11): catchy 3-3-2 call & sustained answer hooks
  { bass: 45, chord: [52, 57, 61], fifth: 40, bassPattern: 'hop', section: 'mainA' }, // 4: A
  { bass: 43, chord: [50, 55, 59], fifth: 38, bassPattern: 'walk', section: 'mainA' }, // 5: G
  { bass: 38, chord: [50, 54, 57], fifth: 45, bassPattern: 'hop', section: 'mainA' }, // 6: D
  { bass: 38, chord: [50, 53, 57], fifth: 45, bassPattern: 'walk', section: 'mainA' }, // 7: Dm (minor iv pinch!)
  { bass: 45, chord: [52, 57, 61], fifth: 40, bassPattern: 'hop', section: 'mainA' }, // 8: A
  { bass: 43, chord: [50, 55, 59], fifth: 38, bassPattern: 'walk', section: 'mainA' }, // 9: G
  { bass: 38, chord: [50, 54, 57], fifth: 45, bassPattern: 'hop', section: 'mainA' }, // 10: D
  { bass: 40, chord: [50, 56, 59], fifth: 47, bassPattern: 'walk', section: 'mainA' }, // 11: E7 -> smooth lift!

  // Main B (bars 12–19): silky descending & rising 7th climb -> glowing E9sus4 lead-in
  { bass: 38, chord: [50, 54, 57, 61], fifth: 45, bassPattern: 'sync', section: 'mainB' }, // 12: Dmaj7
  { bass: 37, chord: [52, 56, 59, 61], fifth: 44, bassPattern: 'sync', section: 'mainB' }, // 13: C#m7
  { bass: 35, chord: [50, 54, 57, 59], fifth: 42, bassPattern: 'walk', section: 'mainB' }, // 14: Bm7
  { bass: 45, chord: [52, 56, 57, 61], fifth: 40, bassPattern: 'sync', section: 'mainB' }, // 15: Amaj7
  { bass: 35, chord: [50, 54, 57, 59], fifth: 42, bassPattern: 'hop', section: 'mainB' }, // 16: Bm7
  { bass: 37, chord: [52, 56, 59, 61], fifth: 44, bassPattern: 'walk', section: 'mainB' }, // 17: C#m7
  { bass: 38, chord: [50, 54, 57, 61], fifth: 45, bassPattern: 'sync', section: 'mainB' }, // 18: Dmaj7
  { bass: 40, chord: [50, 57, 59], fifth: 47, bassPattern: 'walk', section: 'mainB' }, // 19: E9sus4 -> smooth outro!

  // Outro (bars 20–23): bright turnaround with spicy C#dim7 & E7/B lift back to A
  { bass: 38, chord: [54, 57, 61], fifth: 45, bassPattern: 'drive', section: 'outro' }, // 20: Dmaj7 (F#m/D)
  { bass: 40, chord: [52, 56, 59, 62], fifth: 47, bassPattern: 'drive', section: 'outro' }, // 21: E7
  { bass: 37, chord: [52, 56, 59], altChord: [52, 58, 61], fifth: 44, step12Bass: 49, bassPattern: 'drive', section: 'outro' }, // 22: C#m7 -> C#dim7
  { bass: 35, chord: [50, 54, 57], altChord: [50, 56, 59], fifth: 42, step12Bass: 47, bassPattern: 'drive', section: 'outro' }, // 23: Bm7 -> E7/B -> A!
];

// Nostalgic variation (F# minor / wistful colors aligned 100% cleanly to TITLE_LEAD)
const TITLE_BARS_NOSTALGIC: readonly TitleBar[] = [
  // Intro (bars 0–3)
  { bass: 42, chord: [52, 57, 61], fifth: 37, bassPattern: 'hop', section: 'intro' }, // 0: F#m7
  { bass: 43, chord: [50, 55, 59], fifth: 38, bassPattern: 'walk', section: 'intro' }, // 1: G
  { bass: 35, chord: [50, 54, 57, 59], fifth: 42, bassPattern: 'hop', section: 'intro' }, // 2: Bm7
  { bass: 38, chord: [50, 53, 57], fifth: 45, bassPattern: 'walk', section: 'intro' }, // 3: Dm

  // Main A (bars 4–11)
  { bass: 42, chord: [52, 57, 61], fifth: 37, bassPattern: 'hop', section: 'mainA' }, // 4: F#m7
  { bass: 40, chord: [50, 55, 59], fifth: 47, bassPattern: 'walk', section: 'mainA' }, // 5: Em7
  { bass: 38, chord: [50, 54, 57, 61], fifth: 45, bassPattern: 'hop', section: 'mainA' }, // 6: Dmaj7
  { bass: 38, chord: [50, 53, 57], fifth: 45, bassPattern: 'walk', section: 'mainA' }, // 7: Dm
  { bass: 42, chord: [52, 57, 61], fifth: 37, bassPattern: 'hop', section: 'mainA' }, // 8: F#m7
  { bass: 40, chord: [50, 55, 59], fifth: 47, bassPattern: 'walk', section: 'mainA' }, // 9: Em7
  { bass: 35, chord: [50, 54, 57, 59], fifth: 42, bassPattern: 'hop', section: 'mainA' }, // 10: Bm7
  { bass: 40, chord: [50, 56, 59], fifth: 47, bassPattern: 'walk', section: 'mainA' }, // 11: E7

  // Main B (bars 12–19)
  { bass: 38, chord: [50, 54, 57, 61], fifth: 45, bassPattern: 'sync', section: 'mainB' }, // 12: Dmaj7
  { bass: 37, chord: [52, 56, 59, 61], fifth: 44, bassPattern: 'sync', section: 'mainB' }, // 13: C#m7
  { bass: 35, chord: [50, 54, 57, 59], fifth: 42, bassPattern: 'walk', section: 'mainB' }, // 14: Bm7
  { bass: 42, chord: [52, 56, 57, 61], fifth: 37, bassPattern: 'sync', section: 'mainB' }, // 15: F#m9/A
  { bass: 35, chord: [50, 54, 57, 59], fifth: 42, bassPattern: 'hop', section: 'mainB' }, // 16: Bm7
  { bass: 37, chord: [52, 56, 59, 61], fifth: 44, bassPattern: 'walk', section: 'mainB' }, // 17: C#m7
  { bass: 38, chord: [50, 54, 57, 61], fifth: 45, bassPattern: 'sync', section: 'mainB' }, // 18: Dmaj7
  { bass: 40, chord: [50, 56, 59], fifth: 47, bassPattern: 'walk', section: 'mainB' }, // 19: E7

  // Outro (bars 20–23)
  { bass: 42, chord: [54, 57, 61], fifth: 37, bassPattern: 'drive', section: 'outro' }, // 20: F#m
  { bass: 40, chord: [52, 56, 59, 62], fifth: 47, bassPattern: 'drive', section: 'outro' }, // 21: E7
  { bass: 37, chord: [52, 56, 59], altChord: [52, 58, 61], fifth: 44, step12Bass: 49, bassPattern: 'drive', section: 'outro' }, // 22: C#m7 -> C#dim7
  { bass: 35, chord: [50, 54, 57], altChord: [50, 56, 59], fifth: 42, step12Bass: 47, bassPattern: 'drive', section: 'outro' }, // 23: Bm7 -> E7/B
];

// Chill variation: warm jazzy maj7/m9 voicings over the user's A-major demo progression (104 BPM)
const TITLE_BARS_CHILL: readonly TitleBar[] = [
  // Intro (bars 0–3)
  { bass: 45, chord: [52, 56, 59, 61], fifth: 40, bassPattern: 'hop', section: 'intro' }, // 0: Amaj7
  { bass: 43, chord: [50, 55, 59, 62], fifth: 38, bassPattern: 'walk', section: 'intro' }, // 1: Gmaj(6)
  { bass: 38, chord: [50, 54, 57, 61], fifth: 45, bassPattern: 'hop', section: 'intro' }, // 2: Dmaj7
  { bass: 38, chord: [50, 53, 57, 60], fifth: 45, bassPattern: 'walk', section: 'intro' }, // 3: Dm7

  // Main A (bars 4–11)
  { bass: 45, chord: [52, 56, 59, 61], fifth: 40, bassPattern: 'hop', section: 'mainA' }, // 4: Amaj7
  { bass: 43, chord: [50, 55, 59, 62], fifth: 38, bassPattern: 'walk', section: 'mainA' }, // 5: G
  { bass: 38, chord: [50, 54, 57, 61], fifth: 45, bassPattern: 'hop', section: 'mainA' }, // 6: Dmaj7
  { bass: 38, chord: [50, 53, 57, 60], fifth: 45, bassPattern: 'walk', section: 'mainA' }, // 7: Dm7
  { bass: 45, chord: [52, 56, 59, 61], fifth: 40, bassPattern: 'hop', section: 'mainA' }, // 8: Amaj7
  { bass: 43, chord: [50, 55, 59, 62], fifth: 38, bassPattern: 'walk', section: 'mainA' }, // 9: G
  { bass: 38, chord: [50, 54, 57, 61], fifth: 45, bassPattern: 'hop', section: 'mainA' }, // 10: Dmaj7
  { bass: 40, chord: [50, 54, 56, 59], fifth: 47, bassPattern: 'walk', section: 'mainA' }, // 11: E9

  // Main B (bars 12–19)
  { bass: 38, chord: [50, 54, 57, 61], fifth: 45, bassPattern: 'sync', section: 'mainB' }, // 12: Dmaj7
  { bass: 37, chord: [52, 56, 59, 61], fifth: 44, bassPattern: 'sync', section: 'mainB' }, // 13: C#m7
  { bass: 35, chord: [50, 54, 57, 59], fifth: 42, bassPattern: 'walk', section: 'mainB' }, // 14: Bm7
  { bass: 45, chord: [52, 56, 59, 61], fifth: 40, bassPattern: 'sync', section: 'mainB' }, // 15: Amaj7
  { bass: 35, chord: [50, 54, 57, 59], fifth: 42, bassPattern: 'hop', section: 'mainB' }, // 16: Bm7
  { bass: 37, chord: [52, 56, 59, 61], fifth: 44, bassPattern: 'walk', section: 'mainB' }, // 17: C#m7
  { bass: 38, chord: [50, 54, 57, 61], fifth: 45, bassPattern: 'sync', section: 'mainB' }, // 18: Dmaj7
  { bass: 40, chord: [50, 57, 59], fifth: 47, bassPattern: 'walk', section: 'mainB' }, // 19: E9sus4

  // Outro (bars 20–23)
  { bass: 38, chord: [50, 54, 57, 61], fifth: 45, bassPattern: 'drive', section: 'outro' }, // 20: Dmaj7
  { bass: 40, chord: [52, 56, 59, 62], fifth: 47, bassPattern: 'drive', section: 'outro' }, // 21: E7
  { bass: 37, chord: [52, 56, 59], altChord: [52, 58, 61], fifth: 44, step12Bass: 49, bassPattern: 'drive', section: 'outro' }, // 22: C#m7 -> C#dim7
  { bass: 35, chord: [50, 54, 57], altChord: [50, 56, 59], fifth: 42, step12Bass: 47, bassPattern: 'drive', section: 'outro' }, // 23: Bm7 -> E7/B
];

function getTitleBars(vibe: TitleVibe): readonly TitleBar[] {
  if (vibe === 'nostalgic') return TITLE_BARS_NOSTALGIC;
  if (vibe === 'chill') return TITLE_BARS_CHILL;
  return TITLE_BARS;
}

const EMPTY_BAR: readonly number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

// Lead melody from the user's MIDI demo (G4–B5, strictly inside G4–D6):
// Catchy 3-3-2 call phrases paired with singing sustained answer notes & generous breathing rests!
const TITLE_LEAD: readonly (readonly number[])[] = [
  // Intro (bars 0–3): silent lead so warm midrange chords + bass + stop set the stage
  EMPTY_BAR,
  EMPTY_BAR,
  EMPTY_BAR,
  EMPTY_BAR,

  // Main A (bars 4–11)
  [73, 0, 0, 69, 0, 0, 73, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 4: C#5 - A4 - C#5
  [71, 0, 67, 0, 74, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 5: B4 G4 D5 (hold!)
  [78, 0, 0, 74, 0, 0, 78, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 6: F#5 - D5 - F#5
  [77, 0, 74, 0, 69, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 7: F5 D5 A4 (hold!)
  [73, 0, 0, 69, 0, 0, 73, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 8: C#5 - A4 - C#5
  [74, 0, 71, 0, 67, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 9: D5 B4 G4 (hold!)
  [78, 0, 0, 74, 0, 0, 78, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 10: F#5 - D5 - F#5
  [76, 0, 74, 0, 71, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 11: E5 D5 B4 (hold!) -> STOP!

  // Main B (bars 12–19)
  [78, 0, 0, 74, 0, 0, 78, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 12: F#5 - D5 - F#5
  [76, 0, 0, 73, 0, 0, 76, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 13: E5 - C#5 - E5
  [74, 0, 0, 71, 0, 0, 74, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 14: D5 - B4 - D5
  [73, 0, 71, 0, 68, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 15: C#5 B4 G#4 (hold!)
  [74, 0, 0, 71, 0, 0, 74, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 16: D5 - B4 - D5
  [76, 0, 0, 73, 0, 0, 76, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 17: E5 - C#5 - E5
  [78, 0, 0, 74, 0, 0, 78, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 18: F#5 - D5 - F#5
  [81, 0, 83, 0, 80, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 19: A5 B5 G#5 (hold!) -> BIG BREAK!

  // Outro (bars 20–23): lively turnaround leading smoothly back to bar 0 (A)!
  [73, 0, 0, 69, 0, 0, 73, 0, 76, 0, 0, 0, 0, 0, 0, 0], // 20: C#5 - A4 - C#5 E5 (hold!)
  [74, 0, 0, 71, 0, 0, 74, 0, 78, 0, 76, 0, 0, 0, 0, 0], // 21: D5 - B4 - D5 F#5 E5 (hold!)
  [76, 0, 0, 0, 73, 0, 76, 0, 78, 0, 0, 0, 73, 0, 76, 0], // 22: E5 - C#5 E5 F#5 - C#5 E5
  [74, 0, 0, 0, 78, 0, 74, 0, 76, 0, 0, 0, 0, 0, 71, 73], // 23: D5 - F#5 D5 E5 (hold!) B4 C#5
];

// Rich warm midrange accompaniment matched to reference other.wav (220–900 Hz body!)
// Turnaround bars (3, 11, 15, 19) keep a light breath at steps 9–10 then roll right back in at 11, 12, 14
// so phrases connect seamlessly just like the reference's second half (zero abrupt stops!).
const TITLE_EP_GROOVE_INTRO: readonly number[] = [1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 2, 0, 0, 0, 2, 0];
const TITLE_EP_GROOVE_MAIN_A: readonly number[] = [1, 0, 0, 2, 0, 0, 1, 0, 0, 0, 2, 0, 1, 0, 0, 0];
const TITLE_EP_GROOVE_MAIN_B: readonly number[] = [1, 0, 2, 0, 1, 0, 1, 0, 0, 0, 2, 0, 1, 0, 2, 0];
const TITLE_EP_GROOVE_TURNAROUND: readonly number[] = [1, 0, 0, 2, 0, 0, 1, 0, 0, 0, 0, 2, 1, 0, 2, 0];
const TITLE_EP_GROOVE_OUTRO: readonly number[] = [1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0];

function getTitleBassHit(
  bar: TitleBar,
  step: number,
  tr: number,
  useAlt: boolean,
  rootMidi: number,
): { midi: number; durSteps: number; vol: number; vel: number } | null {
  // Simple, calm, steady root+fifth bass groove matching the user's MIDI demo
  const isIntro = bar.section === 'intro';
  const isOutro = bar.section === 'outro';
  const fifthMidi = (useAlt ? bar.altBass! : bar.fifth ?? bar.bass) + tr;
  if (step === 0) {
    return {
      midi: rootMidi,
      durSteps: isIntro ? 4.2 : 3.6,
      vol: 0.25,
      vel: 94,
    };
  }
  if (step === 6) {
    return {
      midi: fifthMidi,
      durSteps: 2.1,
      vol: 0.21,
      vel: 82,
    };
  }
  if (step === 12) {
    const step12Midi = bar.step12Bass !== undefined ? bar.step12Bass + tr : fifthMidi;
    return {
      midi: step12Midi,
      durSteps: isIntro ? 1.8 : 1.6,
      vol: isOutro ? 0.19 : isIntro ? 0.15 : 0.17,
      vel: isOutro ? 76 : isIntro ? 64 : 70,
    };
  }
  return null;
}

function getTitleLeadDurSteps(barIdx: number, step: number, stopFrom?: number): number {
  // Honor the demo's singing sustained answer notes (e.g. step 4 held across beats 2–3!)
  const bar = TITLE_LEAD[barIdx];
  const limit = stopFrom !== undefined ? stopFrom : 16;
  let gap = 1;
  while (step + gap < limit && bar[step + gap] === 0) gap++;
  if (gap >= 5) return Math.min(gap - 0.8, 6.2);
  if (gap === 4) return 3.2;
  if (gap === 3) return 1.88;
  if (gap === 2) return step === 2 ? 1.4 : 1.05;
  return 0.92;
}

function getTitleEpGroove(section: TitleBar['section'], barIdx = 0): readonly number[] {
  if (barIdx === 3 || barIdx === 11 || barIdx === 15 || barIdx === 19) return TITLE_EP_GROOVE_TURNAROUND;
  if (section === 'intro') return TITLE_EP_GROOVE_INTRO;
  if (section === 'mainA') return TITLE_EP_GROOVE_MAIN_A;
  if (section === 'mainB') return TITLE_EP_GROOVE_MAIN_B;
  return TITLE_EP_GROOVE_OUTRO;
}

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
  private pcmMarimba: DsPcmSample | null = null;
  private pcmWarmBass: DsPcmSample | null = null;
  private pcmLobbyChord: DsPcmSample | null = null;
  private bgmBus: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private bgmDelay: DelayNode | null = null;
  private bgmDelaySend: GainNode | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private nextNoteTime = 0;
  private bgmMood: BgmMood = 'off';
  private bgmTransposeOverride: number | null = null;
  private titleVibe: TitleVibe = 'classic';
  private titleSwing = 0.05;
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

  public setTitleVibe(vibe: TitleVibe) {
    this.titleVibe = vibe;
  }

  public setTitleSwing(swing: number) {
    this.titleSwing = Math.max(0, Math.min(0.33, swing));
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
      case 'title':
        return getTitleVibeDefaults(this.titleVibe).bpm;
      case 'dojo':
        return 96;
      default:
        return 0;
    }
  }

  private getBgmColor(mood: BgmMood) {
    // Tighter handheld DS ceiling for punchy, rough lo-fi bite; warm rounded ceiling for home lobby
    const cutoff =
      mood === 'fever'
        ? 12400
        : mood === 'urgent'
          ? 11600
          : mood === 'title'
            ? 11800
            : mood === 'dojo'
              ? 8800
              : 11200;
    const gain =
      mood === 'off'
        ? 0.0001
        : mood === 'fever'
          ? 0.32
          : mood === 'title'
            ? 0.21
            : mood === 'dojo'
              ? 0.27
              : 0.3;
    // Near-dry slap send (intimate dry lobby sound matches narrow-stereo DS reference)
    const delaySend =
      mood === 'dojo' ? 0.045 : mood === 'title' ? 0.01 : mood === 'fever' ? 0.018 : 0.012;
    const slapTime = mood === 'dojo' ? 0.095 : mood === 'title' ? 0.068 : 0.064;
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
      } else if (this.bgmMood === 'title') {
        const swingOffset = getTitleSwingOffset(step, sixteenth, this.titleSwing);
        this.scheduleTitleStep(ctx, step, this.nextNoteTime + swingOffset, sixteenth);
      } else {
        this.scheduleDsMatchStep(ctx, step, this.nextNoteTime, sixteenth, this.bgmMood);
      }
      this.nextNoteTime += sixteenth;
      const loopSteps = this.bgmMood === 'title' ? getTitleBars(this.titleVibe).length * 16 : 256;
      this.bgmStep = (this.bgmStep + 1) % loopSteps;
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

  private scheduleTitleStep(ctx: BaseAudioContext, globalStep: number, t: number, stepDur: number) {
    if (!this.bgmBus) return;
    const bars = getTitleBars(this.titleVibe);
    const barIdx = Math.floor(globalStep / 16) % bars.length;
    const step = globalStep % 16;
    const bar = bars[barIdx];
    const tr = this.bgmTransposeOverride ?? 0;
    const useAltBass = bar.altBass !== undefined && step >= 8;
    const useAltChord = bar.altChord !== undefined && step >= 8;
    const rootMidi = (useAltBass ? bar.altBass! : bar.bass) + tr;
    const chordMidis = (useAltChord ? bar.altChord! : bar.chord).map((m) => m + tr);
    const isIntro = bar.section === 'intro';
    const isOutro = bar.section === 'outro';
    const isOddBar = barIdx % 2 === 1;
    // Sudden full-band silence ("スッ…!") on turnaround break steps for playful DS contrast
    if (bar.stopFrom !== undefined && step >= bar.stopFrom) return;

    // 1) Centered pure-mono warm bass with simple steady root+fifth groove
    const bassSample = this.pcmWarmBass ?? this.pcmBass;
    if (bassSample) {
      const bassHit = getTitleBassHit(bar, step, tr, useAltBass, rootMidi);
      if (bassHit) {
        const clampedBassDur =
          bar.stopFrom !== undefined ? Math.min(bassHit.durSteps, Math.max(0.4, bar.stopFrom - step)) : bassHit.durSteps;
        this.dsLobbyBass(ctx, bassSample, t, midiToHz(bassHit.midi), stepDur * clampedBassDur, bassHit.vol);
      }
    }

    // 2) Warm sustained midrange chords (220–900 Hz body matched to reference other.wav!)
    const epGroove = getTitleEpGroove(bar.section, barIdx);
    const epHit = epGroove[step];
    const chordSample = this.pcmLobbyChord ?? this.pcmEp;
    if (epHit > 0 && chordSample) {
      const baseVol = isOutro ? 0.14 : isIntro ? 0.135 : bar.section === 'mainB' ? 0.132 : 0.122;
      // Scale gently by chord density so 3-note and 4-note voicings share identical cozy loudness
      const densityScale = 3 / Math.max(3, chordMidis.length);
      const epVol = (epHit === 1 ? baseVol : baseVol * 0.78) * densityScale;
      const rawSteps = epHit === 1 ? 2.25 : 1.38;
      const durSteps =
        bar.stopFrom !== undefined ? Math.min(rawSteps, Math.max(0.35, bar.stopFrom - step)) : rawSteps;
      const epDur = stepDur * durSteps;
      const pans = [-0.14, -0.04, 0.06, 0.14];
      const lpHz = isOutro ? 2150 : bar.section === 'mainB' ? 1950 : isIntro ? 1680 : 1820;
      chordMidis.forEach((m, idx) => {
        this.dsLobbyChord(
          ctx,
          chordSample,
          t,
          midiToHz(m),
          epDur,
          epVol,
          lpHz,
          pans[idx % pans.length],
        );
      });
    }

    // 3) Sweet, sustained pure-sine DS ocarina/flute lead (honoring singing sustained notes!)
    const leadMidi = TITLE_LEAD[barIdx][step];
    if (leadMidi > 0) {
      const m = leadMidi + tr;
      const dur = stepDur * getTitleLeadDurSteps(barIdx, step, bar.stopFrom);
      this.dsLobbyLead(ctx, t, midiToHz(m), dur, isOutro ? 0.145 : 0.135);
    }

    // 4) Sparse, funky, nearly-mono DS lobby drums:
    //    Counted in 8ths (1-2-3-4-5-6-7-8 = steps 0,2,4,6,8,10,12,14):
    //    - Kick on 1 (step 0) and 4 (step 6)
    //    - Signature other_click_B hollow pop tuned to tonic A5 (81+tr): 2 hits on 2 (step 2) and 1 hit on 3 (step 4)
    //    - Light woody rim-click anchor on 7 (step 12)
    //    - 4-step rising 9–11kHz crisp tick pickup (steps 8–11 of odd bars)
    if (step === 0 || step === 6) {
      this.dsLobbyKick(ctx, t, step === 0 ? (isOutro ? 0.22 : 0.27) : isOutro ? 0.19 : 0.24);
    }
    if (step === 2) {
      this.dsLobbyClickSnap(
        ctx,
        t,
        midiToHz(81 + tr),
        stepDur,
        isOutro ? 0.17 : 0.155,
        'double',
      );
    } else if (step === 4) {
      this.dsLobbyClickSnap(ctx, t, midiToHz(81 + tr), stepDur, isOutro ? 0.185 : 0.17, 'single');
    }
    if (step === 12) {
      this.dsLobbyRimClick(ctx, t, isOutro ? 0.13 : 0.115, 0.12);
    }

    if (isOutro) {
      if (isOddBar && step >= 8 && step <= 11) {
        const idx = step - 8;
        this.dsLobbyTick(ctx, t, 0.032 + idx * 0.012, 8600 + idx * 950, idx % 2 === 0 ? 0.04 : -0.04);
      } else if (step % 2 === 0 || step >= 14) {
        const vel = step >= 14 ? 0.052 : step === 8 ? 0.042 : 0.03;
        this.dsLobbyTick(ctx, t, vel, step === 8 ? 9200 : 10400, step % 2 === 0 ? 0.05 : -0.05);
      }
    } else if (isOddBar && step >= 8 && step <= 11) {
      // Signature rising 16th-note crisp tick pickup right into the beat-4 950Hz click-snap
      const idx = step - 8;
      const vols = [0.024, 0.034, 0.046, 0.06];
      const freqs = [6200, 8800, 10200, 9400];
      this.dsLobbyTick(ctx, t, vols[idx], freqs[idx], idx % 2 === 0 ? -0.03 : 0.03);
    } else if (!isOddBar && step === 8) {
      // Delicate single air tick on beat 3 of even bars
      this.dsLobbyTick(ctx, t, 0.026, 9800, -0.03);
    } else if (step === 15) {
      // Subtle forward-momentum off-beat tick pickup into next bar's beat 1 (matches reference drums!)
      this.dsLobbyTick(ctx, t, 0.034, 10200, 0.04);
    }
  }

  private dsLobbyKick(ctx: BaseAudioContext, t: number, vol: number) {
    if (!this.bgmBus) return;
    // Reference-tuned deep mono sub-kick (~60Hz peak, ~85ms decay, minimal mid click)
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, t);
    osc.frequency.exponentialRampToValueAtTime(56, t + 0.068);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.003);
    g.gain.exponentialRampToValueAtTime(vol * 0.22, t + 0.068);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.098);

    osc.connect(g);
    g.connect(this.bgmBus);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  private dsLobbyClickSnap(
    ctx: BaseAudioContext,
    t: number,
    freq: number,
    stepDur: number,
    vol: number,
    mode: 'single' | 'double' | 'triple',
  ) {
    if (!this.bgmBus) return;
    // Matched directly to uploaded other_click_B_c5150642.wav:
    //   - Exact pitch: Bb5 (932.3Hz, transposes with key)
    //   - Purity: H1 = 1.000, H2 = 0.025, virtually zero upper noise
    //   - Shape: ~2ms crisp attack -> ~18–22ms tight hollow pop decay
    //   - Pan: slightly left (-0.14 to -0.24)
    const bounceGap = stepDur * (2 / 3); // 83.3ms at 120 BPM
    const taps: { dt: number; gain: number; pan: number }[] =
      mode === 'triple'
        ? [
            { dt: -bounceGap, gain: 0.52, pan: -0.14 },
            { dt: 0, gain: 1.0, pan: -0.24 },
            { dt: bounceGap, gain: 0.55, pan: -0.14 },
          ]
        : mode === 'double'
          ? [
              { dt: 0, gain: 1.0, pan: -0.24 },
              { dt: bounceGap, gain: 0.54, pan: -0.14 },
            ]
          : [{ dt: 0, gain: 1.0, pan: -0.18 }];

    for (const tap of taps) {
      const startT = Math.max(0, t + tap.dt);
      const peak = vol * tap.gain;

      const f1 = ctx.createOscillator();
      f1.type = 'sine';
      f1.frequency.setValueAtTime(freq, startT);

      const g1 = ctx.createGain();
      g1.gain.setValueAtTime(0.0001, startT);
      g1.gain.linearRampToValueAtTime(peak, startT + 0.0022);
      g1.gain.exponentialRampToValueAtTime(peak * 0.42, startT + 0.011);
      g1.gain.exponentialRampToValueAtTime(0.0001, startT + 0.026);

      f1.connect(g1);
      this.routeToBus(ctx, g1, tap.pan, false);
      f1.start(startT);
      f1.stop(startT + 0.032);

      // Tiny 2nd harmonic warmth (measured H2/H1 = 0.025)
      const f2 = ctx.createOscillator();
      f2.type = 'sine';
      f2.frequency.setValueAtTime(freq * 2, startT);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.0001, startT);
      g2.gain.linearRampToValueAtTime(peak * 0.026, startT + 0.0018);
      g2.gain.exponentialRampToValueAtTime(0.0001, startT + 0.018);

      f2.connect(g2);
      this.routeToBus(ctx, g2, tap.pan, false);
      f2.start(startT);
      f2.stop(startT + 0.024);
    }
  }

  private dsLobbyRimClick(ctx: BaseAudioContext, t: number, vol: number, pan = 0.12) {
    if (!this.bgmBus) return;
    // Reference-tuned lighter odd-bar beat-2 ping-pong click (950–1220Hz wood + 2350Hz stick transient + airy 9kHz tip)
    const wood = ctx.createOscillator();
    wood.type = 'triangle';
    wood.frequency.setValueAtTime(1180, t);
    wood.frequency.exponentialRampToValueAtTime(920, t + 0.014);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1120;
    bp.Q.value = 2.1;

    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.0001, t);
    wg.gain.linearRampToValueAtTime(vol, t + 0.001);
    wg.gain.exponentialRampToValueAtTime(0.0001, t + 0.026);

    wood.connect(bp);
    bp.connect(wg);
    this.routeToBus(ctx, wg, pan, false);
    wood.start(t);
    wood.stop(t + 0.032);

    // Crisp 2.35kHz stick snap
    const stick = ctx.createOscillator();
    stick.type = 'sine';
    stick.frequency.setValueAtTime(2420, t);
    stick.frequency.exponentialRampToValueAtTime(1750, t + 0.008);

    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.0001, t);
    sg.gain.linearRampToValueAtTime(vol * 0.42, t + 0.001);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);

    stick.connect(sg);
    this.routeToBus(ctx, sg, pan, false);
    stick.start(t);
    stick.stop(t + 0.016);

    // Delicate airy 9kHz fingertip click
    this.dsLobbyTick(ctx, t, vol * 0.3, 9000, pan);
  }

  private dsLobbyTick(ctx: BaseAudioContext, t: number, vol: number, centerHz = 9400, pan = 0) {
    if (!this.bgmBus || !this.lfsrWhite) return;
    // Reference-tuned crisp narrow-band 6–11kHz tick (~28ms clean decay, instantaneous click attack)
    const src = ctx.createBufferSource();
    src.buffer = this.lfsrWhite;
    src.playbackRate.setValueAtTime(1.55, t);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = centerHz;
    bp.Q.value = 1.9;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.001);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);

    src.connect(bp);
    bp.connect(g);
    this.routeToBus(ctx, g, pan, false);
    src.start(t);
    src.stop(t + 0.036);
  }

  private dsLobbyBass(
    ctx: BaseAudioContext,
    sample: DsPcmSample,
    t: number,
    freq: number,
    dur: number,
    vol: number,
  ) {
    if (!this.bgmBus) return;
    // Strictly centered mono warm rounded bass (strong fundamental + H2 warmth, gentle rolloff)
    const src = ctx.createBufferSource();
    src.buffer = sample.buffer;
    src.loop = true;
    const rate = Math.max(0.1, freq / sample.baseHz);
    src.playbackRate.setValueAtTime(rate, t);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.7;
    lp.frequency.setValueAtTime(420, t);
    lp.frequency.exponentialRampToValueAtTime(240, t + Math.max(0.08, dur * 0.85));

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol * 0.62, t + 0.008);
    g.gain.setValueAtTime(vol * 0.5, t + Math.max(0.02, dur * 0.62));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(lp);
    lp.connect(g);
    g.connect(this.bgmBus);

    // Pure sine anchor so Bb1 / F1 / Eb2 fundamentals stay solid and clean
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, t);

    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.0001, t);
    sg.gain.linearRampToValueAtTime(vol * 0.72, t + 0.008);
    sg.gain.setValueAtTime(vol * 0.58, t + Math.max(0.02, dur * 0.68));
    sg.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    sub.connect(sg);
    sg.connect(this.bgmBus);

    src.start(t);
    sub.start(t);
    src.stop(t + dur + 0.015);
    sub.stop(t + dur + 0.015);
  }

  private dsLobbyChord(
    ctx: BaseAudioContext,
    sample: DsPcmSample,
    t: number,
    freq: number,
    dur: number,
    vol: number,
    lpHz: number,
    pan = 0,
  ) {
    if (!this.bgmBus) return;
    // Reference other.wav midrange EP/pad body: warm H1/H2/H3 core (220–900 Hz),
    // ~12ms attack, steady warm sustain holding around -5..-8dB across the note, rounded release.
    const src = ctx.createBufferSource();
    src.buffer = sample.buffer;
    src.loop = true;
    src.playbackRate.setValueAtTime(Math.max(0.1, freq / sample.baseHz), t);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.55;
    lp.frequency.setValueAtTime(lpHz, t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(760, lpHz * 0.62), t + Math.max(0.08, dur));

    const attack = Math.min(0.012, dur * 0.18);
    const release = Math.min(0.055, Math.max(0.025, dur * 0.25));
    const endT = t + dur + release;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.linearRampToValueAtTime(vol * 0.68, t + Math.min(dur, attack + 0.045));
    g.gain.linearRampToValueAtTime(vol * 0.52, t + Math.max(attack + 0.05, dur));
    g.gain.exponentialRampToValueAtTime(0.0001, endT);

    src.connect(lp);
    lp.connect(g);
    this.routeToBus(ctx, g, pan, false);

    src.start(t);
    src.stop(endT + 0.012);
  }

  private dsLobbyLead(
    ctx: BaseAudioContext,
    t: number,
    freq: number,
    dur: number,
    vol: number,
  ) {
    if (!this.bgmBus) return;
    // Reference-tuned lead (isolated note average): pure H1=1.000, tiny H2=0.028, H3=0.013,
    // soft bloom on attack (Early H2≈0.053, H3≈0.059), steady pitch (no bend/vibrato),
    // ~16ms smooth attack, sustained flat body, ~50ms rounded release, pan ≈ +0.03.
    const attack = Math.min(0.018, dur * 0.22);
    const release = Math.min(0.052, Math.max(0.028, dur * 0.3));
    const endT = t + dur + release;

    // Fundamental (pure sine core — dead-steady pitch)
    const f1 = ctx.createOscillator();
    f1.type = 'sine';
    f1.frequency.setValueAtTime(freq, t);

    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.0001, t);
    g1.gain.linearRampToValueAtTime(vol, t + attack);
    // Gentle sustained body (subtle bloom mirroring measured envelope ~1.04 -> 0.96 -> 1.06)
    const midT = t + attack + (dur - attack) * 0.5;
    if (midT > t + attack + 0.008 && t + dur > midT + 0.008) {
      g1.gain.linearRampToValueAtTime(vol * 0.94, midT);
      g1.gain.linearRampToValueAtTime(vol * 1.02, t + dur);
    } else {
      g1.gain.setValueAtTime(vol, t + Math.max(attack + 0.004, dur));
    }
    g1.gain.exponentialRampToValueAtTime(0.0001, endT);

    f1.connect(g1);
    this.routeToBus(ctx, g1, 0.03, true);
    f1.start(t);
    f1.stop(endT + 0.01);

    // Subtle 2nd harmonic (gentle onset bloom ~0.053 -> steady ~0.028)
    const f2 = ctx.createOscillator();
    f2.type = 'sine';
    f2.frequency.setValueAtTime(freq * 2, t);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, t);
    g2.gain.linearRampToValueAtTime(vol * 0.055, t + Math.min(0.012, attack));
    g2.gain.exponentialRampToValueAtTime(vol * 0.028, t + Math.min(0.055, Math.max(0.025, dur * 0.6)));
    g2.gain.exponentialRampToValueAtTime(0.0001, endT);
    f2.connect(g2);
    this.routeToBus(ctx, g2, 0.03, false);
    f2.start(t);
    f2.stop(endT + 0.01);

    // Subtle 3rd harmonic (soft chiff on onset ~0.059 -> fades smoothly to ~0.012)
    const f3 = ctx.createOscillator();
    f3.type = 'sine';
    f3.frequency.setValueAtTime(freq * 3, t);
    const g3 = ctx.createGain();
    g3.gain.setValueAtTime(0.0001, t);
    g3.gain.linearRampToValueAtTime(vol * 0.058, t + Math.min(0.01, attack));
    g3.gain.exponentialRampToValueAtTime(vol * 0.012, t + Math.min(0.048, Math.max(0.022, dur * 0.5)));
    g3.gain.exponentialRampToValueAtTime(0.0001, endT);
    f3.connect(g3);
    this.routeToBus(ctx, g3, 0.03, false);
    f3.start(t);
    f3.stop(endT + 0.01);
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
    // Warm hollow DS marimba / wood-bar wavetable for the lobby melody
    this.pcmMarimba = createDsPcmCycle(
      ctx,
      261.63,
      4,
      24,
      (p) =>
        Math.sin(2 * Math.PI * p) * 0.8 +
        Math.sin(4 * Math.PI * p) * 0.18 +
        Math.sin(8 * Math.PI * p) * 0.12,
    );
    // Warm rounded lobby bass (matched harmonic profile: strong H1, warm H2 ~0.62, soft upper harmonics)
    this.pcmWarmBass = createDsPcmCycle(
      ctx,
      116.54,
      3,
      28,
      (p) =>
        Math.sin(2 * Math.PI * p) * 1.0 +
        Math.sin(4 * Math.PI * p) * 0.62 +
        Math.sin(6 * Math.PI * p) * 0.14 +
        Math.sin(8 * Math.PI * p) * 0.16,
    );
    // Warm midrange lobby chord EP/key (measured other.wav intro chord spectrum: H1=1.00, H2=0.46, H3=0.41, H4=0.10, H5=0.14, H6=0.06)
    this.pcmLobbyChord = createDsPcmCycle(
      ctx,
      261.63,
      2,
      36,
      (p) =>
        Math.sin(2 * Math.PI * p) * 1.0 +
        Math.sin(4 * Math.PI * p) * 0.46 +
        Math.sin(6 * Math.PI * p) * 0.41 +
        Math.sin(8 * Math.PI * p) * 0.1 +
        Math.sin(10 * Math.PI * p) * 0.14 +
        Math.sin(12 * Math.PI * p) * 0.06,
    );

    this.lfsrWhite = createLfsrWhiteBuffer(ctx, 0.5, 4);
    this.lfsrMetal = createLfsrMetalBuffer(ctx, 2);
  }

  public static async renderBgmWav(
    mood: Exclude<BgmMood, 'off'>,
    transpose?: number,
    loops = 1,
    sampleRate = 44100,
    titleOptions?: { vibe?: TitleVibe; swing?: number },
  ): Promise<Blob> {
    const temp = new ArcadeAudio();
    const vibe = titleOptions?.vibe ?? 'classic';
    const swing = titleOptions?.swing ?? getTitleVibeDefaults(vibe).swing;
    temp.bgmMood = mood;
    temp.setTitleVibe(vibe);
    temp.setTitleSwing(swing);
    const bpm = temp.getBgmBpm(mood);
    const stepDur = 60 / bpm / 4;
    const stepsPerLoop =
      mood === 'dojo'
        ? DOJO_ROOTS.length * 16
        : mood === 'title'
          ? getTitleBars(vibe).length * 16
          : MATCH_BARS.length * 16;
    const safeLoops = Math.max(1, Math.min(4, Math.round(loops)));
    const totalSteps = stepsPerLoop * safeLoops;
    const tailSec = 0.55;
    const durationSec = totalSteps * stepDur + tailSec;
    const offline = new OfflineAudioContext(2, Math.ceil(durationSec * sampleRate), sampleRate);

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
      } else if (mood === 'title') {
        const swingOffset = getTitleSwingOffset(step, stepDur, swing);
        temp.scheduleTitleStep(offline, step, t + swingOffset, stepDur);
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
    titleOptions?: { vibe?: TitleVibe; swing?: number },
  ): Blob {
    const temp = new ArcadeAudio();
    const vibe = titleOptions?.vibe ?? 'classic';
    const swing = titleOptions?.swing ?? getTitleVibeDefaults(vibe).swing;
    temp.setTitleVibe(vibe);
    temp.setTitleSwing(swing);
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

    if (mood === 'title') {
      const bars = getTitleBars(vibe);
      const stepsPerLoop = bars.length * 16;
      const totalSteps = stepsPerLoop * safeLoops;
      for (let globalStep = 0; globalStep < totalSteps; globalStep++) {
        const barIdx = Math.floor(globalStep / 16) % bars.length;
        const step = globalStep % 16;
        const bar = bars[barIdx];
        const useAltBass = bar.altBass !== undefined && step >= 8;
        const useAltChord = bar.altChord !== undefined && step >= 8;
        const rootMidi = (useAltBass ? bar.altBass! : bar.bass) + tr;
        const chordMidis = (useAltChord ? bar.altChord! : bar.chord).map((m) => m + tr);
        const isIntro = bar.section === 'intro';
        const isOutro = bar.section === 'outro';
        const isOddBar = barIdx % 2 === 1;
        // Full-band break stop mirrors live playback
        if (bar.stopFrom !== undefined && step >= bar.stopFrom) continue;

        const swingTicks = Math.round(getTitleSwingOffset(step, stepTicks, swing));
        const tick = globalStep * stepTicks + swingTicks;

        // Simple steady mono bass matching live playback
        const bassHit = getTitleBassHit(bar, step, tr, useAltBass, rootMidi);
        if (bassHit) {
          const clampedBassDur =
            bar.stopFrom !== undefined ? Math.min(bassHit.durSteps, Math.max(0.4, bar.stopFrom - step)) : bassHit.durSteps;
          bassNotes.push({
            tick,
            dur: Math.round(stepTicks * clampedBassDur),
            note: clampMidi(bassHit.midi),
            vel: bassHit.vel,
          });
        }

        const epGroove = getTitleEpGroove(bar.section, barIdx);
        const epHit = epGroove[step];
        if (epHit > 0) {
          const baseVel = isOutro ? 94 : isIntro ? 90 : bar.section === 'mainB' ? 88 : 82;
          const rawSteps = epHit === 1 ? 2.25 : 1.38;
          const durSteps =
            bar.stopFrom !== undefined ? Math.min(rawSteps, Math.max(0.35, bar.stopFrom - step)) : rawSteps;
          for (const cm of chordMidis) {
            epNotes.push({
              tick,
              dur: Math.round(stepTicks * durSteps),
              note: clampMidi(cm),
              vel: epHit === 1 ? baseVel : Math.round(baseVel * 0.78),
            });
          }
        }

        const leadMidi = TITLE_LEAD[barIdx][step];
        if (leadMidi > 0) {
          leadNotes.push({
            tick,
            dur: Math.round(stepTicks * getTitleLeadDurSteps(barIdx, step, bar.stopFrom)),
            note: clampMidi(leadMidi + tr),
            vel: isOutro ? 98 : 92,
          });
        }

        if (step === 0 || step === 6) {
          drumNotes.push({ tick, dur: 90, note: 36, vel: step === 0 ? 96 : 84 });
        }
        if (step === 2) {
          // 8th-note "2": 2 hits (83ms 16th-triplet bounce) -> GM Side Stick (37)
          const baseVel = isOutro ? 84 : 78;
          const gapTicks = Math.round(stepTicks * (2 / 3));
          drumNotes.push({ tick, dur: 28, note: 37, vel: baseVel });
          drumNotes.push({ tick: tick + gapTicks, dur: 28, note: 37, vel: Math.round(baseVel * 0.56) });
        } else if (step === 4) {
          // 8th-note "3": 1 clean hit -> GM Side Stick (37)
          drumNotes.push({ tick, dur: 28, note: 37, vel: isOutro ? 92 : 86 });
        }
        if (step === 12) {
          // 8th-note "7": light woody rim-click anchor -> GM High Wood Block (76)
          drumNotes.push({ tick, dur: 40, note: 76, vel: isOutro ? 76 : 68 });
        }
        if (isOutro) {
          if (isOddBar && step >= 8 && step <= 11) {
            const idx = step - 8;
            drumNotes.push({ tick, dur: 35, note: 42, vel: 48 + idx * 12 });
          } else if (step % 2 === 0 || step >= 14) {
            drumNotes.push({ tick, dur: 35, note: 42, vel: step >= 14 ? 72 : step === 8 ? 58 : 44 });
          }
        } else if (isOddBar && step >= 8 && step <= 11) {
          const idx = step - 8;
          drumNotes.push({ tick, dur: 35, note: 42, vel: 44 + idx * 13 });
        } else if (!isOddBar && step === 8) {
          drumNotes.push({ tick, dur: 35, note: 42, vel: 40 });
        } else if (step === 15) {
          drumNotes.push({ tick, dur: 35, note: 42, vel: 48 });
        }
      }
      return buildMidiBlob({
        bpm,
        tpq: TPQ,
        tracks: [
          { name: 'Lobby Lead (Ocarina)', channel: 0, program: 79, notes: leadNotes },
          { name: 'Staccato Chords', channel: 1, program: 4, notes: epNotes },
          { name: 'Warm Mono Bass', channel: 2, program: 33, notes: bassNotes },
          { name: 'Lobby Drums', channel: 9, notes: drumNotes },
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
    } else {
      this.syncBgmTimer();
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

  public playUiHover() {
    // Only play if already unlocked (never force-start AudioContext on passive mouse hover)
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    this.tone(880, 988, 0.024, 'sine', 0.018);
  }

  public playUiSelect() {
    this.unlock();
    this.tone(554.37, 880, 0.048, 'triangle', 0.052, 0);
    this.tone(1108.73, 1318.5, 0.055, 'sine', 0.028, 0.024);
  }

  public playUiBack() {
    this.unlock();
    this.tone(659.25, 440, 0.056, 'triangle', 0.046, 0);
  }

  public playUiFlip() {
    this.unlock();
    this.tone(493.88, 739.99, 0.055, 'sine', 0.052, 0);
    this.noiseBurst(0.036, 1800, 3200, 0.016, 0.008);
  }

  // ---- Japanese (Wa-fu) UI SFX for the Sorting Shoji Dojo & its mode card ----

  public playWaHover() {
    // Delicate bamboo/koto pluck tick (only after unlock)
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    this.tone(740, 784, 0.022, 'sine', 0.018, 0);
    this.tone(1480, 1480, 0.02, 'triangle', 0.009, 0);
  }

  private hyoshigiStrike(ctx: AudioContext, t0: number, freq: number, vol: number) {
    // Hardwood bar partials (inharmonic ratios typical of dense kashi/rosewood clappers)
    const partials: readonly [number, number, number][] = [
      [freq, 0.42, 0.085],
      [freq * 1.54, 0.62, 0.072],
      [freq * 2.38, 0.36, 0.048],
      [freq * 3.22, 0.18, 0.032],
    ];
    for (const [hz, ratio, dur] of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz * 1.035, t0);
      osc.frequency.exponentialRampToValueAtTime(hz, t0 + 0.012);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(vol * ratio, t0 + 0.0016);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    }
    // Crisp percussive wood-on-wood transient crack
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(freq * 2.15, t0);
      bp.frequency.exponentialRampToValueAtTime(freq * 1.45, t0 + 0.028);
      bp.Q.value = 2.6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol * 0.95, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.03);
      src.connect(bp);
      bp.connect(gain);
      gain.connect(ctx.destination);
      src.start(t0);
      src.stop(t0 + 0.045);
    }
  }

  private taikoHit(ctx: AudioContext, t0: number, strength: number, dur: number, pitchScale: number) {
    // Master lowpass keeps the barrel warm and prevents harsh synth fizz
    const bodyOut = ctx.createBiquadFilter();
    bodyOut.type = 'lowpass';
    bodyOut.frequency.setValueAtTime(420, t0);
    bodyOut.frequency.exponentialRampToValueAtTime(190, t0 + Math.min(dur, 0.35));
    bodyOut.Q.value = 0.7;
    bodyOut.connect(ctx.destination);

    // 1) Cavernous barrel sub-fundamental (deep chest thump)
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(118 * pitchScale, t0);
    sub.frequency.exponentialRampToValueAtTime(60 * pitchScale, t0 + 0.065);
    sub.frequency.exponentialRampToValueAtTime(51 * pitchScale, t0 + dur);
    subGain.gain.setValueAtTime(0.0001, t0);
    subGain.gain.linearRampToValueAtTime(0.42 * strength, t0 + 0.006);
    subGain.gain.exponentialRampToValueAtTime(0.16 * strength, t0 + dur * 0.28);
    subGain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    sub.connect(subGain);
    subGain.connect(bodyOut);
    sub.start(t0);
    sub.stop(t0 + dur + 0.04);

    // 2) Coupled circular drumhead mode (~1.58x Bessel overtone; reads clearly on phone speakers)
    const head = ctx.createOscillator();
    const headGain = ctx.createGain();
    head.type = 'triangle';
    head.frequency.setValueAtTime(192 * pitchScale, t0);
    head.frequency.exponentialRampToValueAtTime(104 * pitchScale, t0 + 0.075);
    head.frequency.exponentialRampToValueAtTime(92 * pitchScale, t0 + dur * 0.65);
    headGain.gain.setValueAtTime(0.0001, t0);
    headGain.gain.linearRampToValueAtTime(0.2 * strength, t0 + 0.005);
    headGain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.62);
    head.connect(headGain);
    headGain.connect(bodyOut);
    head.start(t0);
    head.stop(t0 + dur * 0.65 + 0.03);

    // 3) Secondary barrel rim resonance for rich wooden depth
    const wood = ctx.createOscillator();
    const woodGain = ctx.createGain();
    wood.type = 'sine';
    wood.frequency.setValueAtTime(152 * pitchScale, t0);
    wood.frequency.exponentialRampToValueAtTime(118 * pitchScale, t0 + 0.14);
    woodGain.gain.setValueAtTime(0.0001, t0);
    woodGain.gain.linearRampToValueAtTime(0.11 * strength, t0 + 0.004);
    woodGain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.min(dur * 0.42, 0.28));
    wood.connect(woodGain);
    woodGain.connect(bodyOut);
    wood.start(t0);
    wood.stop(t0 + Math.min(dur * 0.42, 0.28) + 0.03);

    // 4) Bachi strike on taut cowhide skin (low-mid leather thwack + crisp stick slap)
    if (this.noiseBuffer) {
      const thwack = ctx.createBufferSource();
      thwack.buffer = this.noiseBuffer;
      const thwackBp = ctx.createBiquadFilter();
      thwackBp.type = 'bandpass';
      thwackBp.frequency.setValueAtTime(340, t0);
      thwackBp.frequency.exponentialRampToValueAtTime(165, t0 + 0.055);
      thwackBp.Q.value = 1.3;
      const thwackGain = ctx.createGain();
      thwackGain.gain.setValueAtTime(0.24 * strength, t0);
      thwackGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.065);
      thwack.connect(thwackBp);
      thwackBp.connect(thwackGain);
      thwackGain.connect(ctx.destination);
      thwack.start(t0);
      thwack.stop(t0 + 0.08);

      const slap = ctx.createBufferSource();
      slap.buffer = this.noiseBuffer;
      const slapBp = ctx.createBiquadFilter();
      slapBp.type = 'bandpass';
      slapBp.frequency.setValueAtTime(1320, t0);
      slapBp.frequency.exponentialRampToValueAtTime(680, t0 + 0.02);
      slapBp.Q.value = 1.8;
      const slapGain = ctx.createGain();
      slapGain.gain.setValueAtTime(0.095 * strength, t0);
      slapGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.022);
      slap.connect(slapBp);
      slapBp.connect(slapGain);
      slapGain.connect(ctx.destination);
      slap.start(t0);
      slap.stop(t0 + 0.035);
    }
  }

  public playWaSelect() {
    // Crisp hyoshigi (拍子木) wooden clapper strike
    this.unlock();
    const ctx = this.ready();
    if (!ctx) return;
    this.hyoshigiStrike(ctx, ctx.currentTime, 1380, 0.16);
  }

  public playWaConfirm() {
    // Hyoshigi wooden click + rising Yo-scale koto sparkle (D6)
    this.unlock();
    this.tone(740, 587.33, 0.046, 'triangle', 0.068, 0);
    this.noiseBurst(0.032, 2100, 1500, 0.045, 0);
    this.tone(1174.66, 1174.66, 0.095, 'sine', 0.032, 0.03);
    this.tone(1760, 1760, 0.11, 'sine', 0.018, 0.055);
  }

  public playWaBack() {
    // Soft hollow bamboo downward pop "koto"
    this.unlock();
    this.tone(587.33, 392, 0.062, 'triangle', 0.05, 0);
    this.noiseBurst(0.024, 980, 620, 0.022, 0);
  }

  public playWaFlip() {
    // Hinoki kifuda wood clack + soft sliding washi-paper whisper
    this.unlock();
    this.tone(840, 580, 0.038, 'triangle', 0.06, 0);
    this.noiseBurst(0.026, 2200, 1600, 0.034, 0);
    this.noiseBurst(0.088, 1500, 2600, 0.024, 0.018);
  }

  public playDojoStart() {
    // Ceremonial o-daiko (大太鼓) double strike: "Do-Don!" (ドドン！)
    this.unlock();
    const ctx = this.ready();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    // First hit: tighter preparatory "ドッ"
    this.taikoHit(ctx, t0, 0.72, 0.28, 1.06);
    // Second hit: heavy booming "ドーーーン！"
    this.taikoHit(ctx, t0 + 0.15, 1.0, 0.92, 0.98);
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
    this.pcmMarimba = null;
    this.pcmWarmBass = null;
    this.pcmLobbyChord = null;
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
