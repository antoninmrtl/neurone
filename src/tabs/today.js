// Onglet « Aujourd'hui » : prochaine leçon du parcours, révisions du jour, série, entraînement libre.
import { $, $$, ic, navigate } from "../core/ui.js";
import { stats, streak, bestStreak, dayDone } from "../core/memory.js";
import { nextLesson, unitsDone, units, LESSONS } from "../core/course.js";
import { today, addDays, plural } from "../core/util.js";
import { startLesson } from "../lesson/player.js";

const RING = 314.16; // périmètre du cercle (r = 50)
const LETTERS = ["L", "M", "M", "J", "V", "S", "D"];

$("#start-btn").onclick = () => { const n = nextLesson(); if (n) startLesson({ kind: "lesson", unit: n.unit, lesson: n.lesson }); else navigate("path"); };
$("#review-btn").onclick = () => startLesson({ kind: "review" });
$$("[data-drill]").forEach((b) => (b.onclick = () => startLesson({ kind: "drill", drill: b.dataset.drill })));

export function renderToday() {
  const t = today(), c = stats(), days = streak(), n = nextLesson();
  $("#today-date").textContent = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const st = $("#streak");
  st.innerHTML = ic("flame") + `${days} j`; st.classList.toggle("off", !dayDone(t));
  st.setAttribute("aria-label", `Série de ${plural(days, "jour")}`);

  // Prochaine leçon
  const done = n ? n.info.done : 4;
  $("#ring-val").style.strokeDashoffset = String(RING * (1 - done / 4));
  $("#ring-num").textContent = `${done}/4`;
  $("#hero-unit").textContent = n ? `Unité ${n.info.number} · ${n.unit.title}` : "Parcours terminé";
  $("#hero-title").textContent = n ? LESSONS[n.lesson].name + (n.lesson === 1 ? ` : ${n.unit.grammar.title.toLowerCase()}` : "") : "Bravo !";
  $("#hero-num").textContent = n ? LESSONS[n.lesson].hint : "Tu as fini les 12 unités. Les révisions continuent.";
  $("#start-btn").innerHTML = n ? ic("play") + (n.lesson || n.info.number > 1 ? "Continuer" : "Commencer") : ic("map") + "Voir le parcours";

  // Révisions
  $("#review-sub").textContent = c.due ? plural(c.due, "mot à revoir", "mots à revoir") : "Rien à revoir";
  $("#review-btn").disabled = !c.due;

  const monday = addDays(t, -((new Date().getDay() + 6) % 7));
  $("#week").innerHTML = LETTERS.map((l, i) => {
    const k = addDays(monday, i), on = dayDone(k);
    return `<div><span>${l}</span><i class="${on ? "on" : ""}${k === t ? " today" : ""}">${on ? ic("check") : ""}</i></div>`;
  }).join("");
  $("#best").textContent = `Record : ${bestStreak()} j`;
  $("#st-learned").textContent = c.learned; $("#st-master").textContent = c.master;
  $("#st-units").innerHTML = `${unitsDone()}<small>/${units().length}</small>`;
}
