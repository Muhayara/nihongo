/** Japanese text-to-speech through the browser's own voices (no audio files shipped). */
let voice: SpeechSynthesisVoice | null | undefined;

function pickVoice() {
  if (typeof speechSynthesis === "undefined") return null;
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("ja"));
  // Prefer natural/online voices when the platform offers them.
  return voices.find((v) => /natural|online|google|kyoko|o-ren|nanami/i.test(v.name)) ?? voices[0] ?? null;
}

if (typeof speechSynthesis !== "undefined") {
  speechSynthesis.addEventListener?.("voiceschanged", () => {
    voice = pickVoice();
  });
}

export const canSpeak = () => typeof speechSynthesis !== "undefined";

export function speak(text: string, rate = 0.9) {
  if (!canSpeak() || !text) return;
  voice ??= pickVoice();
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ja-JP";
  u.rate = rate;
  if (voice) u.voice = voice;
  speechSynthesis.speak(u);
}
