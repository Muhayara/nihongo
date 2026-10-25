import { useEffect, useRef, useState, type ReactNode } from "react";
import { Credit } from "@/components/Shell";
import { Button, PageTitle, Segmented, Toggle } from "@/components/ui";
import { useData } from "@/data/context";
import { GOJUON, toKatakanaChar } from "@/data/kana";
import { LEVELS, type Level } from "@/data/types";
import { cachedStrokes, downloadStrokes, useInstall } from "@/lib/pwa";
import { useT } from "@/lib/i18n";
import { canSpeak, speak } from "@/lib/speech";
import { cn, useUi, type Theme } from "@/lib/ui";
import { useSrs } from "@/srs/store";

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-ink/10 py-5">
      <div className="min-w-0">
        <div className="text-sm text-ink">{label}</div>
        {hint && <div className="mt-1 max-w-md text-xs text-ink-faint">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

function Stepper({ value, min, max, step = 1, onChange, label }: { value: number; min: number; max: number; step?: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="inline-flex items-center rounded-sm border border-ink/15" role="group" aria-label={label}>
      <button type="button" className="px-3 py-1.5 text-ink-soft hover:text-ink disabled:opacity-30" onClick={() => onChange(Math.max(min, value - step))} disabled={value <= min} aria-label="−">
        −
      </button>
      <span className="min-w-10 text-center text-sm tabular-nums text-ink">{value}</span>
      <button type="button" className="px-3 py-1.5 text-ink-soft hover:text-ink disabled:opacity-30" onClick={() => onChange(Math.min(max, value + step))} disabled={value >= max} aria-label="+">
        +
      </button>
    </div>
  );
}

function Offline() {
  const { t } = useT();
  const data = useData();
  const { installed, canInstall, install } = useInstall();
  const kana = GOJUON.flat().filter((x): x is string => !!x);
  const chars = [...data.kanji.map((k) => k.c), ...kana, ...kana.map(toKatakanaChar)];
  const [saved, setSaved] = useState<number | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const supported = typeof caches !== "undefined" && "serviceWorker" in navigator;

  useEffect(() => {
    void cachedStrokes().then(setSaved);
  }, []);

  const download = async () => {
    setProgress(0);
    await downloadStrokes(chars, setProgress);
    setProgress(null);
    setSaved(await cachedStrokes());
  };

  const complete = saved !== null && saved >= chars.length;
  return (
    <section className="mt-12">
      <h2 className="label">{t.settings.offline}</h2>
      <Row label={t.settings.installApp} hint={installed ? t.settings.installed : canInstall ? t.settings.installHint : t.settings.installManual}>
        {installed ? (
          <span className="font-mincho text-lg text-matcha">済</span>
        ) : (
          <Button tone="ghost" onClick={install} disabled={!canInstall}>
            ⤓ {t.settings.install}
          </Button>
        )}
      </Row>
      <Row label={t.settings.strokesOffline} hint={`${chars.length} ${t.settings.files} · ~3.4 MB. ${t.settings.strokesHint}`}>
        {progress !== null ? (
          <div className="w-44">
            <div className="h-1.5 rounded-full bg-ink/10">
              <div className="h-full rounded-full bg-shu transition-[width]" style={{ width: `${(progress / chars.length) * 100}%` }} />
            </div>
            <div className="mt-1 text-right text-[11px] tabular-nums text-ink-faint">
              {progress}/{chars.length}
            </div>
          </div>
        ) : complete ? (
          <span className="flex items-center gap-2 text-xs text-matcha">
            <span className="font-mincho text-lg">済</span> {t.settings.saved}
          </span>
        ) : (
          <Button tone="ghost" onClick={download} disabled={!supported}>
            ↓ {t.settings.download}
            {saved ? ` · ${saved}/${chars.length}` : ""}
          </Button>
        )}
      </Row>
    </section>
  );
}

export default function Settings() {
  const { t, lang } = useT();
  const settings = useSrs((s) => s.settings);
  const update = useSrs((s) => s.updateSettings);
  const importData = useSrs((s) => s.importData);
  const reset = useSrs((s) => s.reset);
  const { theme, setTheme, setLang } = useUi();
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const toggleLevel = (lv: Level) => {
    const has = settings.levels.includes(lv);
    if (has && settings.levels.length === 1) return;
    update({ levels: has ? settings.levels.filter((l) => l !== lv) : [...settings.levels, lv].sort((a, b) => b - a) });
  };

  const exportData = () => {
    const { cards, days, streak, writing, settings: s } = useSrs.getState();
    const blob = new Blob([JSON.stringify({ app: "sumi", version: 1, exported: new Date().toISOString(), cards, days, streak, writing, settings: s }, null, 1)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sumi-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onImport = async (f: File | undefined) => {
    if (!f) return;
    try {
      const json = JSON.parse(await f.text());
      if (json.app !== "sumi" || typeof json.cards !== "object") throw new Error("format");
      importData(json);
      if (json.settings) update(json.settings);
      setMessage(t.settings.imported);
    } catch {
      setMessage(t.settings.importFailed);
    }
    if (file.current) file.current.value = "";
  };

  return (
    <div className="max-w-3xl">
      <PageTitle jp="設定" title={t.settings.title} />

      <section>
        <h2 className="label">{t.settings.study}</h2>
        <Row label={t.settings.dailyNew} hint={t.settings.dailyNewHint}>
          <Stepper value={settings.dailyNew} min={0} max={60} step={5} onChange={(v) => update({ dailyNew: v })} label={t.settings.dailyNew} />
        </Row>
        <Row label={t.settings.batch}>
          <Stepper value={settings.batch} min={3} max={10} onChange={(v) => update({ batch: v })} label={t.settings.batch} />
        </Row>
        <Row label={t.settings.levels} hint={t.settings.levelsHint}>
          <div className="flex gap-1.5">
            {LEVELS.map((lv) => (
              <button
                key={lv}
                type="button"
                aria-pressed={settings.levels.includes(lv)}
                onClick={() => toggleLevel(lv)}
                className={cn(
                  "rounded-sm border px-3 py-1.5 font-mincho text-sm font-bold transition-colors",
                  settings.levels.includes(lv) ? "border-shu bg-shu text-paper" : "border-ink/15 text-ink-faint hover:border-ink/40",
                )}
              >
                N{lv}
              </button>
            ))}
          </div>
        </Row>
        <Row label={t.settings.reviewMode} hint={settings.reviewMode === "typed" ? t.settings.typedHint : t.settings.flashHint}>
          <Segmented
            label={t.settings.reviewMode}
            value={settings.reviewMode}
            onChange={(v) => update({ reviewMode: v })}
            options={[
              { value: "typed", label: t.settings.typed },
              { value: "flash", label: t.settings.flash },
            ]}
          />
        </Row>
        <Row label={t.settings.autoAudio} hint={canSpeak() ? t.settings.audioHint : t.settings.noAudio}>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => speak("こんにちは")} className="text-xs text-ink-faint hover:text-shu">
              ♪ {t.settings.test}
            </button>
            <Toggle checked={settings.autoAudio} onChange={(v) => update({ autoAudio: v })} label={t.settings.autoAudio} />
          </div>
        </Row>
      </section>

      <section className="mt-12">
        <h2 className="label">{t.settings.look}</h2>
        <Row label={t.settings.theme}>
          <Segmented
            label={t.settings.theme}
            value={theme}
            onChange={(v: Theme) => setTheme(v)}
            options={[
              { value: "washi", label: t.settings.washi },
              { value: "yoru", label: t.settings.yoru },
              { value: "auto", label: t.settings.auto },
            ]}
          />
        </Row>
        <Row label={t.settings.language}>
          <Segmented
            label={t.settings.language}
            value={lang}
            onChange={setLang}
            options={[
              { value: "id", label: "Bahasa Indonesia" },
              { value: "en", label: "English" },
            ]}
          />
        </Row>
      </section>

      <Offline />

      <section className="mt-12">
        <h2 className="label">{t.settings.data}</h2>
        <p className="mt-3 text-xs leading-relaxed text-ink-faint">{t.settings.privacy}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button tone="ghost" onClick={exportData}>
            ↓ {t.settings.export}
          </Button>
          <Button tone="ghost" onClick={() => file.current?.click()}>
            ↑ {t.settings.import}
          </Button>
          <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onImport(e.target.files?.[0])} />
          {confirming ? (
            <span className="flex flex-wrap items-center gap-3">
              <span className="text-xs text-shu">{t.settings.resetConfirm}</span>
              <Button
                tone="shu"
                onClick={() => {
                  reset();
                  setConfirming(false);
                  setMessage(t.settings.erased);
                }}
              >
                {t.settings.reset}
              </Button>
              <Button tone="quiet" onClick={() => setConfirming(false)}>
                {t.settings.cancel}
              </Button>
            </span>
          ) : (
            <Button tone="quiet" className="text-shu!" onClick={() => setConfirming(true)}>
              {t.settings.reset}
            </Button>
          )}
        </div>
        {message && (
          <p className="mt-4 text-sm text-ink-soft" role="status">
            {message}
          </p>
        )}
      </section>

      <section className="mt-12">
        <h2 className="label">{t.settings.credits}</h2>
        <div className="mt-4 flex text-xs text-ink-faint">
          <Credit />
        </div>
        <ul className="mt-4 space-y-3 text-xs leading-relaxed text-ink-soft">
          <li>
            <a className="text-ink underline-offset-4 hover:underline" href="https://www.edrdg.org/wiki/index.php/KANJIDIC_Project" target="_blank" rel="noreferrer">
              KANJIDIC
            </a>{" "}
            · Electronic Dictionary Research and Development Group · CC BY-SA 4.0. {t.settings.creditKanjidic}
          </li>
          <li>
            <a className="text-ink underline-offset-4 hover:underline" href="https://kanjivg.tagaini.net" target="_blank" rel="noreferrer">
              KanjiVG
            </a>{" "}
            · Ulrich Apel · CC BY-SA 3.0. {t.settings.creditKanjivg}
          </li>
          <li>
            <a className="text-ink underline-offset-4 hover:underline" href="https://www.tanos.co.uk/jlpt/" target="_blank" rel="noreferrer">
              JLPT lists
            </a>{" "}
            · Jonathan Waller (tanos.co.uk), CC BY · via davidluzgouveia/kanji-data (MIT) & jamsinclair/open-anki-jlpt-decks (MIT).
          </li>
          <li>
            <a className="text-ink underline-offset-4 hover:underline" href="https://github.com/open-spaced-repetition/ts-fsrs" target="_blank" rel="noreferrer">
              ts-fsrs
            </a>{" "}
            · FSRS scheduler (MIT) ·{" "}
            <a className="text-ink underline-offset-4 hover:underline" href="https://github.com/WaniKani/WanaKana" target="_blank" rel="noreferrer">
              WanaKana
            </a>{" "}
            (MIT).
          </li>
          <li>{t.settings.creditFonts}</li>
          <li className="text-ink-faint">{t.settings.levelsNote}</li>
        </ul>
      </section>
    </div>
  );
}
