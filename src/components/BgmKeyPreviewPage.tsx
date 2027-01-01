import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Download, FileMusic, Loader2, Pause, Play } from 'lucide-react';
import {
  ArcadeAudio,
  getDefaultBgmTranspose,
  getTitleVibeDefaults,
  type BgmMood,
  type TitleVibe,
} from '../game/audio';

interface KeyOption {
  semitones: number;
  label: string;
}

const NOTE_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

function getKeyLabelForMood(mood: BgmMood, semitones: number): string {
  const basePitch = mood === 'title' ? 9 : 0; // title is natively A major (user demo); match family is C major
  return NOTE_NAMES[((basePitch + semitones) % 12 + 12) % 12];
}

const KEY_OPTIONS: readonly KeyOption[] = [
  { semitones: -5, label: 'G' },
  { semitones: -4, label: 'Ab' },
  { semitones: -3, label: 'A' },
  { semitones: -2, label: 'Bb' },
  { semitones: -1, label: 'B' },
  { semitones: 0, label: 'C' },
  { semitones: 1, label: 'Db' },
  { semitones: 2, label: 'D' },
  { semitones: 3, label: 'Eb' },
  { semitones: 4, label: 'E' },
  { semitones: 5, label: 'F' },
  { semitones: 6, label: 'F#' },
];

const MOODS: readonly { id: BgmMood; label: string; bpm: string; defaultKeyLabel: string }[] = [
  { id: 'title', label: 'ホーム', bpm: '120 BPM', defaultKeyLabel: 'A' },
  { id: 'match', label: '通常', bpm: '160 BPM', defaultKeyLabel: 'B' },
  { id: 'urgent', label: '緊急', bpm: '166 BPM', defaultKeyLabel: 'B' },
  { id: 'fever', label: 'フィーバー', bpm: '172 BPM', defaultKeyLabel: 'Db' },
];

interface BgmKeyPreviewPageProps {
  onExit: () => void;
}

const TITLE_VIBES: readonly { id: TitleVibe; label: string; desc: string }[] = [
  { id: 'classic', label: '標準', desc: 'A · 120' },
  { id: 'nostalgic', label: '少し切なく', desc: 'F#m · 120' },
  { id: 'bright', label: '明るく開放', desc: 'C · 125' },
  { id: 'chill', label: '落ち着き', desc: '104 BPM' },
];

const SWING_OPTIONS: readonly { value: number; label: string }[] = [
  { value: 0, label: 'ストレート' },
  { value: 0.05, label: 'ごく軽め' },
  { value: 0.14, label: '軽め' },
  { value: 0.25, label: '強め' },
];

