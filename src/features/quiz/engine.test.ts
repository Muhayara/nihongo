import { describe, expect, it } from "vitest";
import type { Kanji, Vocab } from "@/data/types";
import { romajiOf } from "@/data/kana";
import { judgeStroke } from "@/components/WritingPad";
import { applyAnswer, judge, promptsFor, startSession, wrapUp, type QuizItem } from "./engine";
import { kanjiReadings, meaningVariants, vocabReadings } from "@/lib/answer";

const water: Kanji = { c: "水", lv: 5, s: 4, g: 1, f: 223, m: ["water"], on: ["すい"], kun: ["みず", "みず-"] };
const eat: Kanji = { c: "食", lv: 5, s: 9, g: 2, f: 328, m: ["eat", "food"], on: ["しょく", "じき"], kun: ["く.う", "た.べる"] };
const tv: Vocab = { id: "5tv", w: "テレビ", r: "てれび", m: "television, TV", lv: 5, k: [] };
const mizu: Vocab = { id: "5mz", w: "水", r: "みず", m: "water", lv: 5, k: ["水"] };

const k = (x: Kanji): QuizItem => ({ key: `k:${x.c}`, type: "kanji", display: x.c, meanings: x.m, accepted: meaningVariants(x.m), readings: kanjiReadings(x), kanji: x });
const v = (x: Vocab): QuizItem => ({ key: `v:${x.id}`, type: "vocab", display: x.w, meanings: [x.m], accepted: meaningVariants([x.m]), readings: vocabReadings(x), vocab: x });

/** Deterministic "random" so sessions are reproducible. */
const seq = () => {
  let i = 0;
  return () => ((i++ * 0.37) % 1);
};

describe("judging answers", () => {
  it("accepts any reading of a kanji, with or without okurigana", () => {
    expect(judge(k(eat), "reading", "shoku")).toBe("exact");
    expect(judge(k(eat), "reading", "たべる")).toBe("exact");
    expect(judge(k(eat), "reading", "ta")).toBe("exact");
    expect(judge(k(eat), "reading", "のむ")).toBe("wrong");
  });

  it("treats a reading typed into the meaning box as a slip, not a miss", () => {
    expect(judge(k(water), "meaning", "mizu")).toBe("otherKind");
    expect(judge(k(water), "meaning", "watre")).toBe("close");
    expect(judge(k(water), "meaning", "")).toBe("empty");
  });

  it("skips the reading question for kana-only words", () => {
    expect(promptsFor(v(tv))).toEqual(["meaning"]);
    expect(promptsFor(v(mizu))).toEqual(["meaning", "reading"]);
    expect(judge(v(tv), "meaning", "tv")).toBe("exact");
  });
});

describe("quiz session", () => {
  it("finishes an item only after every prompt is right, counting mistakes", () => {
    const rand = seq();
    let s = startSession([k(water), v(tv)], rand);
    const finished: [string, number][] = [];
    let guard = 0;
    let missedOnce = false;
    while (s.current && guard++ < 20) {
      // Get the very first water prompt wrong once.
      const ok = !(s.current.key === "k:水" && !missedOnce);
      if (!ok) missedOnce = true;
      const step = applyAnswer(s, ok, rand);
      if (step.finished) finished.push([step.finished.key, step.finished.mistakes]);
      s = step.state;
    }
    expect(s.current).toBeNull();
    expect(Object.fromEntries(finished)).toEqual({ "k:水": 1, "v:5tv": 0 });
    expect(s.answered).toBe(4);
    expect(s.correct).toBe(3);
  });

  it("keeps at most ten items open and wrap-up drops untouched ones", () => {
    const items = Array.from({ length: 25 }, (_, i) => v({ ...tv, id: `x${i}`, w: `テスト${i}` }));
    let s = startSession(items, seq());
    expect(s.active).toHaveLength(10);
    expect(s.backlog).toHaveLength(15);
    s = applyAnswer(s, false).state;
    s = wrapUp(s);
    expect(s.backlog).toHaveLength(0);
    expect(s.active.length).toBeLessThanOrEqual(2);
    expect(s.active.length).toBeGreaterThanOrEqual(1);
  });
});

describe("kana", () => {
  it("romanises with Hepburn, including combined sounds", () => {
    expect(romajiOf("し")).toBe("shi");
    expect(romajiOf("ツ")).toBe("tsu");
    expect(romajiOf("しゃ")).toBe("sha");
    expect(romajiOf("きょ")).toBe("kyo");
    expect(romajiOf("ジュ")).toBe("ju");
  });
});

describe("stroke judging", () => {
  const line = (x0: number, y0: number, x1: number, y1: number, n = 32): [number, number][] =>
    Array.from({ length: n }, (_, i) => [x0 + ((x1 - x0) * i) / (n - 1), y0 + ((y1 - y0) * i) / (n - 1)]);
  const expected = { points: line(20, 54, 90, 54), length: 70 };

  it("accepts a stroke drawn roughly along the path", () => {
    expect(judgeStroke(line(22, 57, 88, 52, 12), expected)).toBe("ok");
  });
  it("spots a stroke drawn backwards", () => {
    expect(judgeStroke(line(90, 54, 20, 54, 12), expected)).toBe("direction");
  });
  it("rejects a stroke in the wrong place", () => {
    expect(judgeStroke(line(54, 10, 54, 100, 12), expected)).toBe("miss");
  });
});

describe("streak", () => {
  it("only counts when the last study day was today or yesterday", async () => {
    const { liveStreak, dayKey } = await import("@/srs/days");
    const now = new Date(2026, 9, 25, 12);
    const day = (offset: number) => dayKey(new Date(now.getTime() - offset * 86_400_000));
    expect(liveStreak({ current: 5, last: day(0) }, now)).toBe(5);
    expect(liveStreak({ current: 5, last: day(1) }, now)).toBe(5);
    expect(liveStreak({ current: 5, last: day(3) }, now)).toBe(0);
    expect(liveStreak({ current: 0, last: null }, now)).toBe(0);
  });
});
