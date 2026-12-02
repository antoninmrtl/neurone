// Stockage de l'app sur le téléphone (localStorage).
// Interface : state, save(), exportBackup(), importBackup(file), resetAll().
import { clean, today } from "./util.js";

const KEY = "neurone-v1";
const defaults = () => ({
  v: 2, progress: {}, course: {}, exams: {}, lastUnit: "", custom: [], removed: [], days: {}, chat: [], best: 0,
  settings: { accent: "en-US", voice: "", slow: false, autoSpeak: true, sounds: true, haptics: true, geminiKey: "" },
});

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && typeof s === "object" && s.v === 2) { // forme vérifiée : un stockage abîmé ne bloque pas l'app
      const d = defaults(), obj = (x) => (x && typeof x === "object" && !Array.isArray(x) ? x : {}), arr = (x) => (Array.isArray(x) ? x : []);
      return { ...d, progress: obj(s.progress), course: obj(s.course), exams: obj(s.exams), lastUnit: String(s.lastUnit || ""), custom: arr(s.custom), removed: arr(s.removed), days: obj(s.days),
        chat: arr(s.chat), best: +s.best || 0, settings: { ...d.settings, ...obj(s.settings) } };
    }
  } catch {}
  return defaults();
}

export let state = load();

/** Enregistre ; renvoie false si la mémoire est pleine. */
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}

/** Télécharge une sauvegarde JSON (jamais la clé API). */
export function exportBackup() {
  const data = { ...state, settings: { ...state.settings, geminiKey: "" }, app: "neurone", exported: new Date().toISOString() };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
  a.download = `neurone-${today()}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/** Remplace les données par celles d'un fichier, après les avoir toutes vérifiées. Lève une erreur si le fichier est invalide. */
export async function importBackup(file) {
  if (file.size > 5e6) throw new Error("trop gros");
  const d = JSON.parse(await file.text());
  if (!d || d.app !== "neurone" || d.v !== 2) throw new Error("pas une sauvegarde Neurone");
  const s = defaults(), isDate = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x) && !isNaN(new Date(x)), int = (v, a, b) => Math.max(a, Math.min(b, Math.round(+v || 0)));
  const list = (x, n) => (Array.isArray(x) ? x : []).slice(-n);
  for (const [id, p] of Object.entries(d.progress || {}).slice(0, 5000)) {
    if (!/^[wc]:/.test(id) || id.length > 80 || !p || !isDate(p.due)) continue;
    s.progress[id] = { lvl: int(p.lvl, 0, 6), due: p.due, ok: int(p.ok, 0, 1e5), ko: int(p.ko, 0, 1e5), miss: int(p.miss, 0, 5), last: isDate(p.last) ? p.last : undefined };
  }
  s.custom = list(d.custom, 3000).filter((w) => w && /^c:[a-z0-9]{1,20}$/.test(w.id))
    .map((w) => ({ id: w.id, en: clean(w.en, 60), fr: clean(w.fr, 80), ex: clean(w.ex, 200), cat: clean(w.cat, 24) || "Mes mots" })).filter((w) => w.en && w.fr);
  s.removed = list(d.removed, 1000).filter((x) => typeof x === "string" && x.length < 80);
  for (const [k, v] of Object.entries(d.days || {}).slice(-2000))
    if (isDate(k) && v) s.days[k] = { sessions: int(v.sessions, 0, 999), answers: int(v.answers, 0, 1e4), correct: int(v.correct, 0, 1e4) };
  s.chat = list(d.chat, 60).filter((m) => m && (m.role === "user" || m.role === "ai")).map((m) => ({
    role: m.role, text: clean(m.text, 1200), topic: m.topic ? true : undefined,
    corr: list(m.corr, 5).map((c) => ({ faux: clean(c?.faux, 200), correct: clean(c?.correct, 200), pourquoi: clean(c?.pourquoi, 240) })),
    mots: list(m.mots, 2).map((w) => ({ en: clean(w?.en, 40), fr: clean(w?.fr, 60) })),
  }));
  for (const [id, st] of Object.entries(d.course || {}))
    if (/^[a-z]{2}\d{1,3}$/.test(id) && Array.isArray(st)) s.course[id] = [0, 1, 2, 3].map((k) => int(st[k], 0, 3));
  s.lastUnit = /^[a-z]{2}\d{1,3}$/.test(d.lastUnit) ? d.lastUnit : "";
  for (const [lv, pct] of Object.entries(d.exams || {})) if (/^[A-C][12]$/.test(lv)) s.exams[lv] = int(pct, 0, 100);
  s.best = int(d.best, 0, 1e5);
  const ds = d.settings || {};
  s.settings = { accent: ds.accent === "en-GB" ? "en-GB" : "en-US", voice: clean(ds.voice, 200), sounds: ds.sounds !== false, haptics: ds.haptics !== false,
    slow: !!ds.slow, autoSpeak: ds.autoSpeak !== false, geminiKey: state.settings.geminiKey };
  state = s; save();
}

/** Remet tout à zéro, sauf la clé Gemini. */
export function resetAll() {
  const key = state.settings.geminiKey;
  state = defaults(); state.settings.geminiKey = key; save();
}
