// Lecture à voix haute avec les voix de l'iPhone (hors ligne, gratuit).
// Interface : speak(text, slow, voiceURI?), stopSpeaking(), englishVoices(), currentVoice(), voiceLabel(voice), onVoicesReady(fn).
import { state } from "./store.js";

const supported = "speechSynthesis" in window;
// Voix « gadget » ou robotiques d'Apple : jamais proposées
const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|junior|ralph|fred|kathy|grandpa|grandma|rocko|shelley|flo\b|eddy|reed|sandy/i;
// Voix connues pour être naturelles
const GOOD = /ava|zoe|evan|nathan|noelle|samantha|daniel|serena|kate|oliver|stephanie|moira|karen|tessa|allison|susan|tom|matilda|jamie|arthur|martha/i;
const ACCENTS = { US: "américain", GB: "britannique", AU: "australien", IE: "irlandais", ZA: "sud-africain", IN: "indien", NZ: "néo-zélandais", CA: "canadien" };

const quality = (v) => /premium/i.test(v.name + v.voiceURI) ? 2 : /enhanced|améliorée|amelioree/i.test(v.name + v.voiceURI) ? 1 : 0;
const region = (v) => (v.lang.replace("_", "-").split("-")[1] || "").toUpperCase();

/** Voix anglaises utilisables, les plus naturelles d'abord. */
export function englishVoices() {
  if (!supported) return [];
  const score = (v) => quality(v) * 100 + (GOOD.test(v.name) ? 20 : 0) + (region(v) === "US" ? 2 : region(v) === "GB" ? 1 : 0);
  return speechSynthesis.getVoices().filter((v) => /^en[-_]/i.test(v.lang) && !NOVELTY.test(v.name)).sort((a, b) => score(b) - score(a));
}
/** La voix choisie dans Réglages, sinon la meilleure disponible. */
export function currentVoice() {
  const all = englishVoices();
  return all.find((v) => v.voiceURI === state.settings.voice) || all[0] || null;
}
/** « Ava · américain · Premium » */
export function voiceLabel(v) {
  const name = v.name.replace(/\s*\((premium|enhanced|améliorée)\)/i, "").replace(/^.*\./, "");
  return { name, detail: [ACCENTS[region(v)] || region(v), ["Standard", "Améliorée", "Premium"][quality(v)]].filter(Boolean).join(" · ") };
}

export function speak(text, slow = false, voiceURI = null) {
  if (!supported) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const voice = (voiceURI && englishVoices().find((v) => v.voiceURI === voiceURI)) || currentVoice();
  u.lang = voice?.lang || "en-US";
  try { if (voice) u.voice = voice; } catch {} // voix indisponible : celle de la langue par défaut
  u.rate = slow ? 0.65 : state.settings.slow ? 0.85 : 1;
  speechSynthesis.speak(u);
}
export const stopSpeaking = () => supported && speechSynthesis.cancel();
/** iOS charge la liste des voix en arrière-plan : prévient quand elle change. */
export function onVoicesReady(fn) { if (supported) speechSynthesis.addEventListener?.("voiceschanged", fn); }
if (supported) speechSynthesis.getVoices();
