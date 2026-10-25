// Builds the app's data files from the raw open datasets.
//
//   node scripts/build-data.mjs <raw-data-dir>
//
// <raw-data-dir> must contain:
//   kanji.json            davidluzgouveia/kanji-data (KANJIDIC + Waller JLPT levels), MIT
//   n5.csv … n2.csv       jamsinclair/open-anki-jlpt-decks (tanos.co.uk lists), MIT
//   kanjivg/kanji/*.svg   KanjiVG main release, CC BY-SA 3.0
//
// Output: public/data/kanji.json, public/data/vocab.json, public/strokes/<hex>.json
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { toHiragana, isKana } from "wanakana";

const raw = process.argv[2];
if (!raw) throw new Error("usage: node scripts/build-data.mjs <raw-data-dir>");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dataOut = join(root, "public", "data");
const strokesOut = join(root, "public", "strokes");
mkdirSync(dataOut, { recursive: true });
if (existsSync(strokesOut)) rmSync(strokesOut, { recursive: true });
mkdirSync(strokesOut, { recursive: true });

const LEVELS = [5, 4, 3, 2];

// ---------------------------------------------------------------- kanji
const kanjiRaw = JSON.parse(readFileSync(join(raw, "kanji.json"), "utf8"));
const kanji = [];
for (const [char, k] of Object.entries(kanjiRaw)) {
  if (!LEVELS.includes(k.jlpt_new)) continue;
  kanji.push({
    c: char,
    lv: k.jlpt_new,
    s: k.strokes,
    g: k.grade ?? null,
    f: k.freq ?? 9999,
    m: (k.meanings ?? []).map((m) => m.trim()).filter(Boolean),
    on: (k.readings_on ?? []).map((r) => r.trim()),
    kun: (k.readings_kun ?? []).map((r) => r.trim()),
  });
}
kanji.sort((a, b) => b.lv - a.lv || a.f - b.f);
const kanjiSet = new Set(kanji.map((k) => k.c));

// ---------------------------------------------------------------- vocabulary
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

const hash = (s) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return (h >>> 0).toString(36);
};

/**
 * Some rows list alternative spellings ("堅; 硬; 固い"). Keep the one whose trailing kana
 * agree with the reading, so the word shown matches the reading asked for.
 */
function pickSpelling(raw, reading) {
  const variants = raw.split(/[;；]/).map((v) => v.trim()).filter(Boolean);
  if (variants.length < 2) return raw;
  const tail = (v) => v.match(/[぀-ゟ]+$/)?.[0] ?? "";
  let best = variants[0];
  for (const v of variants) if (reading.endsWith(tail(v)) && tail(v).length > tail(best).length) best = v;
  return best;
}

const seen = new Map();
const vocab = [];
let dropped = 0;
for (const lv of LEVELS) {
  const rows = parseCsv(readFileSync(join(raw, `n${lv}.csv`), "utf8"));
  const header = rows.shift();
  const col = (name) => header.indexOf(name);
  for (const row of rows) {
    const reading = (row[col("reading")] ?? "").trim().replace(/\s+/g, "");
    const word = pickSpelling((row[col("expression")] ?? "").trim(), reading);
    const meaning = (row[col("meaning")] ?? "").trim();
    if (!word || !reading || !meaning) continue;
    // Typed readings must be plain kana; skip fragments like "(かさを～) さす".
    if (/[()（）〜～\s]/.test(word + reading) || !isKana(reading.replace(/[ー・]/g, "あ"))) {
      dropped++;
      continue;
    }
    const key = `${word}|${reading}`;
    if (seen.has(key)) continue;
    seen.set(key, true);
    vocab.push({
      id: `${lv}${hash(key)}`,
      w: word,
      r: toHiragana(reading, { passRomaji: true }),
      m: meaning,
      lv,
      k: [...new Set([...word].filter((ch) => kanjiSet.has(ch)))],
    });
  }
}

// ---------------------------------------------------------------- KanjiVG strokes
function parseKanjiVg(svg) {
  const strokes = [...svg.matchAll(/<path[^>]*\sd="([^"]+)"[^>]*\/?>/g)].map((m) => m[1]);
  const numbers = [...svg.matchAll(/<text transform="matrix\(1 0 0 1 ([\d.]+) ([\d.]+)\)">(\d+)<\/text>/g)].map((m) => [
    Number(m[1]),
    Number(m[2]),
  ]);
  // Components: groups exactly one level below the kanji's root group.
  const components = [];
  let depth = 0;
  for (const tag of svg.matchAll(/<(\/?)g\b([^>]*)>/g)) {
    if (tag[1] === "/") {
      depth--;
      continue;
    }
    depth++;
    // depth 1 = StrokePaths wrapper, 2 = the kanji itself, 3 = its direct parts.
    if (depth === 3) {
      const element = tag[2].match(/kvg:element="([^"]+)"/)?.[1];
      const radical = /kvg:radical="/.test(tag[2]);
      if (element && !components.some((c) => c.e === element)) components.push({ e: element, r: radical || undefined });
    }
    if (/\/\s*$/.test(tag[2])) depth--;
  }
  return { s: strokes, n: numbers, p: components };
}

let strokeFiles = 0;
const missingStrokes = [];
for (const k of kanji) {
  const hex = k.c.codePointAt(0).toString(16).padStart(5, "0");
  const file = join(raw, "kanjivg", "kanji", `${hex}.svg`);
  if (!existsSync(file)) {
    missingStrokes.push(k.c);
    continue;
  }
  const parsed = parseKanjiVg(readFileSync(file, "utf8"));
  if (!parsed.s.length) {
    missingStrokes.push(k.c);
    continue;
  }
  writeFileSync(join(strokesOut, `${hex}.json`), JSON.stringify(parsed));
  strokeFiles++;
}

// Basic hiragana and katakana for the kana trainer.
const KANA = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん";
const kanaChars = [...KANA, ...[...KANA].map((ch) => String.fromCodePoint(ch.codePointAt(0) + 0x60))];
let kanaFiles = 0;
for (const ch of kanaChars) {
  const hex = ch.codePointAt(0).toString(16).padStart(5, "0");
  const file = join(raw, "kanjivg", "kanji", `${hex}.svg`);
  if (!existsSync(file)) {
    missingStrokes.push(ch);
    continue;
  }
  const parsed = parseKanjiVg(readFileSync(file, "utf8"));
  writeFileSync(join(strokesOut, `${hex}.json`), JSON.stringify({ ...parsed, p: [] }));
  kanaFiles++;
}

writeFileSync(join(dataOut, "kanji.json"), JSON.stringify(kanji));
writeFileSync(join(dataOut, "vocab.json"), JSON.stringify(vocab));

const byLevel = (list) => Object.fromEntries(LEVELS.map((lv) => [`N${lv}`, list.filter((x) => x.lv === lv).length]));
console.log("kanji", kanji.length, byLevel(kanji));
console.log("vocab", vocab.length, byLevel(vocab), "dropped", dropped);
console.log("stroke files", strokeFiles, "kana", kanaFiles, "missing", missingStrokes.length, missingStrokes.slice(0, 20).join(""));
