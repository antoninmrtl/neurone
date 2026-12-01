// Déroulé d'une session plein écran : question → réponse → correction → suivante → écran de fin.
// Interface : startLesson(kind), closeLesson(fromBack), lessonOpen().
import { $, $$, esc, ic, icons, sayBtn, toast, refresh } from "../core/ui.js";
import { speak, stopSpeaking } from "../core/speech.js";
import { state } from "../core/store.js";
import { word, grade, markSeen, markKnown, markMistake, recordAnswer, recordSession, streak } from "../core/memory.js";
import { norm, pick, editDistance, plural } from "../core/util.js";
import { planSession } from "./plan.js";
import { renderExercise } from "./exercises.js";
import { GRAMMAR } from "../data/en-grammar.js";

let L = null; // session en cours
export const lessonOpen = () => !!L;

export function startLesson(kind) {
  const steps = planSession(kind);
  if (!steps?.length) return toast(kind === "errors" ? "Aucune erreur à retravailler pour l'instant" : "Fais d'abord une session du jour", "info");
  L = { kind, steps, i: 0, right: 0, answered: 0, news: 0, graded: new Set(), requeued: new Set() };
  $("#lesson").classList.remove("hidden"); document.body.classList.add("lesson-open");
  history.pushState({ lesson: 1 }, "");
  show();
}
export function closeLesson(fromBack = false) {
  if (!L) return;
  $("#lesson").classList.add("hidden"); document.body.classList.remove("lesson-open"); stopSpeaking();
  if (L.answered && !L.finished) toast("Progrès enregistré");
  L = null; refresh();
  if (!fromBack && history.state?.lesson) history.back();
}
$("#lesson-close").onclick = () => closeLesson();

function show() {
  const s = L.steps[L.i], w = s.id ? word(s.id) : null;
  if (s.id && !w) return next(); // mot retiré entre-temps
  const ex = renderExercise(s, w), body = $("#lesson-body"), foot = $("#lesson-foot");
  L.done = false; foot.className = "lesson-foot"; body.scrollTop = 0;
  $("#lesson-bar").style.width = (L.i / L.steps.length) * 100 + "%";
  $("#lesson-count").textContent = `${L.i + 1}/${L.steps.length}`;
  body.innerHTML = ex.html; foot.innerHTML = "";
  if (ex.speakNow && (ex.forceSpeak || state.settings.autoSpeak)) speak(ex.speakNow);
  if (s.type === "intro") introButtons(w);
  else if (ex.typed) typedAnswer(s, w);
  else $$(".opt", body).forEach((b) => (b.onclick = () => choose(b, ex.answer, w)));
  icons();
}

function introButtons(w) {
  $("#lesson-foot").innerHTML = `<div class="btn-row"><button class="btn btn-secondary" id="know" type="button">Déjà connu</button><button class="btn btn-primary" id="next" type="button">Suivant</button></div>`;
  $("#know").onclick = () => { markKnown(w.id); L.steps = L.steps.filter((x, j) => j <= L.i || x.id !== w.id); next(); };
  $("#next").onclick = () => { markSeen(w.id); L.news++; next(); };
}
function choose(btn, good, w) {
  if (L.done) return;
  $(".opts").classList.add("done");
  $$(".opt").forEach((x) => x.classList.add(norm(x.dataset.v) === norm(good) ? "ok" : x === btn ? "ko" : "dim2"));
  answer(norm(btn.dataset.v) === norm(good), w);
}
function typedAnswer(s, w) {
  $("#lesson-foot").innerHTML = `<div class="btn-row"><button class="btn btn-secondary" id="dunno" type="button">Je ne sais pas</button><button class="btn btn-primary" id="check" type="button" disabled>Vérifier</button></div>`;
  const inp = $("#answer"), chk = $("#check");
  inp.oninput = () => (chk.disabled = !inp.value.trim());
  inp.onkeydown = (e) => { if (e.key === "Enter" && inp.value.trim()) { e.preventDefault(); chk.click(); } };
  chk.onclick = () => {
    const a = norm(inp.value), b = norm(w.en), near = a !== b && b.length > 4 && editDistance(a, b) <= 1; // une faute de frappe est tolérée
    inp.blur(); inp.disabled = true;
    answer(a === b || near, w, near ? `Presque : ça s'écrit « ${w.en} ».` : "");
  };
  $("#dunno").onclick = () => { inp.disabled = true; answer(false, w); };
  if (s.type === "write") setTimeout(() => inp.focus(), 350);
}

