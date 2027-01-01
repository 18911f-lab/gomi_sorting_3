import { TrashCategory, TrashKind } from './types';

export interface TrashSizeInfo {
  /** Randomized real-world max edge length in centimeters */
  sizeCm: number;
  /** Maximum scale mark to display on the ruler (e.g., 50 or 100) */
  rulerMaxCm: number;
  /** Visual multiplier applied proportionally to the 3D mesh */
  visualScale: number;
  /** True if Shibuya rules switch this item to 粗大ごみ at >= 30cm (or > 30cm) */
  has30cmRule: boolean;
  /** True when the rule uses strictly "> 30cm" instead of ">= 30cm" */
  strictOver30: boolean;
  /** True if the rolled size triggers the bulky-waste rule */
  isBulkyBySize: boolean;
  /** True if the item is inherently bulky / oversized regardless of roll */
  isNaturallyBulky: boolean;
  /** Effective sorting category after applying the rolled size */
  effectiveCategory: TrashCategory;
  /** Effective official category label */
  officialCategory: string;
  /** Effective short description */
  shortDesc: string;
  /** Effective educational tip reflecting the rolled measurement */
  tip: string;
}

const RULE_30_REGEX = /30\s*(cm|センチ)/i;
const STRICT_OVER_REGEX = /30\s*(cm|センチ)\s*超/i;

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function has30cmBulkyRule(kind: TrashKind): boolean {
  return RULE_30_REGEX.test(kind.shortDesc) || RULE_30_REGEX.test(kind.tip);
}

export function isStrictOver30(kind: TrashKind): boolean {
  return STRICT_OVER_REGEX.test(kind.shortDesc) || STRICT_OVER_REGEX.test(kind.tip);
}

function estimateBaseSizeRange(kind: TrashKind): [number, number] {
  const n = kind.name;
  const official = kind.officialCategory;

  // Naturally bulky / uncollected large items
  if (
    official === '粗大ごみ' ||
    official === '区では収集しません' ||
    official === '区で収集できないもの'
  ) {
    return [42, 84];
  }

  // Known small everyday items
  if (
    /電池|ボタン|歯ブラシ|カミソリ|リップ|ペン|はし|スプーン|フォーク|コップ|写真|カード|鍵|ライター|電球|携帯|スマホ|アダプター|イヤホン|コード|DVD|CD|ビデオ|キャップ|ふた|トレイ|ティッシュ|ラップ|アルミ|袋|びん|瓶|缶|カン|ペットボトル|新聞|雑誌|本|ダンボール|段ボール/.test(
      n,
    )
  ) {
    if (/ダンボール|段ボール|新聞|雑誌/.test(n)) return [26, 46];
    if (/ペットボトル|びん|瓶|缶|カン/.test(n)) return [12, 26];
    return [7, 22];
  }

  if (kind.category === 'nonburn') return [12, 27];
  if (kind.category === 'res') return [14, 28];
  if (kind.category === 'other') return [22, 48];
  return [10, 27];
}

export function rollTrashSize(
  kind: TrashKind,
  opts: { allowBulkyOverride: boolean; forceBulky?: boolean; forceNonBulky?: boolean },
): TrashSizeInfo {
  const hasRule = has30cmBulkyRule(kind);
  const strictOver = hasRule && isStrictOver30(kind);
  const naturallyBulky =
    kind.officialCategory === '粗大ごみ' ||
    kind.officialCategory === '区では収集しません' ||
    kind.officialCategory === '区で収集できないもの';

  let sizeCm: number;
  let refCm = 24;

  if (hasRule) {
    refCm = 26;
    const rollBulky =
      opts.allowBulkyOverride &&
      (opts.forceBulky ? true : opts.forceNonBulky ? false : Math.random() < 0.48);
    if (rollBulky) {
      // Bulky roll (>=30cm or >30cm): include tricky close-call rolls like 30–34cm as well as clearly huge 38–48cm
      const minBulky = strictOver ? 31 : 30;
      sizeCm = Math.round(randRange(minBulky, 48));
    } else {
      // Under/at 30cm roll: keep non-bulky (max 30cm for "30cm超", max 29cm for "30cm角以上")
      sizeCm = Math.round(randRange(14, strictOver ? 30 : 29));
    }
  } else {
    const [minCm, maxCm] = estimateBaseSizeRange(kind);
    sizeCm = Math.round(randRange(minCm, maxCm));
    refCm = (minCm + maxCm) * 0.5;
  }

  const isBulkyBySize =
    hasRule &&
    opts.allowBulkyOverride &&
    (strictOver ? sizeCm > 30 : sizeCm >= 30);

  // Proportional visual scale mapped cleanly around the item's baseline reference size
  const ratio = sizeCm / Math.max(8, refCm);
  let visualScale: number;
  if (hasRule) {
    // Noticeable size difference between <30cm and >=30cm items so intuition matches the ruler!
    visualScale = Math.max(0.76, Math.min(1.52, 0.72 + (sizeCm / 30) * 0.36));
  } else if (naturallyBulky) {
    visualScale = Math.max(0.95, Math.min(1.42, 0.92 + ratio * 0.25));
  } else {
    visualScale = Math.max(0.78, Math.min(1.3, 0.56 + ratio * 0.44));
  }

  const rulerMaxCm = sizeCm > 50 ? Math.min(100, Math.ceil((sizeCm + 12) / 10) * 10) : 50;

  if (isBulkyBySize) {
    const ruleText = strictOver ? '30cm超' : '30cm角以上';
    return {
      sizeCm,
      rulerMaxCm,
      visualScale,
      has30cmRule: true,
      strictOver30: strictOver,
      isBulkyBySize: true,
      isNaturallyBulky: naturallyBulky,
      effectiveCategory: 'other',
      officialCategory: `粗大ごみ(${sizeCm}cm)`,
      shortDesc: `実測${sizeCm}cm · ${ruleText}は粗大`,
      tip: `実測${sizeCm}cm（${ruleText}）のため粗大ごみ！${strictOver ? '30cm以下' : '30cm未満'}なら「${kind.officialCategory}」です。`,
    };
  }

  if (hasRule) {
    const ruleText = strictOver ? '30cm超' : '30cm角以上';
    return {
      sizeCm,
      rulerMaxCm,
      visualScale,
      has30cmRule: true,
      strictOver30: strictOver,
      isBulkyBySize: false,
      isNaturallyBulky: naturallyBulky,
      effectiveCategory: kind.category,
      officialCategory: kind.officialCategory,
      shortDesc: `実測${sizeCm}cm · ${ruleText}は粗大`,
      tip: `実測${sizeCm}cm（${strictOver ? '30cm以下' : '30cm未満'}）なので「${kind.officialCategory}」！${ruleText}になると粗大ごみです。`,
    };
  }

  return {
    sizeCm,
    rulerMaxCm,
    visualScale,
    has30cmRule: false,
    strictOver30: false,
    isBulkyBySize: false,
    isNaturallyBulky: naturallyBulky,
    effectiveCategory: kind.category,
    officialCategory: kind.officialCategory,
    shortDesc: kind.shortDesc,
    tip: kind.tip,
  };
}
