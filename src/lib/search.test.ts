import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Dataset } from "@/data/load";
import type { Kanji } from "@/data/types";
import { searchCharacters } from "./search";

const kanji: Kanji[] = JSON.parse(readFileSync("public/data/kanji.json", "utf8"));
const data = { kanji, kanjiByChar: new Map(kanji.map((k) => [k.c, k])) } as unknown as Dataset;
const chars = (q: string) => searchCharacters(q, data).map((h) => h.char);

describe("character search for writing practice", () => {
  it("finds kanji by English meaning", () => {
    expect(chars("water")[0]).toBe("水");
    expect(chars("tree")).toContain("木");
  });
  it("finds kanji by a romaji or kana reading", () => {
    expect(chars("mizu")[0]).toBe("水");
    expect(chars("sui")).toContain("水");
    expect(chars("やま")[0]).toBe("山");
  });
  it("gives both hiragana and katakana for a kana sound", () => {
    expect(chars("ka").slice(0, 2)).toEqual(["か", "カ"]);
    expect(chars("shi").slice(0, 2)).toEqual(["し", "シ"]);
    expect(chars("ア").slice(0, 2)).toEqual(["ア", "あ"]);
  });
  it("accepts the character itself", () => {
    expect(chars("日")[0]).toBe("日");
    expect(chars("")).toEqual([]);
  });
});
