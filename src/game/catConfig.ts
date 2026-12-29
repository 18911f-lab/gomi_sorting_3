import { readStorageJson, STORAGE_KEYS, writeStorageJson } from './storage';

export type CatPattern = 'tabby' | 'calico' | 'tuxedo' | 'solid';
export type CatEarStyle = 'pointy' | 'round' | 'lop' | 'big';
export type CatTailStyle = 'stub' | 'long' | 'fluffy' | 'curly';
export type CatFaceStyle = 'classic' | 'sparkle' | 'chill' | 'smug';
export type CatAccessory = 'none' | 'mikan' | 'leaf' | 'ribbon' | 'cap';
export type CatCostumeId =
  | 'none'
  | 'worker'
  | 'ace'
  | 'professor'
  | 'firefighter'
  | 'eco'
  | 'goldking'
  | 'fugou'
  | 'cheerer'
  | 'medalist'
  | 'postman'
  | 'sennin';
export type CatChonk = 'slim' | 'normal' | 'chonky';

export interface PlayerProgress {
  totalBurnOk: number;
  totalResOk: number;
  totalDunks: number;
  totalGoldOk: number;
  maxCombo: number;
  bestScore: number;
  gamesPlayed: number;
  catWatchSec: number;
  lbPosts: number;
  lbModesPosted: string[];
  lbDailyDates: string[];
  lbBestByMode: Record<string, number>;
  lbSelfPbCount: number;
  lbTop10Count: number;
}

export interface CatCostumeOption {
  id: CatCostumeId;
  label: string;
  sub: string;
  conditionLabel: string;
  flavor: string;
  swatch: string;
  dojoOnly?: boolean;
}

export interface CatCoatPalette {
  id: string;
  label: string;
  baseHex: number;
  shadowHex: number;
  rimHex: number;
  bellyHex: number;
  stripeHex: number;
  stripeShadowHex: number;
  tailHex: number;
  innerEarHex: number;
  swatch: string;
  eyeHex?: string;
}

export interface CatCollarOption {
  id: string;
  label: string;
  hex: number | null;
  swatch: string;
}

export interface CatConfig {
  presetId: string | null;
  coatId: string;
  pattern: CatPattern;
  ear: CatEarStyle;
  tail: CatTailStyle;
  face: CatFaceStyle;
  collarId: string;
  accessory: CatAccessory;
  costume: CatCostumeId;
  chonk: CatChonk;
}

export interface CatPreset {
  id: string;
  name: string;
  sub: string;
  config: CatConfig;
}

