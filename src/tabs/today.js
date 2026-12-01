// Onglet « Aujourd'hui » : prochaine leçon du parcours, révisions du jour, série, entraînement libre.
import { $, $$, ic, navigate } from "../core/ui.js";
import { stats, streak, bestStreak, dayDone } from "../core/memory.js";
import { nextStep, unitsDone, units, LESSONS, EXAM_SIZE } from "../core/course.js";
import { today, addDays, plural } from "../core/util.js";
import { startLesson } from "../lesson/player.js";

const RING = 314.16; // périmètre du cercle (r = 50)
const LETTERS = ["L", "M", "M", "J", "V", "S", "D"];

$("#start-btn").onclick = () => {
  const n = nextStep();
  if (n?.exam) startLesson({ kind: "exam", level: n.exam.level });
  else if (n) startLesson({ kind: "lesson", unit: n.unit, lesson: n.lesson });
  else navigate("path");
};
/** Ce que montre la grande carte : la prochaine leçon, l'examen de niveau, ou la fin du parcours. */
function heroOf(n) {
  if (n?.exam) { const li = n.exam;
    return { done: li.total, of: li.total, unit: `Niveau ${li.level.id} terminé`, title: `Examen du niveau ${li.level.id}`,
      hint: `${EXAM_SIZE} questions · 80 % pour ouvrir le ${li.next.id}`, btn: ic("award") + "Passer l'examen" }; }
  if (n) return { done: n.info.done, of: 4, unit: `${n.info.level} · ${n.info.number}. ${n.unit.title}`,
    title: LESSONS[n.lesson].name + (n.lesson === 1 ? ` : ${n.unit.grammar.title.toLowerCase()}` : ""), hint: LESSONS[n.lesson].hint,
    btn: ic("play") + (n.lesson || n.info.number > 1 ? "Continuer" : "Commencer") };
  return { done: 4, of: 4, unit: "Parcours terminé", title: "Bravo !", hint: "Tout le parcours est fini. Les révisions continuent.", btn: ic("map") + "Voir le parcours" };
}
$("#review-btn").onclick = () => startLesson({ kind: "review" });
$$("[data-drill]").forEach((b) => (b.onclick = () => startLesson({ kind: "drill", drill: b.dataset.drill })));

export function renderToday() {
  const t = today(), c = stats(), days = streak(), n = nextStep();
  $("#today-date").textContent = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const st = $("#streak");
  st.innerHTML = ic("flame") + `${days} j`; st.classList.toggle("off", !dayDone(t));
  st.setAttribute("aria-label", `Série de ${plural(days, "jour")}`);

  // Prochaine étape du parcours
  const h = heroOf(n);
  $("#ring-val").style.strokeDashoffset = String(RING * (1 - h.done / h.of));
  $("#ring-num").textContent = `${h.done}/${h.of}`;
  $("#hero-unit").textContent = h.unit; $("#hero-title").textContent = h.title; $("#hero-num").textContent = h.hint;
  $("#start-btn").innerHTML = h.btn;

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
