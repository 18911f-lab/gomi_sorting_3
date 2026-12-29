import { SHIBUYA_META } from './shibuyaData';
import { CATEGORY_META, type GameSummary, MODE_CONFIGS } from './types';

export interface ShareCardOptions {
  playerName?: string;
  catName?: string;
  equippedTitle?: string | null;
}

export function getZeroMissMessage(summary: GameSummary): {
  headline: string;
  subline: string;
} | null {
  if (summary.missCount > 0 || summary.okCount <= 0) return null;
  if (summary.isRevenge) {
    return {
      headline: '苦手完全克服 · ゼロミス制覇！',
      subline: 'リベンジ道場で迷いなし。もう怖がる品目はゼロだニャ！',
    };
  }
  if (summary.mode === 'practice') {
    if (summary.okCount >= 10) {
      return {
        headline: '道場皆伝 · 無傷の十連破！',
        subline: '一問の曇りもない障子破り。仙ネコも感涙の仕上がりです。',
      };
    }
    if (summary.okCount >= 5) {
      return {
        headline: 'ノーミス突破達成！',
        subline: '迷いを斬って全問正解。このまま本番コートでも大暴れしよう！',
      };
    }
    return {
      headline: 'ミスゼロ完走！',
      subline: '落ち着いた判断で完璧なスタート。次は連破数を伸ばそう！',
    };
  }
  if (summary.okCount >= 12) {
    return {
      headline: 'PERFECT 0 MISS · 神分別！',
      subline: `${summary.okCount}問すべて一発正解！渋谷区清掃課からスカウトが届くレベルです。`,
    };
  }
  if (summary.okCount >= 8) {
    return {
      headline: 'ノーミス完全制覇！',
      subline: `${summary.okCount}連続の完璧ダンク！観客席がスタンディングオベーション中。`,
    };
  }
  if (summary.okCount >= 5) {
    return {
      headline: 'ゼロミス完走！',
      subline: '一投たりとも外さない精密さ。次はスピードを上げてもっと高得点へ！',
    };
  }
  return {
    headline: 'ノーミス達成！',
    subline: '正確さはバッチリ！この調子でたくさんダンクを決めよう！',
  };
}

export function getResultQuip(summary: GameSummary): string {
  const topMiss = summary.misses[0]?.kind;
  if (summary.isRevenge && summary.missCount === 0 && summary.okCount > 0) {
    return '苦手を完全克服！もう怖いゴミはないニャ。';
  }
  if (summary.mode === 'practice') {
    if (summary.okCount === 0) return 'まずは障子を1枚、思いきり破ってみよう！';
    if (summary.missCount === 0 && summary.okCount >= 10) return '障子道場の伝説、ここに誕生。';
    if (summary.missCount === 0 && summary.okCount >= 5) return '全問突破！渋谷区の分別マスター候補。';
    if (summary.missCount === 0 && summary.okCount >= 1) return 'ミスゼロ稽古！この感覚を本番へ。';
    if (topMiss && summary.missCount >= 2) {
      return `「${topMiss.name}」の罠にやられました…！`;
    }
    if (summary.accuracy >= 85) return 'かなり仕上がっている。次は全問正解狙い！';
    return '障子で覚えた分別は、もう忘れない。';
  }

  if (summary.okCount === 0) {
    return '猫選手、体育館の探索だけで試合終了…！';
  }
  if (summary.missCount === 0 && summary.okCount >= 12) {
    return '12問以上オール正解！神の分別眼を持つ伝説の猫。';
  }
  if (summary.missCount === 0 && summary.okCount >= 8) {
    return '渋谷区清掃課からスカウト来るレベルの完璧分別！';
  }
  if (summary.missCount === 0 && summary.okCount >= 5) {
    return 'ノーミス完走！全市民が拍手する分別さばき。';
  }
  if (summary.missCount === 0 && summary.okCount >= 1) {
    return 'ゼロミス達成！正確無比な猫の分別ショット。';
  }
  if (summary.rank === 'S+') {
    return '伝説級ダンク連発！もう分別界のMVP。';
  }
  if (summary.rank === 'S') {
    return 'キレキレの分別フォーム！あと一歩で神の領域。';
  }
  if (topMiss && summary.accuracy < 75) {
    return `まさかの「${topMiss.name}」で散りました…`;
  }
  if (topMiss && summary.missCount >= 1 && summary.rank === 'A') {
    return `惜しい！「${topMiss.name}」さえ攻略できればSランク！`;
  }
  if (summary.goldenDunks >= 3) {
    return `黄金ゴミ${summary.goldenDunks}連発の豪運キャット！`;
  }
  if (summary.maxCombo >= 8) {
    return `${summary.maxCombo}コンボ炸裂！ゾーンに入りかけた瞬間。`;
  }
  if (summary.rank === 'A') {
    return 'かなりの分別猛者。次はSランクを狙いたい！';
  }
  if (summary.rank === 'B') {
    return 'いい調子！迷ったゴミを覚えたら一気に伸びる。';
  }
  return '分別は奥深い…まずは練習道場でリベンジだ！';
}

