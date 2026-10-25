import { useEffect, useState } from "react";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    listeners.forEach((l) => l());
  });
}

const standalone = () => typeof window !== "undefined" && window.matchMedia("(display-mode: standalone)").matches;

/** The browser's "install app" prompt, when it offers one. */
export function useInstall() {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  return {
    installed: standalone(),
    canInstall: !!deferred,
    install: async () => {
      if (!deferred) return;
      await deferred.prompt();
      await deferred.userChoice;
      deferred = null;
      listeners.forEach((l) => l());
    },
  };
}

export const STROKE_CACHE = "sumi-strokes";
const hexOf = (ch: string) => ch.codePointAt(0)!.toString(16).padStart(5, "0");

export async function cachedStrokes(): Promise<number> {
  if (typeof caches === "undefined") return 0;
  return (await (await caches.open(STROKE_CACHE)).keys()).length;
}

/** Saves every stroke file into the cache the service worker reads from. */
export async function downloadStrokes(chars: string[], onProgress: (done: number) => void) {
  const cache = await caches.open(STROKE_CACHE);
  let done = 0;
  const queue = [...chars];
  const worker = async () => {
    while (queue.length) {
      const url = `/strokes/${hexOf(queue.shift()!)}.json`;
      if (!(await cache.match(url))) {
        try {
          await cache.add(url);
        } catch {
          // A missing file should not stop the rest.
        }
      }
      onProgress(++done);
    }
  };
  await Promise.all(Array.from({ length: 12 }, worker));
}
