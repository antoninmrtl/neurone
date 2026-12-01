// Appel à Gemini (clé gratuite stockée sur le téléphone, jamais dans le code).
// Interface : askGemini(system, contents, schema, temperature) → objet JSON ; erreur avec .userMessage lisible.
import { state } from "./store.js";

const MODELS = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"]; // bascule si un modèle est saturé
const BUSY = [404, 429, 500, 503, 504];
const fail = (m) => Object.assign(new Error(m), { userMessage: m });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

export async function askGemini(system, contents, schema, temperature = 0.7) {
  const key = state.settings.geminiKey;
  if (!key) throw fail("Ajoute ta clé Gemini dans Réglages.");
  let last;
  for (const [n, model] of [...MODELS, ...MODELS].entries()) {
    if (n === MODELS.length) await pause(2500); // tous saturés : on souffle avant un 2e tour
    let res;
    try {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        referrerPolicy: "strict-origin", credentials: "omit", cache: "no-store",
        body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents,
          generationConfig: { responseMimeType: "application/json", responseSchema: schema, temperature } }),
      });
    } catch { throw fail("Pas de connexion internet."); }
    if (BUSY.includes(res.status)) {
      last = fail(res.status === 429 ? "Limite gratuite de Gemini atteinte. Réessaie dans une minute." : "Gemini est très demandé. Réessaie dans une minute.");
      continue;
    }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const m = String(body?.error?.message || "");
      if ((res.status === 400 && /api key/i.test(m)) || res.status === 401 || res.status === 403) throw fail("Clé Gemini refusée. Vérifie-la dans Réglages.");
      throw fail(`Erreur Gemini ${res.status}${m ? " : " + m.replace(/\s+/g, " ").slice(0, 140) : ""}`);
    }
    const text = (body?.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("");
    try { return JSON.parse(text); } catch { throw fail("Réponse de Gemini illisible. Réessaie."); }
  }
  throw last;
}
