import { describe, expect, it } from "vitest";
import { checkMeaning, checkReading, kanjiReadings, meaningVariants } from "./answer";
import type { Kanji } from "@/data/types";

const kachi: Kanji = { c: "勝", lv: 3, s: 12, g: 3, f: 185, m: ["Victory", "Win"], on: ["しょう"], kun: ["か.つ", "-が.ち", "まさ.る"] };

describe("answer checking", () => {
  it("accepts on'yomi, kun'yomi stems and full okurigana", () => {
    const r = kanjiReadings(kachi);
    expect(r).toEqual(expect.arrayContaining(["しょう", "か", "かつ", "が", "がち", "まさる"]));
    expect(checkReading("katsu", r)).toBe("exact");
    expect(checkReading("ショウ", r)).toBe("exact");
    expect(checkReading("kachi", r)).toBe("wrong");
  });

  it("meanings ignore case, 'to', punctuation and small typos", () => {
    const m = meaningVariants(["to meet, to see"]);
    expect(checkMeaning("Meet", m)).toBe("exact");
    expect(checkMeaning("to see", m)).toBe("exact");
    expect(checkMeaning("victroy", meaningVariants(kachi.m))).toBe("close");
    expect(checkMeaning("lose", meaningVariants(kachi.m))).toBe("wrong");
  });
});