export function buildShareUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('view');
    return url.toString();
  } catch {
    return window.location.href;
  }
}

export function buildShareText(
  summary: GameSummary,
  options: ShareCardOptions = {},
): string {
  const modeLabel = summary.isRevenge ? 'リベンジ道場' : MODE_CONFIGS[summary.mode].label;
  const isDojo = summary.mode === 'practice';
  const titleTag = isDojo ? '分別障子道場' : '分別ダンク DX';
  const displayName = options.playerName?.trim() || options.catName?.trim();
  const isZeroMiss = summary.missCount === 0 && summary.okCount > 0;
  const headerParts = [
    `【${titleTag}】${modeLabel}`,
    isZeroMiss ? '👑0 MISS!' : '',
    summary.isNewRecord ? '✨NEW RECORD!' : '',
  ].filter(Boolean);

  const lines: string[] = [headerParts.join(' ')];
  if (displayName || options.equippedTitle) {
    const who = [
      displayName ? `選手: ${displayName}` : '',
      options.equippedTitle ? `称号「${options.equippedTitle}」` : '',
    ]
      .filter(Boolean)
      .join(' / ');
    lines.push(who);
  }

  lines.push(
    `RANK ${summary.rank} | ${summary.score.toLocaleString()}点 | 最大${summary.maxCombo}コンボ | 正答率${summary.accuracy}%`,
  );
  lines.push(`「${getResultQuip(summary)}」`);
  lines.push(isDojo ? '#分別ダンクDX #障子道場 #渋谷分別' : '#分別ダンクDX #渋谷分別');

  const url = buildShareUrl();
  if (url) lines.push(url);
  return lines.join('\n');
}

export function buildTwitterIntentUrl(text: string): string {
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > maxWidth) {
    s = s.slice(0, -1);
  }
  return `${s}…`;
}