export const CAT_COATS: CatCoatPalette[] = [
  {
    id: 'chatora',
    label: 'チャトラ',
    baseHex: 0xf2cea6,
    shadowHex: 0xc98c74,
    rimHex: 0xfff7ec,
    bellyHex: 0xfcf5e6,
    stripeHex: 0xae704d,
    stripeShadowHex: 0x804b36,
    tailHex: 0x9e6f54,
    innerEarHex: 0xf0b2ac,
    swatch: '#f2cea6',
  },
  {
    id: 'mike',
    label: 'ミケ',
    baseHex: 0xfbf4e9,
    shadowHex: 0xd9bfae,
    rimHex: 0xffffff,
    bellyHex: 0xffffff,
    stripeHex: 0xe28743,
    stripeShadowHex: 0x4b3b34,
    tailHex: 0x5c4338,
    innerEarHex: 0xf2b5b2,
    swatch: '#fbf4e9',
  },
  {
    id: 'kuro',
    label: 'クロ',
    baseHex: 0x3b3d52,
    shadowHex: 0x202133,
    rimHex: 0x9ab0ff,
    bellyHex: 0x4d5066,
    stripeHex: 0x232436,
    stripeShadowHex: 0x161724,
    tailHex: 0x2d2f42,
    innerEarHex: 0xb08498,
    swatch: '#3b3d52',
    eyeHex: '#fde047',
  },
  {
    id: 'shiro',
    label: 'シロモチ',
    baseHex: 0xfdfbf7,
    shadowHex: 0xd7dbe6,
    rimHex: 0xffffff,
    bellyHex: 0xffffff,
    stripeHex: 0xede6df,
    stripeShadowHex: 0xd0c6c0,
    tailHex: 0xf2ece5,
    innerEarHex: 0xf5b8c0,
    swatch: '#fdfbf7',
  },
  {
    id: 'hachi',
    label: 'ハチ公',
    baseHex: 0xf4dfb8,
    shadowHex: 0xc9a675,
    rimHex: 0xfff8e6,
    bellyHex: 0xfffaf0,
    stripeHex: 0xc99655,
    stripeShadowHex: 0x946836,
    tailHex: 0xf2d9ab,
    innerEarHex: 0xe8b29b,
    swatch: '#f4dfb8',
  },
  {
    id: 'saba',
    label: 'サバトラ',
    baseHex: 0xbec7d4,
    shadowHex: 0x828da1,
    rimHex: 0xf2f7ff,
    bellyHex: 0xf2f4f8,
    stripeHex: 0x5c667a,
    stripeShadowHex: 0x3e4557,
    tailHex: 0x6e788c,
    innerEarHex: 0xdcb0b8,
    swatch: '#bec7d4',
  },
  {
    id: 'sakura',
    label: 'サクラ',
    baseHex: 0xfad2d8,
    shadowHex: 0xd696a4,
    rimHex: 0xfff2f4,
    bellyHex: 0xfff7f8,
    stripeHex: 0xe08ea2,
    stripeShadowHex: 0xb8687b,
    tailHex: 0xe69fb0,
    innerEarHex: 0xffe4e8,
    swatch: '#fad2d8',
  },
  {
    id: 'matcha',
    label: 'マッチャ',
    baseHex: 0xc3d9b4,
    shadowHex: 0x88a878,
    rimHex: 0xf2fceb,
    bellyHex: 0xf7faed,
    stripeHex: 0x6d8f5c,
    stripeShadowHex: 0x4b693d,
    tailHex: 0x7da16c,
    innerEarHex: 0xe8c4b8,
    swatch: '#c3d9b4',
  },
];

export const CAT_COLLARS: CatCollarOption[] = [
  { id: 'teal', label: 'ティール', hex: 0x14ad9e, swatch: '#14ad9e' },
  { id: 'red', label: 'レッド', hex: 0xef4444, swatch: '#ef4444' },
  { id: 'amber', label: 'ゴールド', hex: 0xf59e0b, swatch: '#f59e0b' },
  { id: 'pink', label: 'サクラ', hex: 0xf472b6, swatch: '#f472b6' },
  { id: 'sky', label: 'スカイ', hex: 0x38bdf8, swatch: '#38bdf8' },
  { id: 'none', label: 'なし', hex: null, swatch: 'transparent' },
];

export const CAT_PATTERNS: Array<{ id: CatPattern; label: string }> = [
  { id: 'tabby', label: 'シマ' },
  { id: 'calico', label: 'ブチ' },
  { id: 'tuxedo', label: 'ハチワレ' },
  { id: 'solid', label: 'ムジ' },
];

export const CAT_EARS: Array<{ id: CatEarStyle; label: string }> = [
  { id: 'pointy', label: 'ツン耳' },
  { id: 'round', label: '丸耳' },
  { id: 'lop', label: '垂れ耳' },
  { id: 'big', label: 'デカ耳' },
];

export const CAT_TAILS: Array<{ id: CatTailStyle; label: string }> = [
  { id: 'stub', label: 'ちょこん' },
  { id: 'long', label: '長しっぽ' },
  { id: 'fluffy', label: 'もふっ' },
  { id: 'curly', label: 'くるん' },
];

export const CAT_FACES: Array<{ id: CatFaceStyle; label: string }> = [
  { id: 'classic', label: '・ω・' },
  { id: 'sparkle', label: '◎ω◎' },
  { id: 'chill', label: 'ーωー' },
  { id: 'smug', label: '￣ω￣' },
];

