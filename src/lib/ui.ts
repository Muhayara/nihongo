import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Lang = "en" | "id";
export type Theme = "washi" | "yoru" | "auto";

interface UiState {
  lang: Lang;
  theme: Theme;
  setLang: (lang: Lang) => void;
  setTheme: (theme: Theme) => void;
}

const browserLang: Lang = typeof navigator !== "undefined" && navigator.language.toLowerCase().startsWith("id") ? "id" : "en";

export function applyTheme(theme: Theme) {
  const dark = theme === "yoru" || (theme === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "yoru" : "washi";
}

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      lang: browserLang,
      theme: "auto",
      setLang: (lang) => {
        document.documentElement.lang = lang;
        set({ lang });
      },
      setTheme: (theme) => {
        applyTheme(theme);
        set({ theme });
      },
    }),
    { name: "sumi:ui" },
  ),
);

export const cn = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(" ");
