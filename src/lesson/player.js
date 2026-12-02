// Déroulé d'une session plein écran : question → réponse → correction → suivante → écran de fin.
// Interface : startLesson(spec) (voir plan.js), closeLesson(fromBack), lessonOpen().
import { $, $$, esc, ic, icons, sayBtn, toast, refresh } from "../core/ui.js";
import { speak, stopSpeaking } from "../core/speech.js";
import { feedback } from "../core/sound.js";
import { state } from "../core/store.js";
import { word, status, grade, markSeen, markKnown, recordAnswer, recordSession, streak } from "../core/memory.js";
import { completeLesson, completeExam, LESSONS } from "../core/course.js";
import { norm, pick, editDistance, plural } from "../core/util.js";
import { planSession } from "./plan.js";
import { renderExercise } from "./exercises.js";

let L = null; // session en cours
export const lessonOpen = () => !!L;
const EMPTY = { review: "Rien à revoir aujourd'hui", errors: "Aucune erreur à retravailler pour l'instant", grammar: "Termine d'abord une leçon de grammaire" };

export function startLesson(spec, again = false) {
  const steps = planSession(spec);
  if (!steps?.length) return toast(EMPTY[spec.drill || spec.kind] || "Fais d'abord une leçon du parcours", "info");
  L = { spec, steps, i: 0, right: 0, scored: 0, news: 0 };
  $("#lesson").classList.remove("hidden"); document.body.classList.add("lesson-open");
  if (!again) history.pushState({ lesson: 1 }, ""); // « Réessayer » reste dans la même page
  show();
}
export function closeLesson(fromBack = false) {
  if (!L) return;
  $("#lesson").classList.add("hidden"); document.body.classList.remove("lesson-open"); stopSpeaking();
  if (L.scored && !L.finished) toast("Progrès enregistré");
  L = null; refresh();
  if (!fromBack && history.state?.lesson) history.back();
}
$("#lesson-close").onclick = () => closeLesson();

