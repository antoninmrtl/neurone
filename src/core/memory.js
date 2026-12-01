// Mémoire de l'élève : les mots, ce qu'il en retient (répétition espacée) et sa régularité (série de jours).
// Tout le reste de l'app passe par ces fonctions ; personne d'autre ne touche à state.progress ni state.days.
import { state, save } from "./store.js";
import { today, addDays, daysBetween, norm, clean } from "./util.js";
import { CATS, WORDS } from "../data/en-words.js";

const INTERVALS = [1, 1, 3, 7, 14, 30, 90]; // jours avant la prochaine révision, selon le niveau (0 à 6)
export const MASTER = 5; // niveau « maîtrisé »
export const DAILY_GOAL = 12; // exercices visés par jour (≈ 5 minutes)

// Mots intégrés, dans un ordre qui alterne les catégories (pour varier les nouveaux mots)
const BUILTIN = (() => {
  const all = WORDS.map(([en, fr, ex, c]) => ({ id: "b:" + en, en, fr, ex, cat: CATS[c] }));
  const groups = CATS.map((c) => all.filter((w) => w.cat === c)), out = [];
  for (let i = 0; groups.some((g) => g[i]); i++) groups.forEach((g) => g[i] && out.push(g[i]));
  return out;
})();

// ---------- Mots ----------
export const words = () => [...BUILTIN, ...state.custom].filter((w) => !state.removed.includes(w.id));
export const word = (id) => BUILTIN.find((w) => w.id === id) || state.custom.find((w) => w.id === id);
export const hasWord = (en) => words().some((w) => norm(w.en) === norm(en));

/** Ajoute un mot perso ; false s'il est vide ou existe déjà. */
export function addWord(en, fr, ex = "", cat = "Mes mots") {
  en = clean(en, 60); fr = clean(fr, 80); ex = clean(ex, 200); cat = clean(cat, 24) || "Mes mots";
  if (!en || !fr || hasWord(en)) return false;
  state.custom.push({ id: "c:" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), en, fr, ex, cat });
  save(); return true;
}
/** Retire un mot ; renvoie une fonction pour annuler. */
export function removeWord(id) {
  const p = state.progress[id], custom = state.custom.find((x) => x.id === id);
  if (id.startsWith("b:")) state.removed.push(id); else state.custom = state.custom.filter((x) => x.id !== id);
  delete state.progress[id]; save();
  return () => {
    state.removed = state.removed.filter((x) => x !== id);
    if (custom) state.custom.push(custom); if (p) state.progress[id] = p; save();
  };
}

// ---------- Ce que l'élève retient ----------
/** État d'un mot : niveau, couleur, libellé, prochaine révision. */
export function status(id) {
  const p = state.progress[id], t = today();
  if (!p) return { seen: false, lvl: -1, due: false, cls: "", name: "Nouveau", when: "Pas encore appris", ok: 0, ko: 0 };
  const due = p.due <= t;
  return { seen: true, lvl: p.lvl, due, ok: p.ok, ko: p.ko, introToday: p.intro === t,
    cls: p.lvl >= MASTER ? "l3" : p.lvl >= 2 ? "l2" : "l1", name: p.lvl >= MASTER ? "Maîtrisé" : p.lvl >= 2 ? "En cours" : "Débuté",
    when: due ? "À revoir aujourd'hui" : `Prochaine révision dans ${daysBetween(t, p.due)} j` };
}
const entry = (id) => state.progress[id] || (state.progress[id] = { lvl: 0, due: today(), ok: 0, ko: 0, intro: today() });

/** Note une réponse : 0 raté, 1 bien, 2 facile. */
export function grade(id, r) {
  const p = entry(id), t = today();
  if (r) { p.lvl = Math.min(INTERVALS.length - 1, p.lvl + r); p.ok++; } else { p.lvl = Math.min(p.lvl, 1); p.ko++; }
  p.due = addDays(t, INTERVALS[p.lvl]); p.last = t; save();
}
export const markSeen = (id) => { entry(id); save(); };
export const markMistake = (id) => { if (state.progress[id]) { state.progress[id].ko++; save(); } };
export function markKnown(id) { const p = entry(id), t = today(); p.lvl = MASTER; p.due = addDays(t, INTERVALS[MASTER]); p.last = t; save(); }
export function relearn(id) { const p = entry(id); p.lvl = 1; p.due = today(); save(); }

/** Chiffres du jour pour l'écran d'accueil. */
export function stats() {
  let learned = 0, due = 0, master = 0, introToday = 0, unseen = 0;
  for (const w of words()) {
    const s = status(w.id);
    if (!s.seen) { unseen++; continue; }
    if (s.lvl >= 1) learned++; if (s.lvl >= MASTER) master++; if (s.due) due++; if (s.introToday) introToday++;
  }
  return { learned, due, master, fresh: Math.min(unseen, Math.max(0, state.settings.newPerDay - introToday)) };
}

// ---------- Régularité ----------
const day = (k = today()) => state.days[k] || (state.days[k] = { sessions: 0, answers: 0, correct: 0 });
export const dayDone = (k = today()) => (state.days[k]?.sessions || 0) > 0;
export const answersToday = () => state.days[today()]?.answers || 0;
export function recordAnswer(ok) { const d = day(); d.answers++; if (ok) d.correct++; save(); }
export function recordSession() { day().sessions++; state.best = Math.max(state.best || 0, streak()); save(); }
export function streak() {
  let d = today(), n = 0;
  if (!dayDone(d)) d = addDays(d, -1);
  while (dayDone(d)) { n++; d = addDays(d, -1); }
  return n;
}
export const bestStreak = () => Math.max(state.best || 0, streak());
