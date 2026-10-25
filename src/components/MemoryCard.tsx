import { Plant } from "@/components/charts";
import { Button } from "@/components/ui";
import type { ItemKey } from "@/data/types";
import { useT } from "@/lib/i18n";
import { humanInterval, retrievability, STAGES, stageOf } from "@/srs/scheduler";
import { useSrs } from "@/srs/store";

/** What the scheduler knows about one item, plus a way to start learning it. */
export function MemoryCard({ itemKey }: { itemKey: ItemKey }) {
  const { t, lang } = useT();
  const rec = useSrs((s) => s.cards[itemKey]);
  const learnItems = useSrs((s) => s.learnItems);
  const stage = stageOf(rec);
  const info = STAGES.find((s) => s.id === stage);
  const fmt = new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", { day: "numeric", month: "short", year: "numeric" });

  if (!rec) {
    return (
      <div className="sheet p-5">
        <div className="label">{t.memory.title}</div>
        <p className="mt-3 text-sm text-ink-soft">{t.item.notLearned}</p>
        <Button tone="shu" className="mt-4 w-full" onClick={() => learnItems([itemKey])}>
          植 {t.memory.learnNow}
        </Button>
        <p className="mt-2 text-[11px] text-ink-faint">{t.memory.learnNote}</p>
      </div>
    );
  }

  const r = retrievability(rec);
  const now = Date.now();
  return (
    <div className="sheet p-5">
      <div className="label">{t.memory.title}</div>
      <div className="mt-3 flex items-center gap-3">
        {stage && <Plant stage={stage} size={48} />}
        <div>
          <div className="font-mincho text-2xl text-ink">{info?.jp}</div>
          <div className="text-xs text-ink-faint">{lang === "id" ? info?.id_ : info?.en}</div>
        </div>
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        <dt className="text-ink-faint">{t.memory.next}</dt>
        <dd className="text-right text-ink">{rec.due <= now ? t.memory.now : humanInterval(rec.due - now, lang)}</dd>
        <dt className="text-ink-faint">{t.memory.recall}</dt>
        <dd className="text-right text-ink">{Math.round(Number(r) * 100)}%</dd>
        <dt className="text-ink-faint">{t.memory.stability}</dt>
        <dd className="text-right text-ink">{humanInterval(rec.stability * 86_400_000, lang)}</dd>
        <dt className="text-ink-faint">{t.memory.reviews}</dt>
        <dd className="text-right text-ink">{rec.reps}</dd>
        <dt className="text-ink-faint">{t.memory.lapses}</dt>
        <dd className="text-right text-ink">{rec.lapses}</dd>
        <dt className="text-ink-faint">{t.memory.since}</dt>
        <dd className="text-right text-ink">{fmt.format(rec.added)}</dd>
      </dl>
    </div>
  );
}