export const CAT_ACCESSORIES: Array<{ id: CatAccessory; label: string }> = [
  { id: 'none', label: 'なし' },
  { id: 'mikan', label: 'みかん' },
  { id: 'leaf', label: '葉っぱ' },
  { id: 'ribbon', label: 'リボン' },
  { id: 'cap', label: 'キャップ' },
];

export const CAT_COSTUMES: CatCostumeOption[] = [
  {
    id: 'none',
    label: 'なし',
    sub: 'いつもの姿',
    conditionLabel: '最初から',
    flavor: 'ありのままが一番、たぶん、おそらく',
    swatch: '#64748b',
  },
  {
    id: 'worker',
    label: '作業員',
    sub: '安全ヘルム＆反射帯',
    conditionLabel: '最初から',
    flavor: 'ご安全に！まずは朝のゴミ出しから',
    swatch: '#facc15',
  },
  {
    id: 'ace',
    label: 'エース選手',
    sub: 'ハチマキ＆背番号7',
    conditionLabel: '累計10回正解 / コンボ5',
    flavor: '左手はそえるだけ、右手は分別するだけ',
    swatch: '#ef4444',
  },
  {
    id: 'firefighter',
    label: '消防士',
    sub: '防火ヘルム＆黄ライン',
    conditionLabel: '可燃ごみ 累計10回正解',
    flavor: '燃えるゴミにも、燃える魂にも、備えあり',
    swatch: '#dc2626',
  },
  {
    id: 'eco',
    label: 'エコ隊員',
    sub: 'エコ帽＆緑マント',
    conditionLabel: '資源ごみ 累計10回正解',
    flavor: '洗って、乾かして、つぶして、そしてダンク',
    swatch: '#10b981',
  },
  {
    id: 'professor',
    label: '博士',
    sub: '角帽＆丸メガネ＆蝶ネクタイ',
    conditionLabel: '累計25回正解',
    flavor: '分別とは宇宙の秩序を取り戻す営みである',
    swatch: '#334155',
  },
  {
    id: 'goldking',
    label: '黄金王',
    sub: '王冠＆ロイヤルマント',
    conditionLabel: '黄金5回 / BEST2500',
    flavor: 'すべてのゴミを資源に変える、それが王の度量',
    swatch: '#fbbf24',
  },
  {
    id: 'fugou',
    label: '富豪',
    sub: 'シルクハット＆モノクル＆深紫コート',
    conditionLabel: '2分以上ネコを眺める',
    flavor: '富豪はゆとりのある時間を貴ぶ',
    swatch: '#facc15',
  },
  {
    id: 'cheerer',
    label: '応援団',
    sub: '必勝ハチマキ＆たすき＆応援旗',
    conditionLabel: 'ランキングに1回登録',
    flavor: '結果はどうあれ、エントリーした瞬間から主役だニャ！',
    swatch: '#e11d48',
  },
  {
    id: 'medalist',
    label: 'メダリスト',
    sub: '金メダル＆トリコロールリボン＆月桂冠',
    conditionLabel: 'Top 10入り / 全4部門登録',
    flavor: '首から下げた重みが、ゴミと戦った誇りの証',
    swatch: '#eab308',
  },
  {
    id: 'postman',
    label: '新聞配達',
    sub: '配達帽＆革カバン＆朝刊ロール',
    conditionLabel: 'デイリーで3日分登録',
    flavor: '雨の日も風の日も、毎朝欠かさず分別をお届け',
    swatch: '#0284c7',
  },
  {
    id: 'sennin',
    label: '仙人',
    sub: '白眉＆ひげ＆羽織＆巻物',
    conditionLabel: '道場専用',
    flavor: '道に迷えば、まず障子を破ってみよ',
    swatch: '#273558',
    dojoOnly: true,
  },
];

