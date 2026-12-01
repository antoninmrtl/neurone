// Mémoire de l'élève : les mots, ce qu'il en retient (répétition espacée) et sa régularité (série de jours).
// Tout le reste de l'app passe par ces fonctions ; personne d'autre ne touche à state.progress ni state.days.
import { state, save } from "./store.js";
import { today, addDays, daysBetween, norm, clean } from "./util.js";
import { units } from "./course.js";

const INTERVALS = [1, 1, 3, 7, 14, 30, 90]; // jours avant la prochaine révision, selon le niveau (0 à 6)
export const MASTER = 5; // niveau « maîtrisé »

const COURSE_WORDS = units().flatMap((u) => u.words.map(([en, fr, ex]) => ({ id: "w:" + en, en, fr, ex, unit: u.id, cat: u.title })));

// ---------- Mots ----------
export const words = () => [...COURSE_WORDS, ...state.custom].filter((w) => !state.removed.includes(w.id));
export const word = (id) => COURSE_WORDS.find((w) => w.id === id) || state.custom.find((w) => w.id === id);
export const unitWords = (unitId) => COURSE_WORDS.filter((w) => w.unit === unitId && !state.removed.includes(w.id));
export const hasWord = (en) => words().some((w) => norm(w.en) === norm(en));
/** Mots déjà rencontrés (dans une leçon) ou ajoutés par l'élève. */
export const knownWords = () => words().filter((w) => state.progress[w.id]);

/** Ajoute un mot perso ; il arrive dès aujourd'hui dans les révisions. false s'il est vide ou existe déjà. */
export function addWord(en, fr, ex = "", cat = "Mes mots") {
  en = clean(en, 60); fr = clean(fr, 80); ex = clean(ex, 200); cat = clean(cat, 24) || "Mes mots";
  if (!en || !fr || hasWord(en)) return false;
  const id = "c:" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  state.custom.push({ id, en, fr, ex, cat });
  state.progress[id] = { lvl: 0, due: today(), ok: 0, ko: 0 };
  save(); return true;
}
/** Retire un mot ; renvoie une fonction pour annuler. */
export function removeWord(id) {
  const p = state.progress[id], custom = state.custom.find((x) => x.id === id);
  if (custom) state.custom = state.custom.filter((x) => x.id !== id); else state.removed.push(id);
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
  if (!p) return { seen: false, lvl: -1, due: false, cls: "", name: "Nouveau", when: "Pas encore vu", ok: 0, ko: 0 };
  const due = p.due <= t;
  return { seen: true, lvl: p.lvl, due, ok: p.ok, ko: p.ko, miss: p.miss || 0,
    cls: p.lvl >= MASTER ? "l3" : p.lvl >= 2 ? "l2" : "l1", name: p.lvl >= MASTER ? "Maîtrisé" : p.lvl >= 2 ? "En cours" : "Débuté",
    when: due ? "À revoir aujourd'hui" : `Prochaine révision dans ${daysBetween(t, p.due)} j` };
}
const entry = (id) => state.progress[id] || (state.progress[id] = { lvl: 0, due: today(), ok: 0, ko: 0 });

/** Note une réponse (true/false). Un mot ne monte que d'un niveau par jour : réviser 3 fois le même jour ne triche pas. */
export function grade(id, ok) {
  const p = entry(id), t = today();
  // miss : erreurs récentes (pour « Mes erreurs ») ; une bonne réponse en efface une
  if (!ok) { p.lvl = Math.min(p.lvl, 1); p.ko++; p.miss = Math.min(5, (p.miss || 0) + 1); p.due = addDays(t, 1); }
  else { p.ok++; p.miss = Math.max(0, (p.miss || 0) - 1); if (p.last !== t) { p.lvl = Math.min(INTERVALS.length - 1, p.lvl + 1); p.due = addDays(t, INTERVALS[p.lvl]); } }
  p.last = t; save();
}
/** Mot découvert dans une leçon : premier vrai rappel demain. */
export function markSeen(id) { const p = entry(id), t = today(); p.last = t; p.due = addDays(t, 1); save(); }
export function markKnown(id) { const p = entry(id), t = today(); p.lvl = MASTER; p.due = addDays(t, INTERVALS[MASTER]); p.last = t; save(); }
export function relearn(id) { const p = entry(id); p.lvl = 1; p.due = today(); delete p.last; save(); }

/** Chiffres pour l'écran d'accueil. */
export function stats() {
  let learned = 0, due = 0, master = 0;
  for (const w of knownWords()) {
    const s = status(w.id);
    if (s.lvl >= 1) learned++; if (s.lvl >= MASTER) master++; if (s.due) due++;
  }
  return { learned, due, master };
}

// ---------- Régularité ----------
export const dayDone = (k = today()) => (state.days[k]?.sessions || 0) > 0;
export function recordAnswer(ok) { const d = (state.days[today()] ||= { sessions: 0, answers: 0, correct: 0 }); d.answers++; if (ok) d.correct++; save(); }
export function recordSession() {
  const d = (state.days[today()] ||= { sessions: 0, answers: 0, correct: 0 }); d.sessions++;
  state.best = Math.max(state.best || 0, streak()); save();
}
export function streak() {
  let d = today(), n = 0;
  if (!dayDone(d)) d = addDays(d, -1);
  while (dayDone(d)) { n++; d = addDays(d, -1); }
  return n;
}
export const bestStreak = () => Math.max(state.best || 0, streak());
