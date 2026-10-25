import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { toHiragana } from "wanakana";
import { StrokeOrder } from "@/components/ink";
import { Button, Kbd, PageTitle, Segmented } from "@/components/ui";
import { DAKUON, GOJUON, romajiOf, toKatakanaChar, YOON } from "@/data/kana";
import { useT } from "@/lib/i18n";
import { speak } from "@/lib/speech";
import { cn } from "@/lib/ui";

type Script = "hira" | "kata";
type Set_ = "basic" | "dakuon" | "all";

const conv = (kana: string, script: Script) => (script === "kata" ? toKatakanaChar(kana) : kana);

function pool(set: Set_): string[] {
  const basic = GOJUON.flat().filter((x): x is string => !!x);
  if (set === "basic") return basic;
  if (set === "dakuon") return [...basic, ...DAKUON.flat()];
  return [...basic, ...DAKUON.flat(), ...YOON.flat()];
}

export default function Kana() {
  const { t } = useT();
  const [script, setScript] = useState<Script>("hira");
  const [selected, setSelected] = useState("あ");
  const shown = conv(selected, script);

  const pick = (kana: string) => {
    setSelected(kana);
    speak(kana);
  };

  return (
    <div>
      <PageTitle
        jp="仮名"
        title={t.kana.title}
        intro={t.kana.intro}
        aside={
          <Segmented
            label={t.kana.title}
            value={script}
            onChange={setScript}
            options={[
              {
                value: "hira",
                label: (
                  <>
                    Hiragana{" "}
                    <span lang="ja" className="ml-1 font-kyokasho opacity-70">
                      あ
                    </span>
                  </>
                ),
              },
              {
                value: "kata",
                label: (
                  <>
                    Katakana{" "}
                    <span lang="ja" className="ml-1 font-kyokasho opacity-70">
                      ア
                    </span>
                  </>
                ),
              },
            ]}
          />
        }
      />

      <div className="grid gap-10 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-10">
          <section>
            <h2 className="label mb-3">{t.kana.gojuon}</h2>
            <div lang="ja" className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {GOJUON.flat().map((kana, i) =>
                kana ? (
                  <button
                    key={kana}
                    type="button"
                    onClick={() => pick(kana)}
                    className={cn(
                      "flex aspect-[5/4] flex-col items-center justify-center rounded-[2px] border transition-colors",
                      selected === kana ? "border-ink bg-ink text-paper" : "border-ink/10 text-ink hover:border-ink/40",
                    )}
                  >
                    <span className="font-kyokasho text-2xl leading-none sm:text-3xl">{conv(kana, script)}</span>
                    <span className={cn("mt-1 font-sans text-[10px]", selected === kana ? "text-paper/70" : "text-ink-faint")}>{romajiOf(kana)}</span>
                  </button>
                ) : (
                  <span key={`e${i}`} aria-hidden />
                ),
              )}
            </div>
          </section>

          <section>
            <h2 className="label mb-3">{t.kana.dakuon}</h2>
            <div lang="ja" className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {DAKUON.flat().map((kana) => (
                <button key={kana} type="button" onClick={() => speak(kana)} className="flex flex-col items-center rounded-[2px] border border-ink/10 py-2 text-ink hover:border-ink/40">
                  <span className="font-kyokasho text-xl">{conv(kana, script)}</span>
                  <span className="font-sans text-[10px] text-ink-faint">{romajiOf(kana)}</span>
                </button>
              ))}
            </div>
          </section>

          <section>
            <h2 className="label mb-3">{t.kana.yoon}</h2>
            <div lang="ja" className="grid grid-cols-3 gap-1.5 sm:grid-cols-6 sm:gap-2">
              {YOON.flat().map((kana) => (
                <button key={kana} type="button" onClick={() => speak(kana)} className="flex flex-col items-center rounded-[2px] border border-ink/10 py-2 text-ink hover:border-ink/40">
                  <span className="font-kyokasho text-xl">{conv(kana, script)}</span>
                  <span className="font-sans text-[10px] text-ink-faint">{romajiOf(kana)}</span>
                </button>
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-8 lg:sticky lg:top-24 lg:self-start">
          <div className="sheet flex flex-col items-center p-5">
            <StrokeOrder key={shown} char={shown} size={200} speed={0.5} />
            <div className="mt-3 flex items-baseline gap-3">
              <span lang="ja" className="font-kyokasho text-3xl text-ink">
                {shown}
              </span>
              <span className="text-sm text-ink-soft">{romajiOf(selected)}</span>
            </div>
            <div className="mt-4 flex gap-2">
              <Button tone="ghost" onClick={() => speak(selected)}>
                ♪ {t.item.listen}
              </Button>
              <Link to={`/write/${shown}`} className="inline-flex items-center rounded-sm bg-ink px-4 py-2 text-sm text-paper hover:bg-ink-soft">
                筆 {t.item.practise}
              </Link>
            </div>
          </div>
          <Drill script={script} />
        </aside>
      </div>
    </div>
  );
}

function Drill({ script }: { script: Script }) {
  const { t } = useT();
  const [set, setSet] = useState<Set_>("basic");
  const [current, setCurrent] = useState(() => pool("basic")[0]);
  const [score, setScore] = useState({ right: 0, total: 0, streak: 0, best: 0 });
  const [flash, setFlash] = useState<{ ok: boolean; answer: string } | null>(null);
  const [running, setRunning] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const next = (s = set) => {
    const list = pool(s).filter((k) => k !== current);
    setCurrent(list[Math.floor(Math.random() * list.length)]);
  };

  useEffect(() => {
    if (running) input.current?.focus();
  }, [running, current]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = (input.current?.value ?? "").trim().toLowerCase();
    if (!value) return;
    const ok = value === romajiOf(current) || toHiragana(value) === current || (current === "を" && value === "o");
    setScore((s) => {
      const streak = ok ? s.streak + 1 : 0;
      return { right: s.right + (ok ? 1 : 0), total: s.total + 1, streak, best: Math.max(s.best, streak) };
    });
    setFlash({ ok, answer: romajiOf(current) });
    if (input.current) input.current.value = "";
    next();
  };

  return (
    <div className="sheet p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="label">{t.kana.drill}</h2>
        <span className="text-xs text-ink-faint tabular-nums">
          {score.right}/{score.total} · {t.kana.streak} {score.streak} · {t.home.best} {score.best}
        </span>
      </div>
      <div className="mt-3">
        <Segmented
          label={t.kana.drill}
          value={set}
          onChange={(v) => {
            setSet(v);
            next(v);
          }}
          options={[
            { value: "basic", label: t.kana.basic },
            { value: "dakuon", label: "+ Dakuon" },
            { value: "all", label: "+ Yōon" },
          ]}
        />
      </div>
      {running ? (
        <form onSubmit={submit} className="mt-5 text-center">
          <div key={current + score.total} lang="ja" className="bleed font-kyokasho text-7xl text-ink">
            {conv(current, script)}
          </div>
          <input
            ref={input}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="romaji"
            aria-label="romaji"
            className="answer mt-4 font-sans"
          />
          <p className={cn("mt-3 min-h-5 text-sm", flash?.ok ? "text-matcha" : "text-shu")} aria-live="polite">
            {flash && (flash.ok ? "○" : `× ${flash.answer}`)}
          </p>
          <p className="mt-2 text-[11px] text-ink-faint">
            <Kbd>↵</Kbd> {t.review.check}
          </p>
        </form>
      ) : (
        <Button className="mt-5 w-full" onClick={() => setRunning(true)}>
          {t.kana.start}
        </Button>
      )}
    </div>
  );
}
