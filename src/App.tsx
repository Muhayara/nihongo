import { Component, lazy, Suspense, type ReactNode } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router";
import { Shell } from "@/components/Shell";
import { InkLoading } from "@/components/ui";
import { DataContext } from "@/data/context";
import { useDataset } from "@/data/load";
import { useT } from "@/lib/i18n";
import { useSrs } from "@/srs/store";

const Home = lazy(() => import("@/pages/Home"));
const Learn = lazy(() => import("@/pages/Learn"));
const Review = lazy(() => import("@/pages/Review"));
const Browse = lazy(() => import("@/pages/Browse"));
const KanjiDetail = lazy(() => import("@/pages/KanjiDetail"));
const WordDetail = lazy(() => import("@/pages/WordDetail"));
const Write = lazy(() => import("@/pages/Write"));
const Kana = lazy(() => import("@/pages/Kana"));
const Stats = lazy(() => import("@/pages/Stats"));
const Settings = lazy(() => import("@/pages/Settings"));
const NotFound = lazy(() => import("@/pages/NotFound"));

function Crash() {
  const { t } = useT();
  return (
    <div className="flex min-h-[55svh] flex-col items-center justify-center text-center" role="alert">
      <div lang="ja" className="font-mincho text-7xl font-bold text-ink/80">
        滲
      </div>
      <p className="mt-4 text-sm text-ink-soft">{t.crash}</p>
      <button type="button" onClick={() => window.location.reload()} className="mt-6 rounded-sm bg-ink px-5 py-2.5 text-sm text-paper">
        ↻ {t.reload}
      </button>
    </div>
  );
}

/** A page chunk that fails to load (offline, or an old build) shows a gentle reload screen. */
class Boundary extends Component<{ children: ReactNode; resetKey: string }, { failed: boolean; key: string }> {
  state = { failed: false, key: this.props.resetKey };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  static getDerivedStateFromProps(props: { resetKey: string }, state: { failed: boolean; key: string }) {
    return props.resetKey !== state.key ? { failed: false, key: props.resetKey } : null;
  }
  render() {
    return this.state.failed ? <Crash /> : this.props.children;
  }
}

function Routed() {
  const { t } = useT();
  const hydrated = useSrs((s) => s.hydrated);
  const data = useDataset();
  const { pathname } = useLocation();
  if (!hydrated || !data) return <InkLoading text={t.home.loading} />;
  return (
    <DataContext.Provider value={data}>
      <Boundary resetKey={pathname}>
        <Suspense fallback={<InkLoading text={t.home.loading} />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/learn" element={<Learn />} />
            <Route path="/review" element={<Review />} />
            <Route path="/browse" element={<Browse />} />
            <Route path="/kanji/:char" element={<KanjiDetail />} />
            <Route path="/word/:id" element={<WordDetail />} />
            <Route path="/write" element={<Write />} />
            <Route path="/write/:char" element={<Write />} />
            <Route path="/kana" element={<Kana />} />
            <Route path="/stats" element={<Stats />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </Boundary>
    </DataContext.Provider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Shell>
        <Routed />
      </Shell>
    </BrowserRouter>
  );
}
