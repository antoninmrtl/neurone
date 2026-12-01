// Onglet « Parcours » : niveaux, unités, examens de niveau ; fiche d'une unité (4 leçons, oral, règle, mots) et fiche d'examen.
import { $, $$, esc, ic, icons, sayBtn, openSheet, closeSheet, sheetHead, navigate } from "../core/ui.js";
import { levels, levelInfo, unitInfo, nextStep, LESSONS, EXAM_SIZE } from "../core/course.js";
import { unitWords, status } from "../core/memory.js";
import { startLesson } from "../lesson/player.js";
import { startTalk } from "./talk.js";

const stars = (n) => `<span class="stars">${[1, 2, 3].map((i) => ic("star", i <= n ? "on" : "")).join("")}</span>`;

/** Ligne « Examen du niveau » sous les unités (sert aussi de test de niveau). */
function examRow(li) {
  if (!li.next) return "";
  const cls = li.passed ? "done" : li.complete ? "now" : "open";
  const sub = li.passed ? `Réussi · ${li.best} % · niveau ${li.next.id} ouvert` : li.complete ? `${EXAM_SIZE} questions · 80 % pour ouvrir le ${li.next.id}`
    : `Déjà le niveau ? Passe-le pour ouvrir le ${li.next.id}`;
  return `<button class="list-row unit exam ${cls}" type="button" data-exam="${li.level.id}"><span class="unit-ico">${ic(li.passed ? "check" : "award")}</span>
    <span class="grow"><div class="t">Examen du niveau ${li.level.id}</div><div class="s">${sub}</div></span>${cls === "now" ? `<span class="pill">À passer</span>` : ic("chevron-right", "chev")}</button>`;
}

export function renderPath() {
  const current = nextStep()?.unit?.id;
  $("#path").innerHTML = levels().map((lvl) => {
    const li = levelInfo(lvl.id), infos = lvl.units.map((u) => unitInfo(u.id));
    return `<h2 class="section-title">${li.unlocked ? "" : ic("lock", "title-lock")}${esc(lvl.title)}<small>${li.done}/${li.total}</small></h2>
      ${li.unlocked ? "" : `<p class="note level-note">Réussis l'examen du niveau ${li.prev.id} pour ouvrir ce niveau. Tu peux le passer tout de suite si tu as déjà le niveau.</p>`}
      <div class="card list path">${infos.map((i) => {
        const state = i.complete ? "done" : i.unit.id === current ? "now" : i.unlocked ? "open" : "locked";
        const sub = !i.unlocked ? "Verrouillée" : i.complete ? `Terminée · ${i.unit.grammar.title}` : `${i.done}/4 leçons · ${i.unit.grammar.title}`;
        return `<button class="list-row unit ${state}" type="button" data-unit="${i.unit.id}"${i.unlocked ? "" : ' aria-disabled="true"'}>
          <span class="unit-ico">${ic(i.complete ? "check" : i.unlocked ? i.unit.icon : "lock")}</span>
          <span class="grow"><div class="t">${i.number}. ${esc(i.unit.title)}</div><div class="s">${esc(sub)}</div></span>
          ${state === "now" ? `<span class="pill">En cours</span>` : ic("chevron-right", "chev")}</button>`;
      }).join("")}${li.unlocked ? examRow(li) : ""}</div>`;
  }).join("");
  $$("#path [data-unit]").forEach((b) => (b.onclick = () => unitSheet(b.dataset.unit)));
  $$("#path [data-exam]").forEach((b) => (b.onclick = () => examSheet(b.dataset.exam)));
  icons();
}

function examSheet(levelId) {
  const li = levelInfo(levelId);
  openSheet(sheetHead(`Examen ${levelId}`) + `<div class="unit-head"><span class="unit-ico big">${ic("award")}</span><div><div class="big-word">Examen du niveau ${levelId}</div>
      <div class="muted small">${EXAM_SIZE} questions sur les ${li.total} unités</div></div></div>
    <div class="group"><ul class="rule"><li>Mots à écrire, à écouter et à compléter, et questions de grammaire.</li>
      <li>Il faut 80 % pour ouvrir le niveau ${li.next.id}.</li>
      <li>${li.complete ? "Tu as fini toutes les unités : c'est le moment." : "Tu peux le passer dès maintenant pour tester ton niveau, même sans avoir fait les unités."}</li>
      ${li.best ? `<li>Ton meilleur score : ${li.best} %.</li>` : ""}</ul></div>
    <button class="btn btn-primary btn-block" id="exam-go" type="button">${ic("play")}${li.best ? "Repasser l'examen" : "Commencer l'examen"}</button>`);
  $("#exam-go").onclick = () => { closeSheet(); setTimeout(() => startLesson({ kind: "exam", level: li.level }), 300); };
}

function unitSheet(id) {
  const i = unitInfo(id), u = i.unit;
  if (!i.unlocked) return openSheet(sheetHead(`${i.level} · Unité ${i.number}`) + `<div class="group"><b>${esc(u.title)}</b><p class="muted small" style="margin:4px 0 0">${
    levelInfo(u.level).unlocked ? "Réussis l'examen de l'unité précédente pour l'ouvrir." : "Réussis l'examen du niveau précédent pour ouvrir ce niveau."}</p></div>`);
  openSheet(sheetHead(`${i.level} · Unité ${i.number}`) + `<div class="unit-head"><span class="unit-ico big">${ic(u.icon)}</span><div><div class="big-word">${esc(u.title)}</div>
      <div class="muted small">Grammaire : ${esc(u.grammar.title)}</div></div></div>
    <div class="group list plain">${LESSONS.map((l, k) => { const open = i.canOpen(k);
      return `<button class="list-row" type="button" data-lesson="${k}"${open ? "" : " disabled"}>${ic(open ? l.icon : "lock", "lesson-ico")}
        <span class="grow"><div class="t">${l.name}</div><div class="s">${l.hint}</div></span>${i.stars[k] ? stars(i.stars[k]) : open ? ic("chevron-right", "chev") : ""}</button>`; }).join("")}</div>
    <button class="btn btn-secondary btn-block" id="unit-talk" type="button">${ic("message-circle")}S'entraîner à l'oral</button>
    <h3 class="sheet-sub">La règle : ${esc(u.grammar.title)}</h3>
    <div class="group"><ul class="rule">${u.grammar.rule.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>
      ${u.grammar.examples.map(([en, fr]) => `<div class="ex"><span class="grow"><b>${esc(en)}</b><br><span class="muted">${esc(fr)}</span></span>${sayBtn(en)}</div>`).join("")}</div>
    <h3 class="sheet-sub">Les mots de l'unité</h3>
    <div class="group list plain">${unitWords(id).map((w) => { const s = status(w.id);
      return `<div class="list-row"><i class="lvl ${s.cls}" aria-label="${s.name}"></i><span class="grow"><div class="t">${esc(w.en)}</div><div class="s">${s.seen ? esc(w.fr) : "À découvrir"}</div></span>${sayBtn(w.en)}</div>`; }).join("")}</div>`);
  $$("#sheet [data-lesson]").forEach((b) => (b.onclick = () => { closeSheet(); setTimeout(() => startLesson({ kind: "lesson", unit: u, lesson: +b.dataset.lesson }), 300); }));
  $("#unit-talk").onclick = () => { closeSheet(); navigate("talk"); startTalk(u.talk); };
}
