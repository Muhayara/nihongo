import { isKana, isRomaji, toHiragana } from "wanakana";
import { GOJUON, romajiOf, toKatakanaChar } from "@/data/kana";
import type { Dataset } from "@/data/load";
import { kanjiReadings, normalizeKana } from "./answer";

export interface CharHit {
  char: string;
  /** English meaning for a kanji, romaji for a kana. */
  label: string;
  kind: "kanji" | "hiragana" | "katakana";
}

/** Kana with stroke data: the basic gojūon in both scripts. */
const HIRAGANA = GOJUON.flat().filter((x): x is string => !!x);
const KATAKANA = new Set(HIRAGANA.map(toKatakanaChar));
const WRITABLE_KANA = new Set([...HIRAGANA, ...KATAKANA]);

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Finds characters to practise from whatever the learner types: the character itself,
 * an English meaning ("water"), a romaji reading ("mizu", "sui") or a kana sound ("ka").
 * Best matches first; ties go to lower JLPT levels and more common kanji.
 */
export function searchCharacters(query: string, data: Dataset, limit = 12): CharHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const scored = new Map<string, { hit: CharHit; score: number; lv: number; f: number }>();
  const add = (hit: CharHit, score: number, lv = 6, f = 0) => {
    const prev = scored.get(hit.char);
    if (!prev || score < prev.score) scored.set(hit.char, { hit, score, lv, f });
  };
  const kanaHit = (ch: string, score: number) =>
    add({ char: ch, label: romajiOf(ch), kind: KATAKANA.has(ch) ? "katakana" : "hiragana" }, score);

  // Characters typed directly. A single kana also brings its twin in the other script;
  // several kana ("やま") are read as a word first, the single kana come after.
  const single = [...q].length === 1;
  for (const ch of new Set(q)) {
    const k = data.kanjiByChar.get(ch);
    if (k) add({ char: ch, label: k.m[0], kind: "kanji" }, -1, k.lv, k.f);
    else if (WRITABLE_KANA.has(ch)) {
      const hira = KATAKANA.has(ch) ? String.fromCodePoint(ch.codePointAt(0)! - 0x60) : ch;
      kanaHit(ch, single ? -1 : 4);
      kanaHit(hira === ch ? toKatakanaChar(ch) : hira, single ? -0.9 : 4.1);
    }
  }

  const romaji = isRomaji(q);
  const kana = romaji || isKana(q) ? normalizeKana(toHiragana(q)) : "";

  // A kana sound: "ka" gives か and カ.
  if (romaji)
    for (const h of HIRAGANA)
      if (romajiOf(h) === q) {
        kanaHit(h, 0);
        kanaHit(toKatakanaChar(h), 0.1);
      }

  const wordStart = new RegExp(`(^|[^a-z])${escape(q)}`);
  for (const k of data.kanji) {
    let score = Infinity;
    // English meaning: exact, then a word starting with it, then anywhere (3+ letters).
    for (const m of k.m) {
      const meaning = m.toLowerCase();
      if (meaning === q) score = Math.min(score, 0.5);
      else if (q.length >= 2 && wordStart.test(meaning)) score = Math.min(score, 1.5);
      else if (q.length >= 3 && meaning.includes(q)) score = Math.min(score, 2.5);
    }
    // Reading, typed in romaji or kana.
    if (kana && /^[ぁ-ゟ]+$/.test(kana)) {
      const readings = kanjiReadings(k);
      if (readings.includes(kana)) score = Math.min(score, 1);
      else if (kana.length >= 2 && readings.some((r) => r.startsWith(kana))) score = Math.min(score, 3);
    }
    if (score < Infinity) add({ char: k.c, label: k.m[0], kind: "kanji" }, score, k.lv, k.f);
  }

  return [...scored.values()]
    .sort((a, b) => a.score - b.score || b.lv - a.lv || a.f - b.f)
    .slice(0, limit)
    .map((s) => s.hit);
}
