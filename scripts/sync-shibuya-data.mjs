#!/usr/bin/env node
/**
 * Check or safely sync SHIBUYA_ALL_ITEMS & SHIBUYA_META in src/game/shibuyaData.ts
 * from data/shibuya_gomi_bunbetsu.csv while preserving curated SHIBUYA_TRASH_KINDS
 * and SHIBUYA_HARD_TRASH_KINDS 3D model mappings.
 *
 * Usage:
 *   node scripts/sync-shibuya-data.mjs         # Check only (exit 1 on drift)
 *   node scripts/sync-shibuya-data.mjs --write # Safely update SHIBUYA_ALL_ITEMS + meta
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const csvPath = path.join(rootDir, 'data', 'shibuya_gomi_bunbetsu.csv');
const tsPath = path.join(rootDir, 'src', 'game', 'shibuyaData.ts');
const writeMode = process.argv.includes('--write');

function parseCsv(text) {
  const clean = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((v) => v.trim().length > 0));
}

function extractJsonBlock(source, marker) {
  const startIdx = source.indexOf(marker);
  if (startIdx < 0) throw new Error(`Could not find marker: ${marker}`);
  const eqIdx = source.indexOf('=', startIdx);
  if (eqIdx < 0) throw new Error(`Could not find '=' after marker: ${marker}`);
  const openChar = marker.trim().endsWith('[') ? '[' : '{';
  const closeChar = openChar === '[' ? ']' : '}';
  const blockStart = source.indexOf(openChar, eqIdx + 1);
  if (blockStart < 0) throw new Error(`Could not find opening ${openChar} for ${marker}`);

  let depth = 0;
  let inStr = false;
  let escaped = false;
  for (let i = blockStart; i < source.length; i++) {
    const ch = source[i];
    if (inStr) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === openChar) depth++;
    else if (ch === closeChar) {
      depth--;
      if (depth === 0) {
        return {
          start: blockStart,
          end: i + 1,
          value: JSON.parse(source.slice(blockStart, i + 1)),
        };
      }
    }
  }
  throw new Error(`Unterminated block for ${marker}`);
}

function extractOfficialRefName(item) {
  const m = /公式表記「([^」]+)」/.exec(item.notes ?? '');
  return m ? m[1] : null;
}

const csvText = fs.readFileSync(csvPath, 'utf8');
const rawRows = parseCsv(csvText);
if (rawRows.length < 2) {
  throw new Error('CSV has no data rows');
}

const header = rawRows[0].map((h) => h.trim());
const colIdx = (name) => {
  const idx = header.indexOf(name);
  if (idx < 0) throw new Error(`Missing CSV column: ${name}`);
  return idx;
};

const iMunicipality = colIdx('municipality');
const iName = colIdx('item_name');
const iCategory = colIdx('official_category');
const iNotes = colIdx('disposal_notes');
const iSourceUrl = colIdx('source_url');
const iSourceUpdated = colIdx('source_updated');
const iCheckedDate = colIdx('checked_date');
const iHint = header.indexOf('hint');

const csvItems = rawRows.slice(1).map((r) => ({
  municipality: (r[iMunicipality] ?? '').trim(),
  name: (r[iName] ?? '').trim(),
  officialCategory: (r[iCategory] ?? '').trim(),
  notes: (r[iNotes] ?? '').trim(),
  sourceUrl: (r[iSourceUrl] ?? '').trim(),
  sourceUpdated: (r[iSourceUpdated] ?? '').trim(),
  checkedDate: (r[iCheckedDate] ?? '').trim(),
  hint: iHint >= 0 ? (r[iHint] ?? '').trim() : '',
}));

const firstRow = csvItems[0];
let tsSource = fs.readFileSync(tsPath, 'utf8');

const metaBlock = extractJsonBlock(tsSource, 'export const SHIBUYA_META = {');
const allItemsBlock = extractJsonBlock(tsSource, 'export const SHIBUYA_ALL_ITEMS: ShibuyaCatalogItem[] = [');
const hasHintsBlock = tsSource.includes('export const SHIBUYA_ITEM_HINTS: Record<string, string> = {');
const hintsBlock = hasHintsBlock
  ? extractJsonBlock(tsSource, 'export const SHIBUYA_ITEM_HINTS: Record<string, string> = {')
  : null;

const existingItems = allItemsBlock.value;
const existingByOfficial = new Map();
for (const item of existingItems) {
  const refName = extractOfficialRefName(item);
  existingByOfficial.set(refName ?? item.name, item);
}

const diffs = [];
const metaDiffs = [];

for (const key of ['municipality', 'sourceUrl', 'sourceUpdated', 'checkedDate']) {
  if (metaBlock.value[key] !== firstRow[key]) {
    metaDiffs.push(`${key}: "${metaBlock.value[key]}" -> "${firstRow[key]}"`);
  }
}
if (metaBlock.value.totalItems !== csvItems.length) {
  metaDiffs.push(`totalItems: ${metaBlock.value.totalItems} -> ${csvItems.length}`);
}

const mergedItems = csvItems.map((row, idx) => {
  const id = `sb_${idx + 1}`;
  const prev = existingByOfficial.get(row.name);
  if (!prev) {
    diffs.push(`+ 追加: ${row.name} (${row.officialCategory})`);
    return {
      id,
      name: row.name,
      officialCategory: row.officialCategory,
      notes: row.notes,
    };
  }
  const hasCuratedSplit = Boolean(extractOfficialRefName(prev));
  if (!hasCuratedSplit) {
    const changes = [];
    if (prev.officialCategory !== row.officialCategory) {
      changes.push(`区分 "${prev.officialCategory}" -> "${row.officialCategory}"`);
    }
    if (prev.notes !== row.notes) {
      changes.push(`注記 "${prev.notes}" -> "${row.notes}"`);
    }
    if (changes.length > 0) {
      diffs.push(`~ 更新: ${row.name} (${changes.join(', ')})`);
    }
    return {
      id,
      name: row.name,
      officialCategory: row.officialCategory,
      notes: row.notes,
    };
  }
  // Keep curated split item wording & notes while ensuring officialCategory stays aligned
  if (prev.officialCategory !== row.officialCategory) {
    diffs.push(`~ 更新(分割品目): ${prev.name} (区分 "${prev.officialCategory}" -> "${row.officialCategory}")`);
  }
  return {
    id,
    name: prev.name,
    officialCategory: row.officialCategory,
    notes: prev.notes,
  };
});

const csvNameSet = new Set(csvItems.map((r) => r.name));
for (const item of existingItems) {
  const key = extractOfficialRefName(item) ?? item.name;
  if (!csvNameSet.has(key)) {
    diffs.push(`- 削除候補: ${item.name} (${item.officialCategory})`);
  }
}

const nextHints = {};
if (iHint >= 0) {
  for (const row of csvItems) {
    if (row.hint) nextHints[row.name] = row.hint;
  }
}
const hintDiffs = [];
if (hintsBlock && iHint >= 0) {
  const prevHints = hintsBlock.value;
  const allHintKeys = new Set([...Object.keys(prevHints), ...Object.keys(nextHints)]);
  for (const k of allHintKeys) {
    const a = (prevHints[k] ?? '').trim();
    const b = (nextHints[k] ?? '').trim();
    if (a !== b) {
      hintDiffs.push(`~ ヒント: ${k} ("${a}" -> "${b}")`);
    }
  }
}

if (metaDiffs.length === 0 && diffs.length === 0 && hintDiffs.length === 0) {
  console.log(`OK: shibuyaData.ts は CSV (${csvItems.length}件, ヒント ${Object.keys(nextHints).length}件) と一致しています。`);
  process.exit(0);
}

console.log(`差分を検出しました (meta: ${metaDiffs.length}件, items: ${diffs.length}件, hints: ${hintDiffs.length}件):`);
for (const d of metaDiffs) console.log(`  [meta] ${d}`);
for (const d of diffs.slice(0, 40)) console.log(`  ${d}`);
if (diffs.length > 40) console.log(`  ... 他 ${diffs.length - 40}件`);
for (const d of hintDiffs.slice(0, 40)) console.log(`  ${d}`);
if (hintDiffs.length > 40) console.log(`  ... ヒント他 ${hintDiffs.length - 40}件`);

if (!writeMode) {
  console.log('\n反映するには: npm run data:sync');
  process.exit(1);
}

const nextMeta = {
  ...metaBlock.value,
  municipality: firstRow.municipality,
  sourceUrl: firstRow.sourceUrl,
  sourceUpdated: firstRow.sourceUpdated,
  checkedDate: firstRow.checkedDate,
  totalItems: mergedItems.length,
};

// Replace from the end of the file backward so character indices stay valid
const formattedItems = JSON.stringify(mergedItems, null, 2);
const formattedMeta = JSON.stringify(nextMeta, null, 2);
const formattedHints = JSON.stringify(nextHints, null, 2);

if (hintsBlock && iHint >= 0) {
  const freshHintsBlock = extractJsonBlock(tsSource, 'export const SHIBUYA_ITEM_HINTS: Record<string, string> = {');
  tsSource =
    tsSource.slice(0, freshHintsBlock.start) +
    formattedHints +
    tsSource.slice(freshHintsBlock.end);
}

const freshItemsBlock = extractJsonBlock(tsSource, 'export const SHIBUYA_ALL_ITEMS: ShibuyaCatalogItem[] = [');
tsSource =
  tsSource.slice(0, freshItemsBlock.start) +
  formattedItems +
  tsSource.slice(freshItemsBlock.end);

const freshMetaBlock = extractJsonBlock(tsSource, 'export const SHIBUYA_META = {');
tsSource =
  tsSource.slice(0, freshMetaBlock.start) +
  formattedMeta +
  tsSource.slice(freshMetaBlock.end);

fs.writeFileSync(tsPath, tsSource, 'utf8');
console.log(`\n更新完了: SHIBUYA_META / SHIBUYA_ALL_ITEMS (${mergedItems.length}件) / SHIBUYA_ITEM_HINTS (${Object.keys(nextHints).length}件) を同期しました。`);
console.log('※ SHIBUYA_TRASH_KINDS / SHIBUYA_HARD_TRASH_KINDS の3Dモデル割当は保持しています。追加・変更品目は必要に応じて調整してください。');
