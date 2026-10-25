export type Level = 5 | 4 | 3 | 2;
export const LEVELS: Level[] = [5, 4, 3, 2];

export interface Kanji {
  c: string;
  lv: Level;
  /** Stroke count. */
  s: number;
  /** School grade (1–6, 8 = secondary), when known. */
  g: number | null;
  /** Newspaper frequency rank (lower = more common). */
  f: number;
  m: string[];
  on: string[];
  kun: string[];
}

export interface Vocab {
  id: string;
  w: string;
  r: string;
  m: string;
  lv: Level;
  /** Kanji (from the N5–N2 set) used in the word. */
  k: string[];
}

export interface Strokes {
  /** SVG path data per stroke, in KanjiVG's 109×109 box. */
  s: string[];
  /** Stroke-number label positions. */
  n: [number, number][];
  /** Components; r = radical. */
  p: { e: string; r?: boolean }[];
}

export type ItemKey = `k:${string}` | `v:${string}`;
