import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { del, get, set } from "idb-keyval";
import type { ItemKey, Level } from "@/data/types";
import { grade, learn, type CardRec, type Grade } from "./scheduler";

const idbStorage: StateStorage = {
  getItem: async (name) => (await get<string>(name)) ?? null,
  setItem: (name, value) => set(name, value),
  removeItem: (name) => del(name),
};

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export interface DayStat {
  reviews: number;
  correct: number;
  learned: number;
  written: number;
}

interface SrsState {
  hydrated: boolean;
  cards: Record<string, CardRec>;
  days: Record<string, DayStat>;
  streak: { current: number; best: number; last: string | null };
  settings: { dailyNew: number; levels: Level[]; reviewMode: "typed" | "flash"; autoAudio: boolean; batch: number };
  writing: Record<string, number>;

  learnItems: (keys: ItemKey[]) => void;
  answer: (key: ItemKey, rating: Grade, correct: boolean) => void;
  logWriting: (char: string) => void;
  updateSettings: (patch: Partial<SrsState["settings"]>) => void;
  importData: (data: Pick<SrsState, "cards" | "days" | "streak" | "writing">) => void;
  reset: () => void;
}

const blankDay = (): DayStat => ({ reviews: 0, correct: 0, learned: 0, written: 0 });

function touchStreak(s: SrsState["streak"]) {
  const today = dayKey();
  if (s.last === today) return s;
  const yesterday = dayKey(new Date(Date.now() - 86_400_000));
  const current = s.last === yesterday ? s.current + 1 : 1;
  return { current, best: Math.max(s.best, current), last: today };
}

const initial = {
  cards: {} as Record<string, CardRec>,
  days: {} as Record<string, DayStat>,
  streak: { current: 0, best: 0, last: null as string | null },
  settings: { dailyNew: 10, levels: [5, 4, 3, 2] as Level[], reviewMode: "typed" as const, autoAudio: true, batch: 5 },
  writing: {} as Record<string, number>,
};

export const useSrs = create<SrsState>()(
  persist(
    (setState) => ({
      hydrated: false,
      ...initial,
      learnItems: (keys) =>
        setState((s) => {
          const now = new Date();
          const cards = { ...s.cards };
          for (const key of keys) cards[key] ??= learn(now);
          const today = dayKey(now);
          const day = s.days[today] ?? blankDay();
          return { cards, days: { ...s.days, [today]: { ...day, learned: day.learned + keys.length } }, streak: touchStreak(s.streak) };
        }),
      answer: (key, rating, correct) =>
        setState((s) => {
          const rec = s.cards[key];
          if (!rec) return s;
          const today = dayKey();
          const day = s.days[today] ?? blankDay();
          return {
            cards: { ...s.cards, [key]: grade(rec, rating) },
            days: { ...s.days, [today]: { ...day, reviews: day.reviews + 1, correct: day.correct + (correct ? 1 : 0) } },
            streak: touchStreak(s.streak),
          };
        }),
      logWriting: (char) =>
        setState((s) => {
          const today = dayKey();
          const day = s.days[today] ?? blankDay();
          return {
            writing: { ...s.writing, [char]: (s.writing[char] ?? 0) + 1 },
            days: { ...s.days, [today]: { ...day, written: day.written + 1 } },
            streak: touchStreak(s.streak),
          };
        }),
      updateSettings: (patch) => setState((s) => ({ settings: { ...s.settings, ...patch } })),
      importData: (data) => setState({ cards: data.cards ?? {}, days: data.days ?? {}, streak: data.streak ?? initial.streak, writing: data.writing ?? {} }),
      reset: () => setState({ ...initial }),
    }),
    {
      name: "sumi:srs",
      version: 1,
      storage: createJSONStorage(() => idbStorage),
      partialize: ({ cards, days, streak, settings, writing }) => ({ cards, days, streak, settings, writing }),
      onRehydrateStorage: () => () => useSrs.setState({ hydrated: true }),
    },
  ),
);

/** Items due now (or within `aheadMs`), soonest first. */
export function dueKeys(cards: Record<string, CardRec>, now = Date.now(), aheadMs = 0): ItemKey[] {
  return Object.entries(cards)
    .filter(([, c]) => c.due <= now + aheadMs)
    .sort((a, b) => a[1].due - b[1].due)
    .map(([k]) => k as ItemKey);
}

export function learnedToday(days: Record<string, DayStat>) {
  return days[dayKey()]?.learned ?? 0;
}
