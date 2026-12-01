// Point d'entrée : navigation entre onglets, barre de titre au défilement, retour arrière, mises à jour.
import { $, $$, icons, setRenderer, setNavigator, closeSheet, sheetOpen } from "./core/ui.js";
import { dayDone } from "./core/memory.js";
import { lessonOpen, closeLesson } from "./lesson/player.js";
import { renderToday } from "./tabs/today.js";
import { renderPath } from "./tabs/path.js";
import { renderWords } from "./tabs/words.js";
import { renderTalk } from "./tabs/talk.js";
import { renderSettings, applyLook } from "./tabs/settings.js";

const TABS = {
  today: { title: "Aujourd'hui", render: renderToday },
  path: { title: "Parcours", render: renderPath },
  words: { title: "Mots", render: renderWords },
  talk: { title: "Parler", render: renderTalk },
  settings: { title: "Réglages", render: renderSettings },
};
let tab = "today";

function render() {
  TABS[tab].render();
  $("#today-badge").classList.toggle("hidden", dayDone());
  icons();
}
setRenderer(render);

function go(name) {
  tab = name; document.documentElement.dataset.tab = name;
  $$("nav button").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
  $$("body > section").forEach((s) => s.classList.toggle("hidden", s.id !== "tab-" + name));
  $("#compact-bar").textContent = TABS[name].title;
  window.scrollTo(0, 0); render();
  if (name === "talk") requestAnimationFrame(() => window.scrollTo(0, document.body.scrollHeight));
}
$$("nav button").forEach((b) => (b.onclick = () => go(b.dataset.tab)));
setNavigator(go);
document.addEventListener("click", (e) => { const g = e.target.closest("[data-go]"); if (g) go(g.dataset.go); });

// Petite barre de titre floutée + barre d'onglets qui se cache en descendant
let lastY = 0;
window.addEventListener("scroll", () => {
  const y = window.scrollY;
  $("#compact-bar").classList.toggle("show", y > 50);
  if (Math.abs(y - lastY) > 8) { $("#nav").classList.toggle("away", y > lastY && y > 80 && tab !== "talk"); lastY = y; }
}, { passive: true });
// Clavier ouvert : on cache la barre d'onglets
const typing = (el) => el && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && !["checkbox", "file"].includes(el.type)));
document.addEventListener("focusin", (e) => { if (typing(e.target)) document.body.classList.add("typing"); });
document.addEventListener("focusout", () => setTimeout(() => { if (!typing(document.activeElement)) document.body.classList.remove("typing"); }, 50));
// Geste « retour » : ferme la session ou la feuille ouverte
window.addEventListener("popstate", () => { if (lessonOpen()) closeLesson(true); else if (sheetOpen()) closeSheet(true); });

applyLook();
go("today");
(function atMidnight() { const n = new Date(); n.setHours(24, 0, 5, 0); setTimeout(() => { render(); atMidnight(); }, n - Date.now()); })();
document.addEventListener("visibilitychange", () => { if (!document.hidden && !lessonOpen()) render(); });

// Mises à jour : le service worker revérifie à chaque retour dans l'app, puis on recharge une fois
if ("serviceWorker" in navigator) {
  const had = !!navigator.serviceWorker.controller; let reloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (had && !reloaded && !lessonOpen()) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((r) => {
    r.update().catch(() => {});
    document.addEventListener("visibilitychange", () => { if (!document.hidden) r.update().catch(() => {}); });
  }).catch(() => {});
}
navigator.storage?.persist?.().catch(() => {});
