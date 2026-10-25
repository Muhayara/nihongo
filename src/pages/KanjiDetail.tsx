import { useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { KanjiStudy } from "@/components/items";
import { MemoryCard } from "@/components/MemoryCard";
import { LinkButton } from "@/components/ui";
import { useData } from "@/data/context";
import { useT } from "@/lib/i18n";
import NotFound from "./NotFound";

export default function KanjiDetail() {
  const { char = "" } = useParams();
  const data = useData();
  const { t } = useT();
  const navigate = useNavigate();
  const k = data.kanjiByChar.get(char);
  const siblings = k ? data.kanji.filter((x) => x.lv === k.lv) : [];
  const index = k ? siblings.indexOf(k) : -1;
  const prev = siblings[index - 1];
  const next = siblings[index + 1];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowLeft" && prev) navigate(`/kanji/${prev.c}`);
      if (e.key === "ArrowRight" && next) navigate(`/kanji/${next.c}`);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prev, next, navigate]);

  useEffect(() => {
    if (k) document.title = `${k.c} · ${k.m[0]} · 墨 SUMI`;
    return () => {
      document.title = "墨 SUMI · JLPT Kanji & Vocab";
    };
  }, [k]);

  if (!k) return <NotFound />;

  return (
    <div>
      <nav className="mb-6 flex items-center justify-between gap-4 text-sm text-ink-faint">
        <Link to={`/browse?level=${k.lv}`} className="hover:text-shu">
          ← {t.browse.title} · N{k.lv}
        </Link>
        <div className="flex items-center gap-1" lang="ja">
          {prev && (
            <Link to={`/kanji/${prev.c}`} className="rounded-sm px-2 py-1 font-kyokasho text-lg hover:bg-paper-2 hover:text-ink" aria-label={`Previous: ${prev.c}`}>
              ‹ {prev.c}
            </Link>
          )}
          <span className="px-1 text-xs tabular-nums">
            {index + 1}/{siblings.length}
          </span>
          {next && (
            <Link to={`/kanji/${next.c}`} className="rounded-sm px-2 py-1 font-kyokasho text-lg hover:bg-paper-2 hover:text-ink" aria-label={`Next: ${next.c}`}>
              {next.c} ›
            </Link>
          )}
        </div>
      </nav>
      <div className="grid gap-6 lg:grid-cols-[1fr_17rem]">
        <article key={k.c} className="sheet rise p-6 sm:p-10">
          <KanjiStudy k={k} data={data} />
        </article>
        <aside className="space-y-4">
          <MemoryCard itemKey={`k:${k.c}`} />
          <LinkButton to={`/write/${k.c}`} tone="ghost" className="w-full">
            筆 {t.item.practise}
          </LinkButton>
        </aside>
      </div>
    </div>
  );
}
