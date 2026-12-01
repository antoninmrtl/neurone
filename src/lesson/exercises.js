// Affichage d'un exercice. Interface : renderExercise(step, word) → { html, answer?, typed?, speakNow? }
// answer : la bonne réponse pour les choix multiples ; typed : true si l'élève doit écrire.
import { words } from "../core/memory.js";
import { shuffle, norm, wordRe } from "../core/util.js";
import { esc, ic, sayBtn } from "../core/ui.js";
import { GRAMMAR } from "../data/en-grammar.js";

/** 3 mauvaises réponses plausibles (même catégorie d'abord). */
function distractors(w, field) {
  const others = words().filter((x) => x.id !== w.id && norm(x[field]) !== norm(w[field]) && norm(x.en) !== norm(w.en));
  const out = [], seen = new Set([norm(w[field])]);
  for (const x of [...shuffle(others.filter((o) => o.cat === w.cat)), ...shuffle(others.filter((o) => o.cat !== w.cat))]) {
    if (!seen.has(norm(x[field]))) { seen.add(norm(x[field])); out.push(x[field]); }
    if (out.length === 3) break;
  }
  return out;
}
const options = (list) => `<div class="opts">${list.map((o) => `<button class="opt" type="button" data-v="${esc(o)}">${esc(o)}</button>`).join("")}</div>`;
const label = (icon, text) => `<div class="q-label">${ic(icon)}${text}</div>`;
const blank = `<span class="blank">&nbsp;</span>`;
export const highlight = (ex, en) => esc(ex).replace(wordRe(esc(en)), (m, a, b) => `${a}<mark>${b}</mark>`);
const listenUI = (t) => `<div class="listen"><button class="play" type="button" data-say="${esc(t)}" aria-label="Réécouter">${ic("volume-2")}</button>
  <button class="slow" type="button" data-say="${esc(t)}" data-slow="1" aria-label="Écouter lentement">${ic("snail")}</button></div>`;
const input = `<input id="answer" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="En anglais…">`;

export function renderExercise(s, w) {
  if (s.type === "grammar") {
    const [q, ok, bad] = GRAMMAR[s.g];
    s.opts ||= shuffle([ok, ...bad]);
    return { answer: ok, html: label("graduation-cap", "Grammaire : complète") + `<div class="q-sent">${esc(q).replace("___", blank)}</div>` + options(s.opts) };
  }
  switch (s.type) {
    case "intro": return { speakNow: w.en, html: `<div class="intro"><div class="tag">${ic("sparkles")}Nouveau mot</div>
      <div class="q-big">${esc(w.en)}${sayBtn(w.en)}</div><div class="fr">${esc(w.fr)}</div>
      ${w.ex ? `<div class="ex"><span class="grow">${highlight(w.ex, w.en)}</span>${sayBtn(w.ex, "Écouter la phrase")}</div>` : ""}</div>` };
    case "en-fr": s.opts ||= shuffle([w.fr, ...distractors(w, "fr")]);
      return { answer: w.fr, speakNow: w.en, html: label("languages", "Que veut dire") + `<div class="q-big">${esc(w.en)}${sayBtn(w.en)}</div>` + options(s.opts) };
    case "fr-en": s.opts ||= shuffle([w.en, ...distractors(w, "en")]);
      return { answer: w.en, html: label("message-circle", "Comment dit-on en anglais") + `<div class="q-big">${esc(w.fr)}</div>` + options(s.opts) };
    case "fill": s.opts ||= shuffle([w.en, ...distractors(w, "en")]);
      return { answer: w.en, html: label("text-cursor-input", "Complète la phrase")
        + `<div class="q-sent">${esc(w.ex).replace(wordRe(esc(w.en)), (m, a) => a + blank)}</div>` + options(s.opts) };
    case "listen": s.opts ||= shuffle([w.en, ...distractors(w, "en")]);
      return { answer: w.en, speakNow: w.en, forceSpeak: true, html: label("headphones", "Qu'as-tu entendu ?") + listenUI(w.en) + options(s.opts) };
    case "listen-write":
      return { typed: true, speakNow: w.en, forceSpeak: true, html: label("headphones", "Écris ce que tu entends") + listenUI(w.en) + input };
    default: // write
      return { typed: true, html: label("pencil-line", "Écris en anglais") + `<div class="q-big">${esc(w.fr)}</div>` + input };
  }
}
