import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Card, type Grade } from "ts-fsrs";

/** Plain, JSON-safe card record (dates as epoch ms). */
export interface CardRec {
  due: number;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: State;
  last_review?: number;
  /** When the item was first learned. */
  added: number;
}

const f = fsrs(generatorParameters({ enable_fuzz: true, request_retention: 0.9, maximum_interval: 3650 }));

const toCard = (r: CardRec): Card => ({
  due: new Date(r.due),
  stability: r.stability,
  difficulty: r.difficulty,
  elapsed_days: r.elapsed_days,
  scheduled_days: r.scheduled_days,
  learning_steps: r.learning_steps,
  reps: r.reps,
  lapses: r.lapses,
  state: r.state,
  last_review: r.last_review ? new Date(r.last_review) : undefined,
});

const fromCard = (c: Card, added: number): CardRec => ({
  due: c.due.getTime(),
  stability: c.stability,
  difficulty: c.difficulty,
  elapsed_days: c.elapsed_days,
  scheduled_days: c.scheduled_days,
  learning_steps: c.learning_steps,
  reps: c.reps,
  lapses: c.lapses,
  state: c.state,
  last_review: c.last_review?.getTime(),
  added,
});

/** A freshly learned item gets its first "Good" so it comes back within minutes. */
export function learn(now = new Date()): CardRec {
  const card = createEmptyCard(now);
  return fromCard(f.next(card, now, Rating.Good).card, now.getTime());
}

export function grade(rec: CardRec, rating: Grade, now = new Date()): CardRec {
  return fromCard(f.next(toCard(rec), now, rating).card, rec.added);
}

/** Next due time for each possible answer, for the flashcard buttons. */
export function preview(rec: CardRec, now = new Date()): Record<Grade, number> {
  const log = f.repeat(toCard(rec), now);
  return {
    [Rating.Again]: log[Rating.Again].card.due.getTime(),
    [Rating.Hard]: log[Rating.Hard].card.due.getTime(),
    [Rating.Good]: log[Rating.Good].card.due.getTime(),
    [Rating.Easy]: log[Rating.Easy].card.due.getTime(),
  } as Record<Grade, number>;
}

export function retrievability(rec: CardRec, now = new Date()) {
  return f.get_retrievability(toCard(rec), now, false);
}

export { Rating, State };
export type { Grade };

// ---------------------------------------------------------------- stages

export type Stage = "seed" | "sprout" | "leaf" | "flower" | "fruit";

export const STAGES: { id: Stage; jp: string; en: string; id_: string }[] = [
  { id: "seed", jp: "種", en: "Seed", id_: "Benih" },
  { id: "sprout", jp: "芽", en: "Sprout", id_: "Tunas" },
  { id: "leaf", jp: "葉", en: "Leaf", id_: "Daun" },
  { id: "flower", jp: "花", en: "Flower", id_: "Bunga" },
  { id: "fruit", jp: "実", en: "Fruit", id_: "Buah" },
];

/** Growth stage from FSRS memory stability (days). */
export function stageOf(rec: CardRec | undefined): Stage | null {
  if (!rec) return null;
  if (rec.state === State.Learning || rec.state === State.Relearning || rec.stability < 1) return "seed";
  if (rec.stability < 7) return "sprout";
  if (rec.stability < 30) return "leaf";
  if (rec.stability < 120) return "flower";
  return "fruit";
}

export function humanInterval(ms: number, lang: "en" | "id") {
  const minutes = Math.max(1, Math.round(ms / 60000));
  if (minutes < 60) return lang === "id" ? `${minutes} mnt` : `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return lang === "id" ? `${hours} jam` : `${hours}h`;
  const days = Math.round(hours / 24);
  if (days < 30) return lang === "id" ? `${days} hr` : `${days}d`;
  const months = Math.round(days / 30);
  if (months < 12) return lang === "id" ? `${months} bln` : `${months}mo`;
  return lang === "id" ? `${(days / 365).toFixed(1)} thn` : `${(days / 365).toFixed(1)}y`;
}
