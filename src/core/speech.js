// Lecture à voix haute avec les voix de l'iPhone (hors ligne, gratuit).
// Interface : speak(text, slow), stopSpeaking().
import { state } from "./store.js";

const supported = "speechSynthesis" in window;

function bestVoice() {
  const lang = state.settings.accent, all = speechSynthesis.getVoices();
  const same = all.filter((v) => v.lang.replace("_", "-") === lang);
  return same.find((v) => /enhanced|premium|améliorée/i.test(v.name)) || same.find((v) => /samantha|daniel|karen|serena|ava|alex/i.test(v.name))
    || same[0] || all.find((v) => v.lang.startsWith("en")) || null;
}

export function speak(text, slow = false) {
  if (!supported) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text), voice = bestVoice();
  u.lang = state.settings.accent; if (voice) u.voice = voice;
  u.rate = slow ? 0.6 : state.settings.slow ? 0.8 : 0.95;
  speechSynthesis.speak(u);
}
export const stopSpeaking = () => supported && speechSynthesis.cancel();
if (supported) speechSynthesis.getVoices(); // iOS charge la liste en arrière-plan