export const CAT_CHONKS: Array<{ id: CatChonk; label: string; sx: number; sy: number; sz: number }> = [
  { id: 'slim', label: 'スマート', sx: 0.9, sy: 0.97, sz: 1.02 },
  { id: 'normal', label: 'ふつう', sx: 1.0, sy: 1.0, sz: 1.0 },
  { id: 'chonky', label: 'ぽてぽて', sx: 1.13, sy: 0.96, sz: 1.06 },
];

export const CAT_PRESETS: CatPreset[] = [
  {
    id: 'chatora',
    name: 'チャトラ',
    sub: '元祖ツチネコ',
    config: {
      presetId: 'chatora',
      coatId: 'chatora',
      pattern: 'tabby',
      ear: 'pointy',
      tail: 'stub',
      face: 'classic',
      collarId: 'teal',
      accessory: 'none',
      costume: 'none',
      chonk: 'normal',
    },
  },
  {
    id: 'mike',
    name: 'ミケモチ',
    sub: '三毛ブチ×リボン',
    config: {
      presetId: 'mike',
      coatId: 'mike',
      pattern: 'calico',
      ear: 'pointy',
      tail: 'long',
      face: 'sparkle',
      collarId: 'red',
      accessory: 'ribbon',
      costume: 'none',
      chonk: 'chonky',
    },
  },
  {
    id: 'hachi',
    name: 'ハチ公風',
    sub: '渋谷の看板もち',
    config: {
      presetId: 'hachi',
      coatId: 'hachi',
      pattern: 'solid',
      ear: 'round',
      tail: 'curly',
      face: 'chill',
      collarId: 'teal',
      accessory: 'cap',
      costume: 'none',
      chonk: 'chonky',
    },
  },
  {
    id: 'kuro',
    name: 'クロネコ',
    sub: 'キラキラお目々',
    config: {
      presetId: 'kuro',
      coatId: 'kuro',
      pattern: 'solid',
      ear: 'big',
      tail: 'long',
      face: 'sparkle',
      collarId: 'amber',
      accessory: 'none',
      costume: 'none',
      chonk: 'slim',
    },
  },
  {
    id: 'shiro',
    name: 'ユキモチ',
    sub: 'こたつとみかん',
    config: {
      presetId: 'shiro',
      coatId: 'shiro',
      pattern: 'solid',
      ear: 'lop',
      tail: 'fluffy',
      face: 'chill',
      collarId: 'pink',
      accessory: 'mikan',
      costume: 'none',
      chonk: 'chonky',
    },
  },
  {
    id: 'saba',
    name: 'サバトラ',
    sub: 'すまし顔のエース',
    config: {
      presetId: 'saba',
      coatId: 'saba',
      pattern: 'tuxedo',
      ear: 'pointy',
      tail: 'stub',
      face: 'smug',
      collarId: 'sky',
      accessory: 'leaf',
      costume: 'none',
      chonk: 'normal',
    },
  },
];

export const DEFAULT_CAT_CONFIG: CatConfig = { ...CAT_PRESETS[0].config };

export function loadCatConfig(): CatConfig {
  const parsed = readStorageJson<CatConfig>(STORAGE_KEYS.catConfig);
  if (!parsed) return { ...DEFAULT_CAT_CONFIG };
  return {
      presetId: typeof parsed.presetId === 'string' ? parsed.presetId : null,
      coatId: CAT_COATS.some((c) => c.id === parsed.coatId) ? parsed.coatId! : DEFAULT_CAT_CONFIG.coatId,
      pattern: CAT_PATTERNS.some((p) => p.id === parsed.pattern) ? parsed.pattern! : DEFAULT_CAT_CONFIG.pattern,
      ear: CAT_EARS.some((e) => e.id === parsed.ear) ? parsed.ear! : DEFAULT_CAT_CONFIG.ear,
      tail: CAT_TAILS.some((t) => t.id === parsed.tail) ? parsed.tail! : DEFAULT_CAT_CONFIG.tail,
      face: CAT_FACES.some((f) => f.id === parsed.face) ? parsed.face! : DEFAULT_CAT_CONFIG.face,
      collarId: CAT_COLLARS.some((c) => c.id === parsed.collarId) ? parsed.collarId! : DEFAULT_CAT_CONFIG.collarId,
      accessory: CAT_ACCESSORIES.some((a) => a.id === parsed.accessory) ? parsed.accessory! : DEFAULT_CAT_CONFIG.accessory,
      costume: CAT_COSTUMES.some((c) => c.id === parsed.costume) ? parsed.costume! : DEFAULT_CAT_CONFIG.costume,
      chonk: CAT_CHONKS.some((c) => c.id === parsed.chonk) ? parsed.chonk! : DEFAULT_CAT_CONFIG.chonk,
  };
}

