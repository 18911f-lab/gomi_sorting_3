import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Pause, Play } from 'lucide-react';
import { ArcadeAudio, type BgmMood } from '../game/audio';

interface KeyOption {
  semitones: number;
  label: string;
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

const MOODS: readonly { id: BgmMood; label: string; bpm: string }[] = [
  { id: 'match', label: '通常', bpm: '144 BPM' },
  { id: 'urgent', label: '緊急', bpm: '154 BPM' },
  { id: 'fever', label: 'フィーバー', bpm: '162 BPM' },
];

interface BgmKeyPreviewPageProps {
  onExit: () => void;
}

export function BgmKeyPreviewPage({ onExit }: BgmKeyPreviewPageProps) {
  const audioRef = useRef<ArcadeAudio | null>(null);
  const [playing, setPlaying] = useState(false);
  const [mood, setMood] = useState<BgmMood>('match');
  const [semitones, setSemitones] = useState(0);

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
      audio.setBgmTranspose(semitones);
      audio.unlock();
      audio.setBgmMood(mood);
      setPlaying(true);
    }
  };

  const selectMood = (nextMood: BgmMood) => {
    setMood(nextMood);
    const audio = audioRef.current;
    if (audio && playing) {
      audio.setBgmMood(nextMood);
    }
  };

  const selectKey = (nextSemi: number) => {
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

  const currentKey = KEY_OPTIONS.find((k) => k.semitones === semitones) ?? KEY_OPTIONS[5];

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
                {currentKey.label} major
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
                  <div className="text-[11px] text-slate-400">{m.bpm}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="text-xs font-bold text-slate-400">キーを選択（押すと即切替）</div>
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
                    <div className="text-base leading-none">{k.label}</div>
                    <div className={`text-[10px] mt-1 ${active ? 'text-slate-800' : 'text-slate-400'}`}>
                      {k.semitones === 0 ? '原曲' : k.semitones > 0 ? `+${k.semitones}` : k.semitones}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            再生中にキーを押すとループを止めずにリアルタイムで転調します。気に入ったキーが決まれば、そのキーを原曲として確定し、ダンク効果音の音階も合わせられます。
          </p>
        </div>
      </div>
    </div>
  );
}
