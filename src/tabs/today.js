// Onglet « Aujourd'hui » : anneau du jour, série, semaine, progression, entraînement libre.
import { $, $$, esc, ic } from "../core/ui.js";
import { stats, streak, bestStreak, dayDone, answersToday, DAILY_GOAL } from "../core/memory.js";
import { today, addDays, plural } from "../core/util.js";
import { startLesson } from "../lesson/player.js";

const RING = 314.16; // périmètre du cercle (r = 50)
const LETTERS = ["L", "M", "M", "J", "V", "S", "D"];

$("#start-btn").onclick = () => startLesson("daily");
$$("[data-drill]").forEach((b) => (b.onclick = () => startLesson(b.dataset.drill)));

export function renderToday() {
  const t = today(), c = stats(), days = streak(), done = dayDone(t), answers = answersToday();
  $("#today-date").textContent = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const st = $("#streak");
  st.innerHTML = ic("flame") + `${days} j`; st.classList.toggle("off", !done);
  st.setAttribute("aria-label", `Série de ${plural(days, "jour")}`);

  $("#ring-val").style.strokeDashoffset = String(RING * (1 - Math.min(1, answers / DAILY_GOAL)));
  $("#hero-title").textContent = done ? "Session faite" : "Session du jour";
  const todo = [c.due && `${c.due} à revoir`, c.fresh && plural(c.fresh, "nouveau mot", "nouveaux mots")].filter(Boolean).join(" · ");
  $("#hero-num").innerHTML = done
    ? `<b>${answers}</b> exercice${answers > 1 ? "s" : ""} aujourd'hui. Ta série continue.`
    : `<b>${Math.min(answers, DAILY_GOAL)}/${DAILY_GOAL}</b> · 5 min${todo ? "<br>" + esc(todo) : ""}`;
  const b = $("#start-btn");
  b.className = "btn btn-block " + (done ? "btn-secondary" : "btn-primary");
  b.innerHTML = done ? ic("rotate-ccw") + "Encore une session" : ic("play") + "Commencer";

  const monday = addDays(t, -((new Date().getDay() + 6) % 7));
  $("#week").innerHTML = LETTERS.map((l, i) => {
    const k = addDays(monday, i), on = dayDone(k);
    return `<div><span>${l}</span><i class="${on ? "on" : ""}${k === t ? " today" : ""}">${on ? ic("check") : ""}</i></div>`;
  }).join("");
  $("#best").textContent = `Record : ${bestStreak()} j`;
  $("#st-learned").textContent = c.learned; $("#st-due").textContent = c.due; $("#st-master").textContent = c.master;
}
