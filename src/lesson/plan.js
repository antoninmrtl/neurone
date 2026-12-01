// Choisit les exercices d'une session.
// Interface : planSession(spec) → liste d'étapes, ou null s'il n'y a rien à faire.
//   spec = { kind: "lesson", unit, lesson } | { kind: "exam", level } | { kind: "review" }
//        | { kind: "drill", drill: "listen" | "write" | "grammar" | "errors" }
// Étape : { type, id? (mot), q? (question de grammaire), rule? (règle) }.
import { unitWords, knownWords, status } from "../core/memory.js";
import { grammarPool } from "../core/course.js";
import { shuffle, pick, wordRe } from "../core/util.js";

const ex = (w, type) => ({ type: type === "fill" && !wordRe(w.en).test(w.ex || "") ? "fr-en" : type, id: w.id });
const gq = (questions, n) => shuffle(questions).slice(0, n).map((q) => ({ type: "grammar", q }));
/** Mélange des mots et quelques questions de grammaire insérées au hasard. */
const mix = (steps, grammar) => { const out = shuffle(steps); grammar.forEach((g) => out.splice(Math.floor(Math.random() * (out.length + 1)), 0, g)); return out; };

// Les 4 leçons d'une unité, de plus en plus exigeantes
const LESSON = [
  (u, ws) => { // Mots : découverte par paires, reconnaissance, puis un dernier tour
    const steps = [];
    for (let i = 0; i < ws.length; i += 2) {
      const pair = ws.slice(i, i + 2);
      pair.forEach((w) => steps.push({ type: "intro", id: w.id }));
      shuffle(pair).forEach((w) => steps.push(ex(w, "en-fr")));
    }
    return [...steps, ...shuffle(ws).slice(0, 4).map((w) => ex(w, pick(["fill", "listen", "fr-en"])))];
  },
  (u) => [{ type: "rule", rule: u.grammar }, ...gq(u.grammar.questions, 5)], // Grammaire
  (u, ws) => mix(ws.map((w) => ex(w, pick(["fr-en", "fill", "listen-write", "write"]))), gq(u.grammar.questions, 3)), // Pratique
  (u, ws) => mix(ws.map(hard), gq(u.grammar.questions, 4)), // Examen de l'unité : les 8 mots + 4 questions = 12
];
function hard(w) { return ex(w, pick(["write", "listen-write", "fill", "fr-en"])); }

/** Examen de niveau : 14 mots tirés de toutes les unités du niveau + 6 questions de grammaire (une par unité au plus). */
function levelExam(level) {
  const words = shuffle(level.units.flatMap((u) => unitWords(u.id))).slice(0, 14);
  const grammar = shuffle(level.units).slice(0, 6).map((u) => ({ type: "grammar", q: pick(u.grammar.questions) }));
  return mix(words.map(hard), grammar);
}

/** Exercice adapté au niveau d'un mot déjà vu : reconnaître, puis compléter, puis écrire. */
function byLevel(w) {
  const lvl = status(w.id).lvl;
  return ex(w, pick(lvl <= 1 ? ["en-fr", "listen", "fr-en"] : lvl <= 3 ? ["fr-en", "fill", "listen", "write"] : ["write", "listen-write", "fill"]));
}

function drill(kind) {
  const known = knownWords();
  if (kind === "grammar") { const g = grammarPool(); return g.length ? gq(g, 8) : null; }
  if (kind === "errors") {
    const score = (w) => { const s = status(w.id); return s.ko - s.ok / 3; };
    const list = known.filter((w) => status(w.id).ko > 0).sort((a, b) => score(b) - score(a)).slice(0, 8);
    return list.length ? shuffle(list).map(byLevel) : null;
  }
  if (known.length < 4) return null;
  return shuffle(known).slice(0, 8).map((w) => ex(w, kind === "write" ? pick(["write", "write", "fr-en"]) : pick(["listen", "listen-write"])));
}

export function planSession(spec) {
  if (spec.kind === "lesson") return LESSON[spec.lesson](spec.unit, unitWords(spec.unit.id));
  if (spec.kind === "exam") return levelExam(spec.level);
  if (spec.kind === "drill") return drill(spec.drill);
  // Révisions : les mots à revoir aujourd'hui (les plus fragiles d'abord) + 2 questions de grammaire déjà vues
  const due = knownWords().filter((w) => status(w.id).due).sort((a, b) => status(a.id).lvl - status(b.id).lvl).slice(0, 12);
  return due.length ? mix(due.map(byLevel), gq(grammarPool(), 2)) : null;
}