export const DEFAULT_PROGRESS: PlayerProgress = {
  totalBurnOk: 0,
  totalResOk: 0,
  totalDunks: 0,
  totalGoldOk: 0,
  maxCombo: 0,
  bestScore: 0,
  gamesPlayed: 0,
  catWatchSec: 0,
  lbPosts: 0,
  lbModesPosted: [],
  lbDailyDates: [],
  lbBestByMode: {},
  lbSelfPbCount: 0,
  lbTop10Count: 0,
};

export function loadPlayerProgress(): PlayerProgress {
  const p = readStorageJson<Partial<PlayerProgress>>(STORAGE_KEYS.progress);
  if (!p) {
    return {
      ...DEFAULT_PROGRESS,
      lbModesPosted: [],
      lbDailyDates: [],
      lbBestByMode: {},
    };
  }
  const bestByMode: Record<string, number> = {};
  if (p.lbBestByMode && typeof p.lbBestByMode === 'object') {
    for (const [k, v] of Object.entries(p.lbBestByMode)) {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0) bestByMode[k] = Math.round(n);
    }
  }
  return {
    totalBurnOk: Math.max(0, Number(p.totalBurnOk) || 0),
    totalResOk: Math.max(0, Number(p.totalResOk) || 0),
    totalDunks: Math.max(0, Number(p.totalDunks) || 0),
    totalGoldOk: Math.max(0, Number(p.totalGoldOk) || 0),
    maxCombo: Math.max(0, Number(p.maxCombo) || 0),
    bestScore: Math.max(0, Number(p.bestScore) || 0),
    gamesPlayed: Math.max(0, Number(p.gamesPlayed) || 0),
    catWatchSec: Math.max(0, Number(p.catWatchSec) || 0),
    lbPosts: Math.max(0, Number(p.lbPosts) || 0),
    lbModesPosted: Array.isArray(p.lbModesPosted)
      ? Array.from(new Set(p.lbModesPosted.filter((x): x is string => typeof x === 'string')))
      : [],
    lbDailyDates: Array.isArray(p.lbDailyDates)
      ? Array.from(new Set(p.lbDailyDates.filter((x): x is string => typeof x === 'string')))
      : [],
    lbBestByMode: bestByMode,
    lbSelfPbCount: Math.max(0, Number(p.lbSelfPbCount) || 0),
    lbTop10Count: Math.max(0, Number(p.lbTop10Count) || 0),
  };
}

export function savePlayerProgress(progress: PlayerProgress): void {
  writeStorageJson(STORAGE_KEYS.progress, progress);
}

export function isCostumeUnlocked(id: CatCostumeId, p: PlayerProgress): boolean {
  switch (id) {
    case 'none':
    case 'worker':
      return true;
    case 'ace':
      return p.totalDunks >= 10 || p.maxCombo >= 5;
    case 'firefighter':
      return p.totalBurnOk >= 10;
    case 'eco':
      return p.totalResOk >= 10;
    case 'professor':
      return p.totalDunks >= 25;
    case 'goldking':
      return p.totalGoldOk >= 5 || p.bestScore >= 2500;
    case 'fugou':
      return p.catWatchSec >= 120;
    case 'cheerer':
      return p.lbPosts >= 1;
    case 'medalist':
      return p.lbTop10Count >= 1 || p.lbModesPosted.length >= 4;
    case 'postman':
      return p.lbDailyDates.length >= 3;
    case 'sennin':
      return true;
  }
}

