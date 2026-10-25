# 墨 SUMI · JLPT Kanji & Vocab

Spaced repetition for the JLPT, N5 to N2, designed like ink on washi paper. 979 kanji and about 5,000 words, scheduled with FSRS, answered by typing (romaji turns into kana as you type), with animated stroke order and handwriting practice that checks every stroke.

Everything runs in the browser and works offline. Progress stays on the device (IndexedDB) and can be exported as a backup.

## Features

- **Lessons (学習)**: small batches in a curriculum that teaches each kanji before the words that use it. Every card has animated stroke order, on/kun readings, components, example words and Japanese text-to-speech. A short quiz plants the items.
- **Reviews (復習)**: typed meaning and reading questions with typo tolerance, a gentle warning when you type the reading into the meaning box, and red-pen marks: ○, ×, and 花丸 for a perfect item. Or switch to self-graded flashcards with the real FSRS intervals on each button.
- **Growth stages**: items grow 種 seed → 芽 sprout → 葉 leaf → 花 flower → 実 fruit as FSRS stability increases.
- **The ink wall (漢字の壁)**: all 979 kanji, darker as your memory gets stronger. Search by kanji, English, kana or romaji.
- **Brush practice (書道)**: write on a 田 grid; each stroke is checked for position, shape and direction against KanjiVG, with hints and a seal when you finish.
- **Kana (仮名)**: hiragana and katakana charts with audio and stroke order, plus a speed drill.
- **Your garden (庭)**: stage distribution, 26-week activity heatmap, per-level progress, accuracy.
- Bilingual interface (Bahasa Indonesia / English), light 和紙 and dark 夜 paper, installable PWA with offline stroke download.

## Stack

Vite · React 19 · TypeScript · Tailwind CSS v4 · React Router · Zustand + idb-keyval · ts-fsrs · WanaKana · Vitest · Oxlint

## Development

```bash
npm install
npm run dev       # http://localhost:5173
npm test          # answer checking, quiz engine, curriculum order, stroke judging
npm run lint
npm run build     # type-check and production build into dist/ (also generates sw.js)
npm run preview
```

### Rebuilding the data

`public/data` and `public/strokes` are generated and committed. To regenerate them, download the sources into one folder and run:

```bash
node scripts/build-data.mjs <raw-data-dir>
```

The folder needs `kanji.json` from [davidluzgouveia/kanji-data](https://github.com/davidluzgouveia/kanji-data), `n5.csv` … `n2.csv` from [jamsinclair/open-anki-jlpt-decks](https://github.com/jamsinclair/open-anki-jlpt-decks), and `kanjivg/kanji/*.svg` from a [KanjiVG](https://github.com/KanjiVG/kanjivg/releases) release.

## Data & licences

- **KANJIDIC** © Electronic Dictionary Research and Development Group, CC BY-SA 4.0: kanji meanings, readings, stroke counts, grades.
- **KanjiVG** © Ulrich Apel, CC BY-SA 3.0: stroke paths for animation and handwriting checks.
- **JLPT lists** by Jonathan Waller (tanos.co.uk), via kanji-data (MIT) and open-anki-jlpt-decks (MIT). There has been no official JLPT list since 2010.
- Fonts: Shippori Mincho, Klee One, Zen Kaku Gothic New (SIL Open Font License).

The generated data files keep the share-alike licences of their sources.

## Deploying

Static SPA. On Vercel: import the repository, keep the Vite preset (build `npm run build`, output `dist`). `vercel.json` handles SPA rewrites, long-lived caching for hashed assets and stroke files, and `no-cache` for the service worker.

Built by [Muhayara](https://muhayara.my.id).
