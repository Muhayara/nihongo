import { isKana, toHiragana } from "wanakana";
import type { Dataset } from "@/data/load";
import type { ItemKey, Kanji, Vocab } from "@/data/types";
import { checkMeaning, checkReading, kanjiReadings, meaningVariants, normalizeKana, vocabReadings, type Verdict } from "@/lib/answer";

export type PromptKind = "meaning" | "reading";

export interface QuizItem {
  key: ItemKey;
  type: "kanji" | "vocab";
  display: string;
  meanings: string[];
  accepted: string[];
  readings: string[];
  kanji?: Kanji;
  vocab?: Vocab;
}

export function quizItem(key: ItemKey, data: Dataset): QuizItem | null {
  if (key.startsWith("k:")) {
    const k = data.kanjiByChar.get(key.slice(2));
    if (!k) return null;
    return { key, type: "kanji", display: k.c, meanings: k.m, accepted: meaningVariants(k.m), readings: kanjiReadings(k), kanji: k };
  }
  const v = data.vocabById.get(key.slice(2));
  if (!v) return null;
  // Homographs (明日 = あした / あす) accept each other's answers: the prompt cannot tell them apart.
  const same = data.vocabByWord.get(v.w) ?? [v];
  const readings = [...new Set([...vocabReadings(v), ...same.flatMap(vocabReadings)])];
  const accepted = [...new Set([...meaningVariants([v.m]), ...meaningVariants(same.map((x) => x.m))])];
  return { key, type: "vocab", display: v.w, meanings: [v.m], accepted, readings, vocab: v };
}

/** Kana-only words skip the reading question: it would just ask you to copy the word. */
export const promptsFor = (item: QuizItem): PromptKind[] =>
  item.type === "vocab" && isKana(item.display.replace(/[ー・〜]/g, "あ")) ? ["meaning"] : ["meaning", "reading"];

export type Outcome = Verdict | "otherKind" | "empty";

export function judge(item: QuizItem, kind: PromptKind, input: string): Outcome {
  if (!input.trim()) return "empty";
  if (kind === "reading") return checkReading(input, item.readings);
  const verdict = checkMeaning(input, item.accepted);
  // Typing the reading where the meaning was asked is a slip, not a mistake.
  if (verdict === "wrong" && item.readings.includes(normalizeKana(toHiragana(input)))) return "otherKind";
  return verdict;
}

// ---------------------------------------------------------------- session

export interface Prompt {
  key: ItemKey;
  kind: PromptKind;
}

export interface SessionState {
  backlog: ItemKey[];
  active: ItemKey[];
  left: Record<string, PromptKind[]>;
  mistakes: Record<string, number>;
  /** Items with at least one answer given. */
  touched: Record<string, true>;
  current: Prompt | null;
  done: ItemKey[];
  answered: number;
  correct: number;
  wrapping: boolean;
}

/** How many items are "open" at once; others wait in the backlog. */
const POOL = 10;

function nextPrompt(s: SessionState, avoid?: ItemKey, rand = Math.random): Prompt | null {
  const options: Prompt[] = [];
  for (const key of s.active) for (const kind of s.left[key] ?? []) options.push({ key, kind });
  if (!options.length) return null;
  const fresh = options.filter((o) => o.key !== avoid);
  const pool = fresh.length ? fresh : options;
  return pool[Math.floor(rand() * pool.length)];
}

function refill(s: SessionState) {
  if (s.wrapping) return;
  while (s.active.length < POOL && s.backlog.length) s.active.push(s.backlog.shift()!);
}

export function startSession(items: QuizItem[], rand = Math.random): SessionState {
  const s: SessionState = {
    backlog: items.map((i) => i.key),
    active: [],
    left: Object.fromEntries(items.map((i) => [i.key, promptsFor(i)])),
    mistakes: {},
    touched: {},
    current: null,
    done: [],
    answered: 0,
    correct: 0,
    wrapping: false,
  };
  refill(s);
  s.current = nextPrompt(s, undefined, rand);
  return s;
}

export interface Step {
  state: SessionState;
  /** Set when an item has had all its questions answered correctly. */
  finished?: { key: ItemKey; mistakes: number };
}

export function applyAnswer(prev: SessionState, ok: boolean, rand = Math.random): Step {
  const cur = prev.current;
  if (!cur) return { state: prev };
  const s: SessionState = {
    ...prev,
    backlog: [...prev.backlog],
    active: [...prev.active],
    left: { ...prev.left },
    mistakes: { ...prev.mistakes },
    touched: { ...prev.touched, [cur.key]: true },
    done: [...prev.done],
    answered: prev.answered + 1,
    correct: prev.correct + (ok ? 1 : 0),
  };
  let finished: Step["finished"];
  if (ok) {
    s.left[cur.key] = s.left[cur.key].filter((k) => k !== cur.kind);
    if (!s.left[cur.key].length) {
      s.active = s.active.filter((k) => k !== cur.key);
      s.done.push(cur.key);
      finished = { key: cur.key, mistakes: s.mistakes[cur.key] ?? 0 };
      refill(s);
    }
  } else {
    s.mistakes[cur.key] = (s.mistakes[cur.key] ?? 0) + 1;
  }
  s.current = nextPrompt(s, cur.key, rand);
  return { state: s, finished };
}

/** Finish only what has been started. */
export function wrapUp(prev: SessionState): SessionState {
  const started = prev.active.filter((k) => prev.touched[k] || k === prev.current?.key);
  return { ...prev, wrapping: true, active: started, backlog: [] };
}

export const totalItems = (s: SessionState) => s.done.length + s.active.length + s.backlog.length;
