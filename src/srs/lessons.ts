import type { Dataset } from "@/data/load";
import type { ItemKey, Level } from "@/data/types";
import type { CardRec } from "./scheduler";

export const levelOf = (key: ItemKey, data: Dataset): Level | undefined =>
  key.startsWith("k:") ? data.kanjiByChar.get(key.slice(2))?.lv : data.vocabById.get(key.slice(2))?.lv;

export function nextLessons(data: Dataset, cards: Record<string, CardRec>, levels: Level[], limit: number): ItemKey[] {
  const out: ItemKey[] = [];
  for (const key of data.curriculum) {
    if (out.length >= limit) break;
    if (cards[key]) continue;
    const lv = levelOf(key, data);
    if (lv && levels.includes(lv)) out.push(key);
  }
  return out;
}
