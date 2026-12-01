// Onglet « Mots » : liste filtrable, fiche d'un mot, ajout à la main ou par l'IA.
import { $, $$, esc, ic, icons, sayBtn, toast, refresh, openSheet, closeSheet, sheetHead } from "../core/ui.js";
import { knownWords, word, status, addWord, removeWord, markKnown, relearn } from "../core/memory.js";
import { askGemini } from "../core/gemini.js";
import { state } from "../core/store.js";
import { norm, clean } from "../core/util.js";
import { highlight } from "../lesson/exercises.js";

let filter = "all", query = "";
const FIXED = [["all", "Tous"], ["due", "À revoir"], ["master", "Maîtrisés"], ["mine", "Mes mots"]];

export function renderWords() {
  const all = knownWords(), chips = [...FIXED, ...[...new Set(all.filter((w) => w.unit).map((w) => w.cat))].map((c) => [c, c])];
  if (!chips.some(([k]) => k === filter)) filter = "all";
  $("#cat-chips").innerHTML = chips.map(([k, l]) => `<button class="chip${k === filter ? " on" : ""}" type="button" data-f="${esc(k)}">${esc(l)}</button>`).join("");
  $$("#cat-chips .chip").forEach((b) => (b.onclick = () => { filter = b.dataset.f; renderWords(); }));
  const q = norm(query);
  const list = all.filter((w) => {
    const s = status(w.id);
    if (filter === "due" ? !s.due : filter === "master" ? s.cls !== "l3" : filter === "mine" ? w.unit : filter !== "all" && (w.cat !== filter || !w.unit)) return false;
    return !q || norm(w.en).includes(q) || norm(w.fr).includes(q);
  });
  $("#word-list").innerHTML = list.length
    ? list.map((w) => { const s = status(w.id); return `<div class="list-row" data-id="${esc(w.id)}" role="button" tabindex="0">
        <i class="lvl ${s.cls}" aria-label="${s.name}"></i><span class="grow"><div class="t">${esc(w.en)}</div><div class="s">${esc(w.fr)}</div></span>${sayBtn(w.en)}</div>`; }).join("")
    : `<div class="list-row"><span class="grow muted">${all.length ? "Aucun mot ici." : "Les mots apparaissent ici dès ta première leçon."}</span></div>`;
  $$("#word-list [data-id]").forEach((r) => (r.onclick = (e) => { if (!e.target.closest(".say")) wordSheet(r.dataset.id); }));
  icons();
}
$("#word-search").oninput = (e) => { query = e.target.value; renderWords(); };
const showCategory = (cat) => { filter = cat; refresh(); };

function wordSheet(id) {
  const w = word(id), s = status(id);
  openSheet(sheetHead(w.cat) + `<div class="group"><div class="big-word row" style="gap:8px">${esc(w.en)}${sayBtn(w.en)}</div>
    <div class="muted" style="font-size:20px;margin-top:4px">${esc(w.fr)}</div></div>
    ${w.ex ? `<div class="group ex" style="border:0;padding-top:12px"><span class="grow">${highlight(w.ex, w.en)}</span>${sayBtn(w.ex, "Écouter la phrase")}</div>` : ""}
    <div class="group"><div class="row"><i class="lvl ${s.cls}" style="margin:0"></i><b>${s.name}</b>${s.seen ? `<span class="muted small">· niveau ${s.lvl}/6</span>` : ""}</div>
      <div class="muted small" style="margin-top:4px">${s.when}${s.seen ? ` · ${s.ok} réussite${s.ok > 1 ? "s" : ""}, ${s.ko} erreur${s.ko > 1 ? "s" : ""}` : ""}</div></div>
    <div class="btn-row" style="margin-bottom:10px">${s.cls === "l3" ? `<button class="btn btn-secondary" id="w-relearn" type="button">${ic("rotate-ccw")}Réapprendre</button>`
      : `<button class="btn btn-secondary" id="w-know" type="button">${ic("check")}Je le connais</button>`}
      <button class="btn btn-danger" id="w-del" type="button">${ic("trash-2")}Retirer</button></div>`);
  $("#w-know")?.addEventListener("click", () => { markKnown(id); closeSheet(); refresh(); toast("Marqué comme maîtrisé"); });
  $("#w-relearn")?.addEventListener("click", () => { relearn(id); closeSheet(); refresh(); toast("Il revient dans tes révisions", "rotate-ccw"); });
  $("#w-del").onclick = () => { const undo = removeWord(id); closeSheet(); refresh(); toast(`« ${w.en} » retiré`, "trash-2", () => { undo(); refresh(); }); };
}