export async function renderShareCardBlob(
  summary: GameSummary,
  options: ShareCardOptions = {},
): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  try {
    if ('fonts' in document && document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise((r) => setTimeout(r, 800)),
      ]);
    }
  } catch {
    // Ignore font wait failures
  }

  const width = 1200;
  const height = 630;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const isDojo = summary.mode === 'practice';
  const modeLabel = MODE_CONFIGS[summary.mode].label;
  const uiFont = "'M PLUS Rounded 1c', system-ui, sans-serif";
  const numFont = "'Orbitron', 'M PLUS Rounded 1c', ui-monospace, monospace";
  const waFont = "'Shippori Mincho', 'M PLUS Rounded 1c', serif";

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, width, height);
  if (isDojo) {
    bg.addColorStop(0, '#24140e');
    bg.addColorStop(0.55, '#3b1e16');
    bg.addColorStop(1, '#190d09');
  } else {
    bg.addColorStop(0, '#071320');
    bg.addColorStop(0.55, '#0e2238');
    bg.addColorStop(1, '#06101b');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative spotlight / radial glow
  const glow = ctx.createRadialGradient(width * 0.8, height * 0.3, 40, width * 0.8, height * 0.3, 520);
  if (summary.rank === 'S+' || summary.rank === 'S') {
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.35)');
    glow.addColorStop(0.5, 'rgba(244, 63, 94, 0.12)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else if (isDojo) {
    glow.addColorStop(0, 'rgba(229, 196, 108, 0.28)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  }
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Subtle diagonal court stripes
  ctx.save();
  ctx.strokeStyle = isDojo ? 'rgba(229, 196, 108, 0.06)' : 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 2;
  for (let i = -height; i < width + height; i += 54) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - 220, height);
    ctx.stroke();
  }
  ctx.restore();

  // Outer card frame
  drawRoundedRect(ctx, 32, 32, width - 64, height - 64, 28);
  ctx.fillStyle = isDojo ? 'rgba(26, 15, 11, 0.72)' : 'rgba(8, 19, 31, 0.72)';
  ctx.fill();
  ctx.lineWidth = isDojo ? 4 : 3;
  ctx.strokeStyle = isDojo ? 'rgba(229, 196, 108, 0.75)' : 'rgba(251, 191, 36, 0.55)';
  ctx.stroke();

  // Inner header line
  const accent = isDojo ? '#f3d98b' : '#fbbf24';
  const secondary = isDojo ? '#efe3c8' : '#cbd5e1';

  // Game title
  ctx.fillStyle = accent;
  ctx.font = `800 22px ${isDojo ? waFont : uiFont}`;
  ctx.fillText(
    isDojo ? '裏・四択稽古モード  |  分別障子道場' : '3D TRASH SORTING BASKETBALL',
    72,
    92,
  );

  ctx.fillStyle = '#ffffff';
  ctx.font = `900 52px ${isDojo ? waFont : uiFont}`;
  ctx.fillText(isDojo ? '分別障子道場' : '分別ダンク DX', 70, 150);

  // Mode badge
  const modeBadgeX = isDojo ? 440 : 480;
  drawRoundedRect(ctx, modeBadgeX, 110, 210, 44, 10);
  ctx.fillStyle = isDojo ? '#b83227' : 'rgba(251, 191, 36, 0.2)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = isDojo ? '#e5c46c' : '#fbbf24';
  ctx.stroke();
  ctx.fillStyle = isDojo ? '#faf2de' : '#fde047';
  ctx.font = `800 22px ${uiFont}`;
  ctx.textAlign = 'center';
  ctx.fillText(modeLabel, modeBadgeX + 105, 140);
  ctx.textAlign = 'left';

  // Player & Title line
  const whoParts = [
    options.playerName?.trim() || options.catName?.trim()
      ? `選手: ${options.playerName?.trim() || options.catName?.trim()}`
      : '',
    options.equippedTitle ? `称号: ${options.equippedTitle}` : '',
  ].filter(Boolean);
  if (whoParts.length > 0) {
    ctx.fillStyle = secondary;
    ctx.font = `700 24px ${isDojo ? waFont : uiFont}`;
    ctx.fillText(truncateText(ctx, whoParts.join('   ·   '), 700), 72, 196);
  }

  // Score
  ctx.fillStyle = accent;
  ctx.font = `900 120px ${numFont}`;
  const scoreStr = summary.score.toLocaleString();
  ctx.fillText(scoreStr, 68, 326);
  const scoreW = ctx.measureText(scoreStr).width;
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `800 36px ${uiFont}`;
  ctx.fillText('点', 82 + scoreW, 318);

  if (summary.isNewRecord) {
    drawRoundedRect(ctx, 72, 344, 210, 36, 8);
    ctx.fillStyle = '#e11d48';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 20px ${numFont}`;
    ctx.textAlign = 'center';
    ctx.fillText('NEW RECORD', 177, 369);
    ctx.textAlign = 'left';
  }

  // Rank stamp box on the right
  const rankX = 950;
  const rankY = 235;
  const rankColor =
    summary.rank === 'S+' || summary.rank === 'S'
      ? '#fde047'
      : summary.rank === 'A'
        ? '#38bdf8'
        : summary.rank === 'B'
          ? '#34d399'
          : '#cbd5e1';

  ctx.save();
  ctx.translate(rankX, rankY);
  ctx.rotate(-0.08);
  drawRoundedRect(ctx, -135, -135, 270, 270, 28);
  ctx.fillStyle = isDojo ? 'rgba(184, 50, 39, 0.28)' : 'rgba(15, 23, 42, 0.85)';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = rankColor;
  ctx.stroke();

  ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
  ctx.font = `800 24px ${numFont}`;
  ctx.textAlign = 'center';
  ctx.fillText('RANK', 0, -72);

  ctx.fillStyle = rankColor;
  ctx.font = `900 ${summary.rank === 'S+' ? 118 : 140}px ${numFont}`;
  ctx.fillText(summary.rank, 0, 58);
  ctx.restore();

  // Stats row
  const stats = [
    { label: '最大コンボ', value: `${summary.maxCombo}`, color: '#ffffff' },
    { label: '正答率', value: `${summary.accuracy}%`, color: '#34d399' },
    { label: '黄金ダンク', value: `${summary.goldenDunks}`, color: '#fde047' },
    { label: 'BEST', value: `${summary.bestScore.toLocaleString()}点`, color: accent },
  ];
  const statY = 420;
  stats.forEach((st, i) => {
    const sx = 72 + i * 265;
    drawRoundedRect(ctx, sx, statY - 12, 244, 78, 14);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = isDojo ? 'rgba(229, 196, 108, 0.25)' : 'rgba(255, 255, 255, 0.14)';
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 18px ${uiFont}`;
    ctx.fillText(st.label, sx + 18, statY + 16);

    ctx.fillStyle = st.color;
    ctx.font = `900 32px ${numFont}`;
    ctx.fillText(st.value, sx + 18, statY + 54);
  });

  // Quip banner
  const quip = getResultQuip(summary);
  drawRoundedRect(ctx, 72, 504, 1056, 56, 14);
  ctx.fillStyle = isDojo ? 'rgba(184, 50, 39, 0.28)' : 'rgba(56, 189, 248, 0.14)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = isDojo ? 'rgba(229, 196, 108, 0.45)' : 'rgba(56, 189, 248, 0.42)';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 24px ${isDojo ? waFont : uiFont}`;
  ctx.fillText(truncateText(ctx, `“${quip}”`, 1012), 96, 541);

  // Footer: top miss or perfect + branding
  ctx.font = `700 18px ${uiFont}`;
  if (summary.misses.length > 0) {
    const m = summary.misses[0].kind;
    ctx.fillStyle = '#fda4af';
    ctx.fillText(
      truncateText(
        ctx,
        `誤分別ピックアップ: ${m.name}（正: ${CATEGORY_META[m.category].label}）`,
        720,
      ),
      72,
      584,
    );
  } else if (summary.okCount > 0) {
    ctx.fillStyle = '#6ee7b7';
    ctx.fillText(`全問正解達成！（${SHIBUYA_META.municipality}分別基準）`, 72, 584);
  } else {
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`${SHIBUYA_META.municipality}基準 全${SHIBUYA_META.totalItems}品目`, 72, 584);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.font = `700 18px ${uiFont}`;
  ctx.fillText('#分別ダンクDX', width - 72, 584);
  ctx.textAlign = 'left';

  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}
