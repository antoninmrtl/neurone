// Briques d'interface partagées : sélecteurs, icônes, toast, feuilles, bouton « écouter », rafraîchissement.
import { speak } from "./speech.js";

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const ic = (name, cls = "") => `<i data-lucide="${name}"${cls ? ` class="${cls}"` : ""}></i>`;
export const icons = () => window.lucide?.createIcons();
export const sayBtn = (text, label = "Écouter") => `<button class="say" type="button" data-say="${esc(text)}" aria-label="${label}">${ic("volume-2")}</button>`;

// Tout élément [data-say] lit son texte à voix haute ([data-slow] : lentement)
document.addEventListener("click", (e) => { const b = e.target.closest("[data-say]"); if (b) speak(b.dataset.say, !!b.dataset.slow); });

/** Redessine l'onglet visible et change d'onglet (branchés par main.js). */
let renderer = () => {}, navigator_ = () => {};
export const setRenderer = (fn) => { renderer = fn; };
export const setNavigator = (fn) => { navigator_ = fn; };
export const refresh = () => renderer();
export const navigate = (tab) => navigator_(tab);

export function toast(msg, icon = "check", undo = null) {
  const t = $("#toast");
  t.innerHTML = ic(icon) + `<span>${esc(msg)}</span>` + (undo ? `<button class="undo" type="button">Annuler</button>` : "");
  icons(); t.classList.add("show");
  if (undo) t.querySelector(".undo").onclick = () => { undo(); t.classList.remove("show"); };
  clearTimeout(toast.timer); toast.timer = setTimeout(() => t.classList.remove("show"), undo ? 5000 : 2400);
}

// ---------- Feuilles (sheets) ----------
export const sheetHead = (title, right = "") =>
  `<div class="sheet-head"><button class="btn btn-ghost" type="button" data-close>Fermer</button><b>${esc(title)}</b>${right || `<span style="min-width:70px"></span>`}</div>`;
export function openSheet(html) {
  const sh = $("#sheet"); sh.innerHTML = html; sh.classList.remove("hidden"); sh.scrollTop = 0;
  $("#dim").classList.add("show"); document.body.classList.add("sheet-open"); icons();
  if (!history.state?.sheet) history.pushState({ sheet: 1 }, "");
}
export function closeSheet(fromBack = false) {
  $("#sheet").classList.add("hidden"); $("#dim").classList.remove("show"); document.body.classList.remove("sheet-open");
  if (!fromBack && history.state?.sheet) history.back();
}
export const sheetOpen = () => !$("#sheet").classList.contains("hidden");
$("#dim").onclick = () => closeSheet();
document.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeSheet(); });