function answer(ok, w, note = "") {
  const s = L.steps[L.i]; L.done = true; L.answered++; if (ok) L.right++;
  recordAnswer(ok);
  if (w && L.kind === "daily" && !s.practice && !L.graded.has(w.id)) { L.graded.add(w.id); grade(w.id, ok ? 1 : 0); }
  else if (w && !ok) markMistake(w.id);
  if (!ok && !L.requeued.has(L.i)) { // on repose la question (en plus facile) à la fin
    L.requeued.add(L.steps.length);
    const easier = { "listen-write": "listen", write: "fr-en" }[s.type] || s.type;
    L.steps.push(s.type === "grammar" ? { type: "grammar", g: s.g } : { type: easier, id: s.id, practice: true });
  }
  const detail = s.type === "grammar" ? esc(GRAMMAR[s.g][3]) + (ok ? "" : `<br>Réponse : <b>${esc(GRAMMAR[s.g][1])}</b>`)
    : (note ? esc(note) + "<br>" : "") + `<b>${esc(w.en)}</b> = ${esc(w.fr)}`;
  const foot = $("#lesson-foot");
  foot.className = "lesson-foot " + (ok ? "ok" : "ko");
  foot.innerHTML = `<div class="fb">${ic(ok ? "circle-check" : "circle-x")}<div class="grow"><div class="fb-t">${ok ? pick(["Bravo !", "Exact !", "Parfait !", "Bien joué !"]) : "Pas tout à fait"}</div>
    <div class="fb-d">${detail}</div></div>${w ? sayBtn(w.en) : ""}</div><button class="btn btn-primary btn-block" id="next" type="button">Continuer</button>`;
  $("#next").onclick = next; icons();
  if (w && ok && state.settings.autoSpeak && ["fr-en", "fill", "write"].includes(s.type)) speak(w.en);
}
function next() { L.i++; if (L.i < L.steps.length) show(); else finish(); }

function finish() {
  const before = streak(); recordSession(); L.finished = true;
  const days = streak(), pct = L.answered ? Math.round((L.right / L.answered) * 100) : 100;
  $("#lesson-bar").style.width = "100%"; $("#lesson-count").textContent = "";
  $("#lesson-body").innerHTML = `<div class="end"><div class="medal">${ic(pct >= 80 ? "trophy" : "check")}</div><h2>Session terminée</h2>
    <p>${days > before ? `Série : ${plural(days, "jour")} d'affilée.` : "Bien joué, continue comme ça."}</p>
    <div class="tiles"><div class="tile"><b>${pct}%</b><span>réussite</span></div><div class="tile"><b>${L.news}</b><span>nouveau${L.news > 1 ? "x" : ""}</span></div>
    <div class="tile"><b>${days}</b><span>jour${days > 1 ? "s" : ""}</span></div></div></div>`;
  $("#lesson-foot").className = "lesson-foot";
  $("#lesson-foot").innerHTML = `<button class="btn btn-primary btn-block" id="end" type="button">Terminer</button>`;
  $("#end").onclick = () => closeLesson(); icons();
  if ((pct >= 80 || days > before) && window.confetti && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    window.confetti({ particleCount: 90, spread: 70, origin: { y: 0.35 }, zIndex: 50, colors: ["#5856d6", "#0a84ff", "#ff9500", "#ff2d55", "#34c759"] });
}