export function BgmKeyPreviewPage({ onExit }: BgmKeyPreviewPageProps) {
  const audioRef = useRef<ArcadeAudio | null>(null);
  const [playing, setPlaying] = useState(false);
  const [mood, setMood] = useState<BgmMood>('match');
  const [semitones, setSemitones] = useState(() => getDefaultBgmTranspose('match'));
  const [followDefaultKey, setFollowDefaultKey] = useState(true);
  const [titleVibe, setTitleVibe] = useState<TitleVibe>('classic');
  const [titleSwing, setTitleSwing] = useState<number>(() => getTitleVibeDefaults('classic').swing);
  const [loops, setLoops] = useState<1 | 2>(1);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    const audio = new ArcadeAudio();
    audio.muted = false;
    audio.bgmMuted = false;
    audioRef.current = audio;
    return () => {
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.setBgmMood('off');
      setPlaying(false);
    } else {
      audio.muted = false;
      audio.bgmMuted = false;
      audio.setTitleVibe(titleVibe);
      audio.setTitleSwing(titleSwing);
      audio.setBgmTranspose(semitones);
      audio.unlock();
      audio.setBgmMood(mood);
      setPlaying(true);
    }
  };

  const selectMood = (nextMood: BgmMood) => {
    setMood(nextMood);
    const audio = audioRef.current;
    if (audio) {
      audio.setTitleVibe(titleVibe);
      audio.setTitleSwing(titleSwing);
    }
    if (followDefaultKey) {
      const nextSemi =
        nextMood === 'title'
          ? getTitleVibeDefaults(titleVibe).transpose
          : getDefaultBgmTranspose(nextMood);
      setSemitones(nextSemi);
      audio?.setBgmTranspose(nextMood === 'title' ? nextSemi : null);
    }
    if (audio && playing) {
      audio.setBgmMood(nextMood);
    }
  };

  const selectTitleVibe = (nextVibe: TitleVibe) => {
    const defaults = getTitleVibeDefaults(nextVibe);
    setTitleVibe(nextVibe);
    setTitleSwing(defaults.swing);
    setSemitones(defaults.transpose);
    setFollowDefaultKey(true);
    const audio = audioRef.current;
    if (!audio) return;
    audio.setTitleVibe(nextVibe);
    audio.setTitleSwing(defaults.swing);
    audio.setBgmTranspose(defaults.transpose);
    if (!playing) {
      audio.muted = false;
      audio.bgmMuted = false;
      audio.unlock();
      audio.setBgmMood('title');
      setPlaying(true);
    }
  };

  const selectTitleSwing = (nextSwing: number) => {
    setTitleSwing(nextSwing);
    const audio = audioRef.current;
    if (!audio) return;
    audio.setTitleSwing(nextSwing);
    if (!playing) {
      audio.muted = false;
      audio.bgmMuted = false;
      audio.setTitleVibe(titleVibe);
      audio.setBgmTranspose(semitones);
      audio.unlock();
      audio.setBgmMood('title');
      setPlaying(true);
    }
  };

  const selectKey = (nextSemi: number) => {
    setFollowDefaultKey(false);
    setSemitones(nextSemi);
    const audio = audioRef.current;
    if (!audio) return;
    audio.setBgmTranspose(nextSemi);
    if (!playing) {
      audio.muted = false;
      audio.bgmMuted = false;
      audio.unlock();
      audio.setBgmMood(mood);
      setPlaying(true);
    }
  };

  const currentKeyLabel = getKeyLabelForMood(mood, semitones);
  const barsPerLoop = mood === 'title' ? 24 : 16;

  const handleExportWav = async () => {
    if (exporting || mood === 'off') return;
    setExporting(true);
    setExportError(null);
    try {
      const titleOpts = mood === 'title' ? { vibe: titleVibe, swing: titleSwing } : undefined;
      const blob = await ArcadeAudio.renderBgmWav(mood, semitones, loops, 44100, titleOpts);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeKey = currentKeyLabel.replace('#', 'sharp');
      const suffix = mood === 'title' && titleVibe !== 'classic' ? `-${titleVibe}` : '';
      a.href = url;
      a.download = `bgm-${mood}${suffix}-${safeKey}-${loops}loop.wav`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {
      setExportError('書き出しに失敗しました。もう一度お試しください。');
    } finally {
      setExporting(false);
    }
  };

  const handleExportMidi = () => {
    if (mood === 'off') return;
    setExportError(null);
    try {
      const titleOpts = mood === 'title' ? { vibe: titleVibe, swing: titleSwing } : undefined;
      const blob = ArcadeAudio.renderBgmMidi(mood, semitones, loops, titleOpts);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeKey = currentKeyLabel.replace('#', 'sharp');
      const suffix = mood === 'title' && titleVibe !== 'classic' ? `-${titleVibe}` : '';
      a.href = url;
      a.download = `bgm-${mood}${suffix}-${safeKey}-${loops}loop.mid`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {
      setExportError('MIDIの書き出しに失敗しました。');
    }
  };

  return (
    <div className="min-h-screen bg-[#08111a] text-slate-100 px-5 py-8 flex flex-col items-center">
      <div className="w-full max-w-lg flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-300 hover:text-white transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            ゲームに戻る
          </button>
          <span className="text-xs font-semibold text-slate-400">BGM キー聴き比べ</span>
        </div>

        <div className="rounded-2xl border border-slate-700/80 bg-slate-900/80 p-6 flex flex-col gap-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-xs text-slate-400 font-semibold">現在のキー</div>
              <div className="text-3xl font-black tracking-tight text-amber-300 mt-0.5">
                {currentKeyLabel} major
                <span className="ml-2 text-sm font-bold text-slate-400">
                  ({semitones === 0 ? '原曲' : semitones > 0 ? `+${semitones}` : semitones})
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={togglePlay}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black px-5 py-3 text-sm transition cursor-pointer"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {playing ? '停止' : '再生'}
            </button>
          </div>

          <div className="flex flex-col gap-2">
            <div className="text-xs font-bold text-slate-400">パターン</div>
            <div className="grid grid-cols-3 gap-2">
              {MOODS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => selectMood(m.id)}
                  className={`rounded-xl border px-3 py-2.5 text-center transition cursor-pointer ${
                    mood === m.id
                      ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                      : 'border-slate-700 bg-slate-800/60 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <div className="text-sm font-bold">{m.label}</div>
                  <div className="text-[11px] text-slate-400">
                    {m.bpm} · {m.defaultKeyLabel}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {mood === 'title' && (
            <div className="flex flex-col gap-3 rounded-xl border border-slate-700/80 bg-slate-800/40 p-3.5">
              <div className="flex flex-col gap-1.5">
                <div className="text-xs font-bold text-slate-300">ホームBGM 雰囲気パターン</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {TITLE_VIBES.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => selectTitleVibe(v.id)}
                      className={`rounded-lg border px-2 py-2 text-center transition cursor-pointer ${
                        titleVibe === v.id
                          ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                          : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="text-xs font-bold">{v.label}</div>
                      <div className="text-[10px] text-slate-400">{v.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="text-xs font-bold text-slate-300">スウィング（ノリ）</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {SWING_OPTIONS.map((opt) => {
                    const active = Math.abs(titleSwing - opt.value) < 0.01;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => selectTitleSwing(opt.value)}
                        className={`rounded-lg border py-1.5 text-[11px] font-bold transition cursor-pointer ${
                          active
                            ? 'border-amber-400 bg-amber-400 text-slate-950'
                            : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-400">キーを選択（押すと即切替）</div>
              {!followDefaultKey && (
                <button
                  type="button"
                  onClick={() => {
                    setFollowDefaultKey(true);
                    setSemitones(getDefaultBgmTranspose(mood));
                    audioRef.current?.setBgmTranspose(null);
                  }}
                  className="text-[11px] font-bold text-amber-300 hover:text-amber-200 transition cursor-pointer"
                >
                  標準に戻す（ホーム A / 通常・緊急 B / Fever Db）
                </button>
              )}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {KEY_OPTIONS.map((k) => {
                const active = semitones === k.semitones;
                return (
                  <button
                    key={k.semitones}
                    type="button"
                    onClick={() => selectKey(k.semitones)}
                    className={`rounded-xl border py-3 text-center transition cursor-pointer ${
                      active
                        ? 'border-amber-400 bg-amber-400 text-slate-950 font-black'
                        : 'border-slate-700 bg-slate-800/70 text-slate-200 hover:border-slate-400 font-bold'
                    }`}
                  >
                    <div className="text-base leading-none">{getKeyLabelForMood(mood, k.semitones)}</div>
                    <div className={`text-[10px] mt-1 ${active ? 'text-slate-800' : 'text-slate-400'}`}>
                      {k.semitones === 0 ? '原曲' : k.semitones > 0 ? `+${k.semitones}` : k.semitones}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-slate-700/80 pt-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-400">書き出し長さ</span>
                <div className="inline-flex rounded-lg border border-slate-700 bg-slate-800/70 p-0.5">
                  {([1, 2] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setLoops(n)}
                      className={`px-3 py-1 rounded-md text-xs font-bold transition cursor-pointer ${
                        loops === n
                          ? 'bg-slate-200 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {n}周（{n * barsPerLoop}小節）
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportMidi}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800/80 hover:border-slate-400 text-slate-100 font-bold px-3.5 py-2.5 text-sm transition cursor-pointer"
                >
                  <FileMusic className="w-4 h-4" />
                  MIDI
                </button>

                <button
                  type="button"
                  onClick={handleExportWav}
                  disabled={exporting}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-400/60 bg-amber-400/15 hover:bg-amber-400/25 disabled:opacity-60 text-amber-200 font-bold px-4 py-2.5 text-sm transition cursor-pointer disabled:cursor-wait"
                >
                  {exporting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  {exporting ? '書き出し中...' : 'WAV'}
                </button>
              </div>
            </div>
            {exportError && <p className="text-xs text-rose-300">{exportError}</p>}
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            再生中にキーを押すとリアルタイムで転調します。選択中のパターン・キーそのままを、WAV（44.1kHz / 16bit）とパート別MIDI（GMドラム含む）で書き出せます。
          </p>
        </div>
      </div>
    </div>
  );
}
