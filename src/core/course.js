// Parcours : niveaux → unités → 4 leçons, étoiles, examens et déblocages.
// Interface : LESSONS, EXAM_SIZE, levels(), units(), levelInfo(id), unitInfo(id), nextStep(),
//             completeLesson(id, k, pct), completeExam(levelId, pct), grammarPool(), unitsDone().
// Règles : un niveau s'ouvre en réussissant l'examen du niveau précédent (passable à tout moment, il sert aussi de test de niveau) ;
//          dans un niveau, une unité s'ouvre quand l'examen de l'unité précédente est réussi.
import { state, save } from "./store.js";
import { ENGLISH } from "../data/english.js";

export const LESSONS = [
  { name: "Mots", icon: "book-open", hint: "Découvrir les 8 mots" },
  { name: "Grammaire", icon: "graduation-cap", hint: "La règle et 5 questions" },
  { name: "Pratique", icon: "dumbbell", hint: "Écrire, écouter, compléter" },
  { name: "Examen", icon: "award", hint: "12 questions · 80 % pour débloquer la suite" },
];
export const EXAM_SIZE = 20;
const PASS = 80;
const LEVELS = ENGLISH.levels;
const UNITS = LEVELS.flatMap((l) => l.units.map((u) => ({ ...u, level: l.id })));

export const levels = () => LEVELS;
export const units = () => UNITS;
const starsOf = (id) => state.course[id] || [0, 0, 0, 0];
const examOf = (levelId) => state.exams[levelId] || 0;

/** Un niveau : ouvert ?, avancement, meilleur score à l'examen, niveau suivant. */
export function levelInfo(id) {
  const i = LEVELS.findIndex((l) => l.id === id), lvl = LEVELS[i], prev = LEVELS[i - 1], next = LEVELS[i + 1] || null;
  const done = lvl.units.filter((u) => starsOf(u.id)[3] > 0).length;
  return { level: lvl, unlocked: !prev || examOf(prev.id) >= PASS, prev, next, done, total: lvl.units.length,
    best: examOf(id), passed: examOf(id) >= PASS, complete: done === lvl.units.length };
}

/** Une unité : numéro, ouverte ?, étoiles par leçon, leçons accessibles. */
export function unitInfo(id) {
  const i = UNITS.findIndex((u) => u.id === id), u = UNITS[i], stars = starsOf(id), prev = UNITS[i - 1];
  const unlocked = levelInfo(u.level).unlocked && (!prev || prev.level !== u.level || starsOf(prev.id)[3] > 0);
  const number = LEVELS.find((l) => l.id === u.level).units.findIndex((x) => x.id === id) + 1; // numéro dans son niveau
  return { unit: u, number, level: u.level, unlocked, stars, done: stars.filter(Boolean).length, complete: stars[3] > 0,
    canOpen: (k) => unlocked && (k === 0 || stars[k - 1] > 0) };
}

/** Prochaine étape d'un niveau : une leçon, ou l'examen de niveau quand toutes les unités sont finies. */
function stepIn(levelId) {
  const li = levelInfo(levelId);
  if (!li.unlocked) return null;
  const info = li.level.units.map((u) => unitInfo(u.id)).find((i) => i.unlocked && !i.complete);
  if (info) return { unit: info.unit, lesson: info.stars.findIndex((s) => !s), info };
  return li.passed || !li.next ? null : { exam: li };
}
/** Prochaine étape du parcours : on reste dans le niveau travaillé en dernier, sinon le premier niveau qui a quelque chose à faire. */
export function nextStep() {
  const last = UNITS.find((u) => u.id === state.lastUnit)?.level;
  return (last && stepIn(last)) || LEVELS.map((l) => stepIn(l.id)).find(Boolean) || null;
}

/** Enregistre une leçon finie. L'examen d'unité exige 80 % ; sinon 1 à 3 étoiles selon le score. */
export function completeLesson(id, k, pct) {
  const stars = (state.course[id] ||= [0, 0, 0, 0]), firstPass = !stars[3];
  const passed = k !== 3 || pct >= PASS;
  const earned = !passed ? 0 : pct >= 95 ? 3 : pct >= 80 ? 2 : 1;
  stars[k] = Math.max(stars[k], earned); state.lastUnit = id; save();
  const i = UNITS.findIndex((u) => u.id === id), next = UNITS[i + 1];
  return { stars: earned, passed, unlocked: k === 3 && passed && firstPass && next?.level === UNITS[i].level ? next : null };
}

/** Enregistre un examen de niveau ; renvoie le niveau débloqué s'il vient de l'être. */
export function completeExam(levelId, pct) {
  const before = examOf(levelId) >= PASS;
  state.exams[levelId] = Math.max(examOf(levelId), pct);
  const li = levelInfo(levelId);
  if (li.passed && li.next) state.lastUnit = li.next.units[0].id; // on enchaîne sur le niveau suivant
  save();
  return { passed: pct >= PASS, unlocked: pct >= PASS && !before ? li.next : null };
}

/** Questions de grammaire des unités dont la leçon de grammaire est faite (pour les révisions). */
export const grammarPool = () => UNITS.filter((u) => starsOf(u.id)[1] > 0).flatMap((u) => u.grammar.questions);
export const unitsDone = () => UNITS.filter((u) => starsOf(u.id)[3] > 0).length;