export function getCostumeProgress(
  id: CatCostumeId,
  p: PlayerProgress,
): { current: number; target: number; label: string } {
  switch (id) {
    case 'none':
    case 'worker':
      return { current: 1, target: 1, label: '開放済み' };
    case 'ace':
      return p.maxCombo >= 5
        ? { current: 5, target: 5, label: 'コンボ5達成' }
        : { current: Math.min(10, p.totalDunks), target: 10, label: `累計正解 ${Math.min(10, p.totalDunks)}/10` };
    case 'firefighter':
      return { current: Math.min(10, p.totalBurnOk), target: 10, label: `可燃 ${Math.min(10, p.totalBurnOk)}/10` };
    case 'eco':
      return { current: Math.min(10, p.totalResOk), target: 10, label: `資源 ${Math.min(10, p.totalResOk)}/10` };
    case 'professor':
      return { current: Math.min(25, p.totalDunks), target: 25, label: `累計正解 ${Math.min(25, p.totalDunks)}/25` };
    case 'goldking':
      return p.bestScore >= 2500
        ? { current: 5, target: 5, label: 'BEST 2500達成' }
        : { current: Math.min(5, p.totalGoldOk), target: 5, label: `黄金 ${Math.min(5, p.totalGoldOk)}/5` };
    case 'fugou':
      return {
        current: Math.min(120, p.catWatchSec),
        target: 120,
        label: `眺めた時間 ${Math.min(120, p.catWatchSec)}/120秒`,
      };
    case 'cheerer':
      return {
        current: Math.min(1, p.lbPosts),
        target: 1,
        label: p.lbPosts >= 1 ? 'ランキング登録達成' : 'ランキング登録 0/1',
      };
    case 'medalist':
      return p.lbTop10Count >= 1
        ? { current: 4, target: 4, label: 'Top 10入り達成' }
        : {
            current: Math.min(4, p.lbModesPosted.length),
            target: 4,
            label: `登録部門 ${Math.min(4, p.lbModesPosted.length)}/4`,
          };
    case 'postman':
      return {
        current: Math.min(3, p.lbDailyDates.length),
        target: 3,
        label: `デイリー登録 ${Math.min(3, p.lbDailyDates.length)}/3日`,
      };
    case 'sennin':
      return { current: 1, target: 1, label: '道場専用' };
  }
}

export function recordMatchProgress(match: {
  burnOk: number;
  resOk: number;
  nonburnOk?: number;
  otherOk?: number;
  goldOk: number;
  maxCombo: number;
  score: number;
}): { progress: PlayerProgress; newlyUnlocked: CatCostumeId[] } {
  const prev = loadPlayerProgress();
  const nonburnOk = match.nonburnOk ?? 0;
  const otherOk = match.otherOk ?? 0;
  const next: PlayerProgress = {
    ...prev,
    totalBurnOk: prev.totalBurnOk + match.burnOk,
    totalResOk: prev.totalResOk + match.resOk,
    totalDunks: prev.totalDunks + match.burnOk + match.resOk + nonburnOk + otherOk,
    totalGoldOk: prev.totalGoldOk + match.goldOk,
    maxCombo: Math.max(prev.maxCombo, match.maxCombo),
    bestScore: Math.max(prev.bestScore, match.score),
    gamesPlayed: prev.gamesPlayed + 1,
  };
  const newlyUnlocked = CAT_COSTUMES.filter(
    (c) => !isCostumeUnlocked(c.id, prev) && isCostumeUnlocked(c.id, next),
  ).map((c) => c.id);
  savePlayerProgress(next);
  return { progress: next, newlyUnlocked };
}

export function recordCatWatchSeconds(addSec: number): {
  progress: PlayerProgress;
  newlyUnlocked: CatCostumeId[];
} {
  const prev = loadPlayerProgress();
  const next: PlayerProgress = {
    ...prev,
    catWatchSec: prev.catWatchSec + Math.max(0, Math.floor(addSec)),
  };
  const newlyUnlocked = CAT_COSTUMES.filter(
    (c) => !isCostumeUnlocked(c.id, prev) && isCostumeUnlocked(c.id, next),
  ).map((c) => c.id);
  savePlayerProgress(next);
  return { progress: next, newlyUnlocked };
}

