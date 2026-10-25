import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildCurriculum } from "./load";
import type { Kanji, Vocab } from "./types";

const kanji: Kanji[] = JSON.parse(readFileSync("public/data/kanji.json", "utf8"));
const vocab: Vocab[] = JSON.parse(readFileSync("public/data/vocab.json", "utf8"));
const path = buildCurriculum(kanji, vocab);
const lvOf = new Map<string, number>([...kanji.map((k) => [`k:${k.c}`, k.lv] as const), ...vocab.map((v) => [`v:${v.id}`, v.lv] as const)]);

describe("curriculum", () => {
  it("contains every item exactly once", () => {
    expect(path.length).toBe(kanji.length + vocab.length);
    expect(new Set(path).size).toBe(path.length);
  });

  it("introduces a word only after all of its N5–N2 kanji", () => {
    const at = new Map(path.map((k, i) => [k, i]));
    for (const v of vocab) for (const c of v.k) expect(at.get(`v:${v.id}`)!).toBeGreaterThan(at.get(`k:${c}`)!);
  });

  it("opens with kanji and keeps levels in order", () => {
    expect(path.slice(0, 2).every((k) => k.startsWith("k:"))).toBe(true);
    // The first 300 lessons are all N5 or N4.
    expect(path.slice(0, 300).every((k) => lvOf.get(k)! >= 4)).toBe(true);
    // No N2 item before every N5 and N4 kanji has been taught.
    const firstN2 = path.findIndex((k) => lvOf.get(k) === 2);
    const lastN4Kanji = path.findLastIndex((k) => k.startsWith("k:") && lvOf.get(k)! >= 4);
    expect(firstN2).toBeGreaterThan(lastN4Kanji);
  });
});
