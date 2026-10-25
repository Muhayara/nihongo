import { useEffect } from "react";
import { Link, useParams } from "react-router";
import { VocabStudy } from "@/components/items";
import { MemoryCard } from "@/components/MemoryCard";
import { useData } from "@/data/context";
import { useT } from "@/lib/i18n";
import NotFound from "./NotFound";

export default function WordDetail() {
  const { id = "" } = useParams();
  const data = useData();
  const { t } = useT();
  const v = data.vocabById.get(id);

  useEffect(() => {
    if (v) document.title = `${v.w} · ${v.m} · 墨 SUMI`;
    return () => {
      document.title = "墨 SUMI · JLPT Kanji & Vocab";
    };
  }, [v]);

  if (!v) return <NotFound />;
  // Other words that share a kanji with this one.
  const related = [...new Set(v.k.flatMap((c) => data.vocabByKanji.get(c) ?? []))].filter((x) => x.id !== v.id).slice(0, 12);

  return (
    <div>
      <nav className="mb-6 text-sm text-ink-faint">
        <Link to={`/browse?tab=words&level=${v.lv}`} className="hover:text-shu">
          ← {t.browse.words} · N{v.lv}
        </Link>
      </nav>
      <div className="grid gap-6 lg:grid-cols-[1fr_17rem]">
        <article key={v.id} className="sheet rise p-6 sm:p-12">
          <VocabStudy v={v} data={data} />
        </article>
        <aside className="space-y-4">
          <MemoryCard itemKey={`v:${v.id}`} />
        </aside>
      </div>
      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="label mb-4">{t.memory.related}</h2>
          <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((r) => (
              <li key={r.id} className="border-b border-ink/10">
                <Link to={`/word/${r.id}`} className="flex items-baseline gap-3 py-2.5 hover:text-shu">
                  <span lang="ja" className="font-kyokasho text-lg text-ink">
                    {r.w}
                  </span>
                  <span lang="ja" className="font-kyokasho text-xs text-ink-soft">
                    {r.r}
                  </span>
                  <span className="ml-auto truncate text-xs text-ink-faint">{r.m}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
