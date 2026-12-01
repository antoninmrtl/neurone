// Choisit les exercices d'une session.
// Interface : planSession(kind) → liste d'étapes { type, id | g, practice? } ou null s'il n'y a pas assez de mots.
// kind : "daily" (session du jour), "listen", "write", "grammar", "errors".
import { words, status, stats } from "../core/memory.js";
import { shuffle, pick, wordRe } from "../core/util.js";
import { GRAMMAR } from "../data/en-grammar.js";

const SIZE = 8;

/** Type d'exercice adapté au niveau : reconnaître d'abord, puis compléter, puis écrire. */
function exerciseFor(w, lvl) {
  const types = lvl <= 0 ? ["en-fr", "en-fr", "listen"] : lvl === 1 ? ["en-fr", "listen", "fill", "fr-en"]
    : lvl <= 3 ? ["fr-en", "fill", "listen", "write"] : ["write", "listen-write", "fill"];
  let type = pick(types);
  if (type === "fill" && !wordRe(w.en).test(w.ex || "")) type = "fr-en";
  return { type, id: w.id };
}
const grammar = (n) => shuffle(GRAMMAR.map((_, g) => g)).slice(0, n).map((g) => ({ type: "grammar", g }));
/** Mots déjà vus (de préférence appris) pour s'entraîner. */
function practicePool() {
  const seen = words().filter((w) => status(w.id).seen);
  const learned = seen.filter((w) => status(w.id).lvl >= 1);
  return learned.length >= 4 ? learned : seen;
}

function drill(kind) {
  let pool = practicePool();
  if (kind === "errors") {
    const score = (w) => { const s = status(w.id); return s.ko - s.ok / 3; };
    pool = pool.filter((w) => status(w.id).ko > 0).sort((a, b) => score(b) - score(a)).slice(0, SIZE);
    if (!pool.length) return null;
  } else {
    if (pool.length < 4) return null;
    pool = shuffle(pool).slice(0, SIZE);
  }
  return shuffle(pool).map((w) => {
    const type = kind === "write" ? pick(["write", "write", "fr-en"]) : kind === "listen" ? pick(["listen", "listen-write"]) : exerciseFor(w, Math.min(status(w.id).lvl, 3)).type;
    return { type, id: w.id, practice: true };
  });
}

function daily() {
  const all = words(), { fresh } = stats();
  const due = all.filter((w) => status(w.id).due).sort((a, b) => status(a.id).lvl - status(b.id).lvl).slice(0, SIZE);
  const news = all.filter((w) => !status(w.id).seen).slice(0, fresh);
  let quiz = [...news.map((w) => exerciseFor(w, 0)), ...due.map((w) => exerciseFor(w, status(w.id).lvl))];
  if (quiz.length < 6) { // peu de choses à revoir : on complète avec des mots déjà vus
    const used = new Set(quiz.map((q) => q.id));
    shuffle(practicePool().filter((w) => !used.has(w.id))).slice(0, SIZE - quiz.length)
      .forEach((w) => quiz.push({ ...exerciseFor(w, Math.min(status(w.id).lvl, 4)), practice: true }));
  }
  quiz = shuffle(quiz);
  grammar(2).forEach((g) => quiz.splice(Math.floor(Math.random() * (quiz.length + 1)), 0, g));
  return [...news.map((w) => ({ type: "intro", id: w.id })), ...quiz];
}

export function planSession(kind) {
  if (kind === "grammar") return grammar(SIZE);
  if (kind === "daily") return daily();
  return drill(kind);
}