function show() {
  const s = L.steps[L.i], w = s.id ? word(s.id) : null;
  if (s.id && !w) return next(); // mot retiré entre-temps
  const ex = renderExercise(s, w), body = $("#lesson-body"), foot = $("#lesson-foot");
  L.done = false; L.why = ex.why; foot.className = "lesson-foot"; body.scrollTop = 0;
  $("#lesson-bar").style.width = (L.i / L.steps.length) * 100 + "%";
  $("#lesson-count").textContent = `${L.i + 1}/${L.steps.length}`;
  body.innerHTML = ex.html; foot.innerHTML = "";
  if (ex.speakNow && (ex.forceSpeak || state.settings.autoSpeak)) speak(ex.speakNow);
  if (s.type === "intro") introButtons(w);
  else if (s.type === "rule") { foot.innerHTML = `<button class="btn btn-primary btn-block" id="next" type="button">J'ai compris</button>`; $("#next").onclick = next; }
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
  const s = L.steps[L.i]; L.done = true;
  L.combo = ok ? (L.combo || 0) + 1 : 0;
  feedback(ok ? "ok" : "ko"); $("#answer")?.classList.add(ok ? "ok" : "ko");
  if (!s.retry) { L.scored++; if (ok) L.right++; } // le score ne compte que le premier essai
  recordAnswer(ok);
  if (w && (L.spec.kind !== "exam" || status(w.id).seen)) grade(w.id, ok); // l'examen de niveau ne crée pas de révisions pour les mots jamais vus
  if (!ok && !s.retry) { // on repose la question (en plus facile) à la fin
    const easier = { "listen-write": "listen", write: "fr-en" }[s.type] || s.type;
    L.steps.push({ ...s, type: easier, opts: undefined, retry: true });
  }
  const q = s.q, detail = q ? esc(L.why) + (ok ? "" : `<br>Réponse : <b>${esc(q[1])}</b>`) : (note ? esc(note) + "<br>" : "") + `<b>${esc(w.en)}</b> = ${esc(w.fr)}`;
  const foot = $("#lesson-foot");
  foot.className = "lesson-foot " + (ok ? "ok" : "ko");
  foot.innerHTML = `<div class="fb">${ic(ok ? "circle-check" : "circle-x")}<div class="grow"><div class="fb-t">${!ok ? "Pas tout à fait" : L.combo >= 3 ? `${L.combo} d'affilée !` : pick(["Bravo !", "Exact !", "Parfait !", "Bien joué !"])}</div>
    <div class="fb-d">${detail}</div></div>${w ? sayBtn(w.en) : ""}</div><button class="btn btn-primary btn-block" id="next" type="button">Continuer</button>`;
  $("#next").onclick = next; icons();
  if (w && ok && state.settings.autoSpeak && ["fr-en", "fill", "write"].includes(s.type)) setTimeout(() => speak(w.en), 350); // après le bruitage
}
function next() { L.i++; if (L.i < L.steps.length) show(); else finish(); }

const starRow = (n) => `<div class="stars big">${[1, 2, 3].map((i) => ic("star", i <= n ? "on" : "")).join("")}</div>`;
function finish() {
  const before = streak(); recordSession(); L.finished = true;
  const days = streak(), pct = L.scored ? Math.round((L.right / L.scored) * 100) : 100, sp = L.spec;
  let head = `<div class="medal">${ic(pct >= 80 ? "trophy" : "check")}</div><h2>Session terminée</h2>`, msg = days > before ? `Série : ${plural(days, "jour")} d'affilée.` : "Bien joué, continue comme ça.";
  let retry = false;
  const fail = (text) => { head = `<div class="medal fail">${ic("rotate-ccw")}</div><h2>Presque !</h2>`; msg = text; retry = true; };
  if (sp.kind === "lesson") {
    const r = completeLesson(sp.unit.id, sp.lesson, pct);
    const title = pct >= 50 ? ["Mots appris", "Grammaire réussie", "Pratique réussie", "Examen réussi"][sp.lesson] : "Leçon terminée";
    if (r.passed) { head = starRow(r.stars) + `<h2>${title}</h2>`;
      msg = r.unlocked ? `Unité débloquée : ${esc(r.unlocked.title)}` : sp.lesson === 3 ? "Unité terminée !" : `Prochaine étape : ${LESSONS[sp.lesson + 1].name}`; }
    else fail("Il faut 80 % à l'examen pour débloquer la suite. Revois la règle et les mots de l'unité, puis réessaie.");
  }
  if (sp.kind === "exam") {
    const r = completeExam(sp.level.id, pct);
    if (r.passed) { head = `<div class="medal">${ic("award")}</div><h2>Examen ${esc(sp.level.id)} réussi</h2>`;
      msg = r.unlocked ? `Niveau débloqué : ${esc(r.unlocked.title)}` : "Ton niveau est confirmé."; }
    else fail(`Il faut 80 % pour ouvrir le niveau suivant. Les unités du niveau ${esc(sp.level.id)} t'y préparent.`);
  }
  $("#lesson-bar").style.width = "100%"; $("#lesson-count").textContent = "";
  $("#lesson-body").innerHTML = `<div class="end">${head}<p>${msg}</p>
    <div class="tiles"><div class="tile"><b>${pct}%</b><span>réussite</span></div><div class="tile"><b>${L.news}</b><span>nouveau${L.news > 1 ? "x" : ""}</span></div>
    <div class="tile"><b>${days}</b><span>jour${days > 1 ? "s" : ""} de série</span></div></div></div>`;
  $("#lesson-foot").className = "lesson-foot";
  $("#lesson-foot").innerHTML = retry ? `<div class="btn-row"><button class="btn btn-secondary" id="end" type="button">Plus tard</button><button class="btn btn-primary" id="again" type="button">Réessayer</button></div>`
    : `<button class="btn btn-primary btn-block" id="end" type="button">Terminer</button>`;
  $("#end").onclick = () => closeLesson();
  $("#again")?.addEventListener("click", () => startLesson(L.spec, true));
  icons(); if (!retry) feedback("done");
  if ((pct >= 80 || days > before) && !retry && window.confetti && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    window.confetti({ particleCount: 90, spread: 70, origin: { y: 0.35 }, zIndex: 50, colors: ["#5856d6", "#0a84ff", "#ff9500", "#ff2d55", "#34c759"] });
}
