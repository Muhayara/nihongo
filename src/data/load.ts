import { useEffect, useState } from "react";
import type { ItemKey, Kanji, Level, Strokes, Vocab } from "./types";

export interface Dataset {
  kanji: Kanji[];
  vocab: Vocab[];
  kanjiByChar: Map<string, Kanji>;
  vocabById: Map<string, Vocab>;
  /** Words that contain a given kanji. */
  vocabByKanji: Map<string, Vocab[]>;
  /** Entries spelled the same way (明日: あした / あす). */
  vocabByWord: Map<string, Vocab[]>;
  /** Ordered study path: kanji first, then the words they unlock. */
  curriculum: ItemKey[];
}

let cache: Promise<Dataset> | null = null;

/**
 * The study path. Level by level: kanji by frequency, each word right after the last kanji it
 * needs (never before its own level starts), kana-only words spread through the level, and
 * words that use kanji outside N5–N2 at the end of their level.
 */
export function buildCurriculum(kanji: Kanji[], vocab: Vocab[]): ItemKey[] {
  const position = new Map<string, number>();
  const range = new Map<Level, [number, number]>();
  let pos = 0;
  for (const lv of [5, 4, 3, 2] as Level[]) {
    const start = pos;
    for (const k of kanji.filter((x) => x.lv === lv).sort((a, b) => a.f - b.f)) position.set(k.c, pos++);
    range.set(lv, [start, Math.max(pos - 1, start)]);
  }
  const items: { key: ItemKey; p: number }[] = kanji.map((k) => ({ key: `k:${k.c}` as ItemKey, p: position.get(k.c)! }));
  const han = /\p{Script=Han}/u;
  for (const lv of [5, 4, 3, 2] as Level[]) {
    const [start, end] = range.get(lv)!;
    const words = vocab.filter((v) => v.lv === lv);
    const kanaOnly = words.filter((v) => !han.test(v.w));
    // Start kana words a little into the level so a level opens with kanji.
    const from = start + Math.min(8, (end - start) / 4);
    kanaOnly.forEach((v, i) => items.push({ key: `v:${v.id}`, p: from + ((i + 0.5) / kanaOnly.length) * (end - from) + 0.25 }));
    for (const v of words) {
      if (!han.test(v.w)) continue;
      const outside = [...v.w].some((ch) => han.test(ch) && !position.has(ch));
      const last = Math.max(start, ...v.k.map((c) => position.get(c) ?? end));
      items.push({ key: `v:${v.id}`, p: (outside ? Math.max(end, last) : last) + 0.5 });
    }
  }
  return items.sort((a, b) => a.p - b.p).map((i) => i.key);
}

export function loadDataset(): Promise<Dataset> {
  cache ??= Promise.all([
    fetch("/data/kanji.json").then((r) => r.json() as Promise<Kanji[]>),
    fetch("/data/vocab.json").then((r) => r.json() as Promise<Vocab[]>),
  ]).then(([kanji, vocab]) => {
    const vocabByKanji = new Map<string, Vocab[]>();
    const vocabByWord = new Map<string, Vocab[]>();
    for (const v of vocab) {
      for (const c of v.k) (vocabByKanji.get(c) ?? vocabByKanji.set(c, []).get(c)!).push(v);
      (vocabByWord.get(v.w) ?? vocabByWord.set(v.w, []).get(v.w)!).push(v);
    }
    return {
      kanji,
      vocab,
      kanjiByChar: new Map(kanji.map((k) => [k.c, k])),
      vocabById: new Map(vocab.map((v) => [v.id, v])),
      vocabByKanji,
      vocabByWord,
      curriculum: buildCurriculum(kanji, vocab),
    };
  });
  return cache;
}

export function useDataset(): Dataset | null {
  const [data, setData] = useState<Dataset | null>(null);
  useEffect(() => {
    let alive = true;
    loadDataset().then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, []);
  return data;
}

const strokeCache = new Map<string, Promise<Strokes | null>>();

export function loadStrokes(char: string): Promise<Strokes | null> {
  if (!strokeCache.has(char)) {
    const hex = char.codePointAt(0)!.toString(16).padStart(5, "0");
    strokeCache.set(
      char,
      fetch(`/strokes/${hex}.json`)
        .then((r) => (r.ok ? (r.json() as Promise<Strokes>) : null))
        .catch(() => null),
    );
  }
  return strokeCache.get(char)!;
}

export function useStrokes(char: string | undefined): Strokes | null {
  const [state, setState] = useState<{ char?: string; data: Strokes | null }>({ data: null });
  useEffect(() => {
    if (!char) return;
    let alive = true;
    loadStrokes(char).then((data) => alive && setState({ char, data }));
    return () => {
      alive = false;
    };
  }, [char]);
  return state.char === char ? state.data : null;
}

export const keyOfKanji = (c: string): ItemKey => `k:${c}`;
export const keyOfVocab = (id: string): ItemKey => `v:${id}`;
