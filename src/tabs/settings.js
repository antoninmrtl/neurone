// Onglet « Réglages » : rythme, voix, apparence, clé Gemini, sauvegarde.
import { $, $$, toast, refresh } from "../core/ui.js";
import { state, save, exportBackup, importBackup, resetAll } from "../core/store.js";
import { speak } from "../core/speech.js";
import { words } from "../core/memory.js";

const VERSION = "1.0";
const LOOK_KEY = "neurone-appearance"; // lue aussi par le petit script du <head> (évite un flash blanc)

const setSeg = (id, v) => $$(`#${id} button`).forEach((b) => b.classList.toggle("on", b.dataset.v === String(v)));
const onSeg = (id, fn) => $$(`#${id} button`).forEach((b) => (b.onclick = () => { fn(b.dataset.v); renderSettings(); }));

export function renderSettings() {
  setSeg("seg-new", state.settings.newPerDay); setSeg("seg-accent", state.settings.accent);
  setSeg("seg-look", localStorage.getItem(LOOK_KEY) || "auto");
  $("#set-slow").checked = state.settings.slow; $("#set-auto").checked = state.settings.autoSpeak;
  $("#gemini-key").value = state.settings.geminiKey ? "••••••••••••" : "";
  $("#version").textContent = `Neurone ${VERSION} · ${words().length} mots · données gardées sur ce téléphone`;
}

onSeg("seg-new", (v) => { state.settings.newPerDay = +v; save(); });
onSeg("seg-accent", (v) => { state.settings.accent = v; save(); speak("Hello! How are you today?"); });
onSeg("seg-look", (v) => { localStorage.setItem(LOOK_KEY, v); applyLook(); });
$("#set-slow").onchange = (e) => { state.settings.slow = e.target.checked; save(); };
$("#set-auto").onchange = (e) => { state.settings.autoSpeak = e.target.checked; save(); };
$("#test-voice").onclick = () => speak("Hello! Let's learn some English today.");

/** Applique Auto / Clair / Sombre. */
export function applyLook() {
  const a = localStorage.getItem(LOOK_KEY) || "auto";
  const dark = a === "dark" || (a === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  if (dark) document.documentElement.dataset.dark = "1"; else delete document.documentElement.dataset.dark;
  $('meta[name="theme-color"]').content = dark ? "#000000" : "#f2f2f7";
}
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", applyLook);

// Clé Gemini : seulement sur l'appareil, masquée à l'affichage, jamais exportée
$("#gemini-key").onfocus = (e) => { if (e.target.value.startsWith("•")) e.target.value = ""; };
$("#save-key").onclick = () => {
  const k = $("#gemini-key").value.trim();
  if (!k || k.startsWith("•")) return toast("Colle ta clé dans le champ", "info");
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(k)) return toast("Cette clé ne ressemble pas à une clé Gemini", "triangle-alert");
  state.settings.geminiKey = k; save(); renderSettings(); toast("Clé enregistrée", "key-round");
};
$("#clear-key").onclick = () => { state.settings.geminiKey = ""; save(); renderSettings(); toast("Clé effacée", "trash-2"); };

$("#export").onclick = exportBackup;
$("#import").onclick = () => $("#import-file").click();
$("#import-file").onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try { await importBackup(f); refresh(); toast("Sauvegarde importée"); }
  catch { toast("Ce fichier n'est pas une sauvegarde Neurone", "triangle-alert"); }
};
$("#reset").onclick = () => {
  if (!confirm("Tout effacer ? Ta progression, tes mots et la conversation seront supprimés (la clé Gemini est gardée).")) return;
  resetAll(); refresh(); toast("Tout est remis à zéro", "trash-2");
};