$("#add-word").onclick = () => {
  openSheet(sheetHead("Nouveau mot", `<button class="btn btn-ghost" id="nw-save" type="button" style="font-weight:700">Ajouter</button>`) +
    `<label class="field" for="nw-en">Anglais</label><input id="nw-en" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="60" placeholder="ex. come across">
     <label class="field" for="nw-fr">Français</label><input id="nw-fr" autocomplete="off" maxlength="80" placeholder="ex. tomber sur">
     <label class="field" for="nw-ex">Exemple (facultatif)</label><input id="nw-ex" autocomplete="off" maxlength="200" placeholder="Une phrase en anglais avec le mot">
     <p class="note">Le mot rejoint « Mes mots » et arrive dès aujourd'hui dans tes révisions.</p>`);
  setTimeout(() => $("#nw-en").focus(), 300);
  $("#nw-save").onclick = () => {
    if (!$("#nw-en").value.trim() || !$("#nw-fr").value.trim()) return toast("Remplis l'anglais et le français", "info");
    if (!addWord($("#nw-en").value, $("#nw-fr").value, $("#nw-ex").value)) return toast("Ce mot est déjà dans ta liste", "info");
    closeSheet(); showCategory("mine"); toast("Mot ajouté");
  };
};

// ---------- Plus de mots avec l'IA ----------
const THEMES = ["Cuisine", "Sport", "Santé", "Argent", "Informatique", "Émotions", "Nature", "Maison"];
const SCHEMA = { type: "OBJECT", properties: { mots: { type: "ARRAY", items: { type: "OBJECT",
  properties: { en: { type: "STRING" }, fr: { type: "STRING" }, exemple: { type: "STRING" } }, required: ["en", "fr", "exemple"] } } }, required: ["mots"] };

$("#gen-words").onclick = () => {
  if (!state.settings.geminiKey) { toast("Ajoute d'abord ta clé Gemini dans Réglages", "key-round"); return; }
  openSheet(sheetHead("Plus de mots", `<button class="btn btn-ghost" id="gen-go" type="button" style="font-weight:700">Créer</button>`) +
    `<label class="field" for="gen-theme">Thème</label><input id="gen-theme" maxlength="40" autocomplete="off" placeholder="ex. Cuisine, Football, Business…">
     <div class="chips wrap" style="margin-top:12px">${THEMES.map((t) => `<button class="chip chip-muted" type="button" data-theme="${t}">${t}</button>`).join("")}</div>
     <p class="note">L'IA crée 10 mots de niveau intermédiaire, avec une phrase d'exemple. Ils arrivent dans tes révisions.</p>`);
  $$("[data-theme]").forEach((b) => (b.onclick = () => { $("#gen-theme").value = b.dataset.theme; }));
  $("#gen-go").onclick = generate;
};
async function generate() {
  const theme = clean($("#gen-theme").value, 40), btn = $("#gen-go");
  if (!theme) return toast("Choisis un thème", "info");
  btn.disabled = true; btn.innerHTML = ic("loader-circle", "spin"); icons();
  try {
    const avoid = knownWords().map((w) => w.en).slice(-200).join(", ");
    const r = await askGemini("Tu crées du vocabulaire anglais pour un francophone de niveau intermédiaire (B1-B2).",
      [{ role: "user", parts: [{ text: `Donne 10 mots ou expressions anglais utiles sur le thème « ${theme} », pas trop basiques. Évite ceux-ci : ${avoid}. ` +
        "'fr' = traduction française courte. 'exemple' = une phrase courte et naturelle en anglais qui contient le mot EXACTEMENT sous la même forme." }] }], SCHEMA, 0.9);
    const cat = theme.charAt(0).toUpperCase() + theme.slice(1);
    const n = (Array.isArray(r?.mots) ? r.mots : []).slice(0, 12).filter((w) => addWord(w?.en, w?.fr, w?.exemple, cat)).length;
    closeSheet(); if (n) showCategory("mine");
    toast(n ? `${n} mot${n > 1 ? "s" : ""} ajouté${n > 1 ? "s" : ""}` : "Aucun mot nouveau trouvé", n ? "sparkles" : "info");
  } catch (e) { toast(e.userMessage || "Erreur inattendue", "triangle-alert"); btn.disabled = false; btn.textContent = "Créer"; }
}
