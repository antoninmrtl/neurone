// Parcours : unités dans l'ordre, 4 leçons par unité, étoiles et déblocage.
// Interface : LESSONS, levels(), units(), unitInfo(id), nextLesson(), completeLesson(id, k, pct), grammarPool(), unitsDone().
import { state, save } from "./store.js";
import { ENGLISH } from "../data/english.js";

export const LESSONS = [
  { name: "Mots", icon: "book-open", hint: "Découvrir les 8 mots" },
  { name: "Grammaire", icon: "graduation-cap", hint: "La règle et 5 questions" },
  { name: "Pratique", icon: "dumbbell", hint: "Écrire, écouter, compléter" },
  { name: "Bilan", icon: "trophy", hint: "80 % pour débloquer la suite" },
];
const PASS = 80;
const UNITS = ENGLISH.levels.flatMap((l) => l.units.map((u) => ({ ...u, level: l.id })));

export const levels = () => ENGLISH.levels;
export const units = () => UNITS;
const starsOf = (id) => state.course[id] || [0, 0, 0, 0];

/** Tout ce qu'il faut savoir d'une unité : numéro, ouverte ou non, étoiles par leçon, leçons accessibles. */
export function unitInfo(id) {
  const i = UNITS.findIndex((u) => u.id === id), stars = starsOf(id);
  const unlocked = i === 0 || starsOf(UNITS[i - 1].id)[3] > 0;
  return { unit: UNITS[i], number: i + 1, unlocked, stars, done: stars.filter(Boolean).length, complete: stars[3] > 0,
    canOpen: (k) => unlocked && (k === 0 || stars[k - 1] > 0) };
}

/** Prochaine leçon à faire dans le parcours (null si tout est fini). */
export function nextLesson() {
  for (const u of UNITS) {
    const info = unitInfo(u.id);
    if (!info.unlocked) return null;
    const k = info.stars.findIndex((s) => !s);
    if (k >= 0) return { unit: u, lesson: k, info };
  }
  return null;
}

/** Enregistre une leçon finie. Le bilan exige 80 % ; sinon 1 à 3 étoiles selon le score. */
export function completeLesson(id, k, pct) {
  const stars = (state.course[id] ||= [0, 0, 0, 0]), firstPass = !stars[3];
  const passed = k !== 3 || pct >= PASS;
  const earned = !passed ? 0 : pct >= 95 ? 3 : pct >= 80 ? 2 : 1;
  stars[k] = Math.max(stars[k], earned); save();
  const i = UNITS.findIndex((u) => u.id === id);
  return { stars: earned, passed, unlocked: k === 3 && passed && firstPass ? UNITS[i + 1] || null : null };
}

/** Questions de grammaire des unités dont la leçon de grammaire est faite (pour les révisions). */
export const grammarPool = () => UNITS.filter((u) => starsOf(u.id)[1] > 0).flatMap((u) => u.grammar.questions);
export const unitsDone = () => UNITS.filter((u) => starsOf(u.id)[3] > 0).length;
