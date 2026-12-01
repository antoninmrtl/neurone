// Onglet « Parcours » : les unités par niveau, leur avancement, et la fiche d'une unité (4 leçons, mots, oral).
import { $, $$, esc, ic, icons, sayBtn, openSheet, closeSheet, sheetHead, navigate } from "../core/ui.js";
import { levels, unitInfo, nextLesson, LESSONS } from "../core/course.js";
import { unitWords, status } from "../core/memory.js";
import { startLesson } from "../lesson/player.js";
import { startTalk } from "./talk.js";

const stars = (n) => `<span class="stars">${[1, 2, 3].map((i) => ic("star", i <= n ? "on" : "")).join("")}</span>`;

export function renderPath() {
  const current = nextLesson()?.unit.id;
  $("#path").innerHTML = levels().map((lvl) => {
    const infos = lvl.units.map((u) => unitInfo(u.id)), finished = infos.filter((i) => i.complete).length;
    return `<h2 class="section-title">${esc(lvl.title)}<small>${finished}/${infos.length}</small></h2>
      <div class="card list path">${infos.map((i) => {
        const state = i.complete ? "done" : i.unit.id === current ? "now" : i.unlocked ? "open" : "locked";
        const sub = !i.unlocked ? "Verrouillée" : i.complete ? `Terminée · ${i.unit.grammar.title}` : `${i.done}/4 leçons · ${i.unit.grammar.title}`;
        return `<button class="list-row unit ${state}" type="button" data-unit="${i.unit.id}"${i.unlocked ? "" : ' aria-disabled="true"'}>
          <span class="unit-ico">${ic(i.complete ? "check" : i.unlocked ? i.unit.icon : "lock")}</span>
          <span class="grow"><div class="t">${i.number}. ${esc(i.unit.title)}</div><div class="s">${esc(sub)}</div></span>
          ${state === "now" ? `<span class="pill">En cours</span>` : ic("chevron-right", "chev")}</button>`;
      }).join("")}</div>`;
  }).join("");
  $$("#path [data-unit]").forEach((b) => (b.onclick = () => unitSheet(b.dataset.unit)));
  icons();
}

function unitSheet(id) {
  const i = unitInfo(id), u = i.unit;
  if (!i.unlocked) return openSheet(sheetHead(`Unité ${i.number}`) + `<div class="group"><b>${esc(u.title)}</b><p class="muted small" style="margin:4px 0 0">Réussis le bilan de l'unité précédente pour l'ouvrir.</p></div>`);
  openSheet(sheetHead(`Unité ${i.number}`) + `<div class="unit-head"><span class="unit-ico big">${ic(u.icon)}</span><div><div class="big-word">${esc(u.title)}</div>
      <div class="muted small">Grammaire : ${esc(u.grammar.title)}</div></div></div>
    <div class="group list plain">${LESSONS.map((l, k) => { const open = i.canOpen(k);
      return `<button class="list-row" type="button" data-lesson="${k}"${open ? "" : " disabled"}>${ic(open ? l.icon : "lock", "lesson-ico")}
        <span class="grow"><div class="t">${l.name}</div><div class="s">${l.hint}</div></span>${i.stars[k] ? stars(i.stars[k]) : open ? ic("chevron-right", "chev") : ""}</button>`; }).join("")}</div>
    <button class="btn btn-secondary btn-block" id="unit-talk" type="button">${ic("message-circle")}S'entraîner à l'oral</button>
    <h3 class="sheet-sub">Les mots de l'unité</h3>
    <div class="group list plain">${unitWords(id).map((w) => { const s = status(w.id);
      return `<div class="list-row"><i class="lvl ${s.cls}" aria-label="${s.name}"></i><span class="grow"><div class="t">${esc(w.en)}</div><div class="s">${s.seen ? esc(w.fr) : "À découvrir"}</div></span>${sayBtn(w.en)}</div>`; }).join("")}</div>`);
  $$("#sheet [data-lesson]").forEach((b) => (b.onclick = () => { closeSheet(); setTimeout(() => startLesson({ kind: "lesson", unit: u, lesson: +b.dataset.lesson }), 300); }));
  $("#unit-talk").onclick = () => { closeSheet(); navigate("talk"); startTalk(u.talk); };
}