export function recordLeaderboardPostProgress(entry: {
  mode: string;
  dateKey: string;
  score: number;
  estimatedRank: number;
}): {
  progress: PlayerProgress;
  newlyUnlocked: CatCostumeId[];
  beatSelfPb: boolean;
} {
  const prev = loadPlayerProgress();
  const prevBest = prev.lbBestByMode[entry.mode];
  const beatSelfPb = prevBest !== undefined && entry.score > prevBest;
  const nextModes = prev.lbModesPosted.includes(entry.mode)
    ? prev.lbModesPosted
    : [...prev.lbModesPosted, entry.mode];
  const nextDailyDates =
    entry.mode === 'daily' && !prev.lbDailyDates.includes(entry.dateKey)
      ? [...prev.lbDailyDates, entry.dateKey]
      : prev.lbDailyDates;
  const nextBestByMode: Record<string, number> = {
    ...prev.lbBestByMode,
    [entry.mode]: Math.max(prevBest ?? 0, Math.round(entry.score)),
  };
  const isTop10 = entry.estimatedRank >= 1 && entry.estimatedRank <= 10;

  const next: PlayerProgress = {
    ...prev,
    lbPosts: prev.lbPosts + 1,
    lbModesPosted: nextModes,
    lbDailyDates: nextDailyDates,
    lbBestByMode: nextBestByMode,
    lbSelfPbCount: prev.lbSelfPbCount + (beatSelfPb ? 1 : 0),
    lbTop10Count: prev.lbTop10Count + (isTop10 ? 1 : 0),
  };

  const newlyUnlocked = CAT_COSTUMES.filter(
    (c) => !isCostumeUnlocked(c.id, prev) && isCostumeUnlocked(c.id, next),
  ).map((c) => c.id);
  savePlayerProgress(next);
  return { progress: next, newlyUnlocked, beatSelfPb };
}

export function getCostumeOption(id: CatCostumeId): CatCostumeOption {
  return CAT_COSTUMES.find((c) => c.id === id) ?? CAT_COSTUMES[0];
}

export function saveCatConfig(cfg: CatConfig): void {
  writeStorageJson(STORAGE_KEYS.catConfig, cfg);
}

export function getCoatPalette(coatId: string): CatCoatPalette {
  return CAT_COATS.find((c) => c.id === coatId) ?? CAT_COATS[0];
}

export function getCollarOption(collarId: string): CatCollarOption {
  return CAT_COLLARS.find((c) => c.id === collarId) ?? CAT_COLLARS[0];
}

export function getChonkScale(chonk: CatChonk) {
  return CAT_CHONKS.find((c) => c.id === chonk) ?? CAT_CHONKS[1];
}

export function getCatDisplayName(cfg: CatConfig): string {
  if (cfg.presetId) {
    const p = CAT_PRESETS.find((item) => item.id === cfg.presetId);
    if (p) return p.name;
  }
  const coat = getCoatPalette(cfg.coatId);
  return `カスタム${coat.label}`;
}

export function randomCatConfig(progress?: PlayerProgress): CatConfig {
  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
  const p = progress ?? loadPlayerProgress();
  const unlockedCostumes = CAT_COSTUMES.filter(
    (c) => !c.dojoOnly && isCostumeUnlocked(c.id, p),
  ).map((c) => c.id);
  return {
    presetId: null,
    coatId: pick(CAT_COATS).id,
    pattern: pick(CAT_PATTERNS).id,
    ear: pick(CAT_EARS).id,
    tail: pick(CAT_TAILS).id,
    face: pick(CAT_FACES).id,
    collarId: pick(CAT_COLLARS).id,
    accessory: pick(CAT_ACCESSORIES).id,
    costume: pick(unlockedCostumes),
    chonk: pick(CAT_CHONKS).id,
  };
}
