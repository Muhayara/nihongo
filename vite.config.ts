import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, type Plugin } from "vite";

/**
 * Fontsource ships every Japanese subset as woff2 *and* woff. Every browser SUMI targets
 * reads woff2, so the woff fallbacks only bloat the CSS and the deploy.
 */
function woff2Only(): Plugin {
  return {
    name: "sumi:woff2-only",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("@fontsource") || !id.endsWith(".css")) return;
      return code.replace(/,\s*url\([^)]+\.woff\)\s*format\(["']woff["']\)/g, "");
    },
  };
}

/** Emits sw.js with this build's scripts and styles to precache, so every page works offline. */
function serviceWorker(): Plugin {
  return {
    name: "sumi:service-worker",
    apply: "build",
    generateBundle(_, bundle) {
      const files = Object.keys(bundle)
        .filter((f) => /\.(js|css)$/.test(f))
        .map((f) => `/${f}`)
        .sort();
      const version = createHash("sha1").update(files.join(",")).digest("hex").slice(0, 10);
      const template = readFileSync(fileURLToPath(new URL("./sw/sw.js", import.meta.url)), "utf8");
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: template.replace("__VERSION__", version).replace("__PRECACHE__", JSON.stringify(files)),
      });
    },
  };
}

export default defineConfig({
  plugins: [woff2Only(), react(), tailwindcss(), serviceWorker()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
