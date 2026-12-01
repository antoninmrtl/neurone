// Onglet « Parler » : conversation en anglais avec Gemini, qui corrige chaque message et propose des mots.
import { $, $$, esc, ic, icons, sayBtn, toast } from "../core/ui.js";
import { state, save } from "../core/store.js";
import { askGemini } from "../core/gemini.js";
import { speak } from "../core/speech.js";
import { addWord, hasWord } from "../core/memory.js";
import { clean, wordRe } from "../core/util.js";
import { nextLesson } from "../core/course.js";

const TOPICS = [
  ["sun", "Ma journée", "Let's talk about my day."],
  ["plane", "Voyages", "Let's talk about travelling."],
  ["briefcase", "Mon travail", "Let's talk about work."],
  ["utensils", "Au restaurant", "Let's do a role-play: you are a waiter in a London restaurant and I'm the customer. Start, please."],
  ["clapperboard", "Films et séries", "Let's talk about films and TV series."],
  ["user-round", "Entretien d'embauche", "Let's do a role-play: you interview me for a job. Ask me the first question."],
];
const PROMPT = "Tu es Neurone, un partenaire de conversation en anglais chaleureux et encourageant, pour un francophone de niveau intermédiaire (B1-B2). " +
  "Dans 'reponse' : réponds EN ANGLAIS simple et naturel, 1 à 3 phrases courtes, et termine le plus souvent par une question pour relancer. Si on te demande un jeu de rôle, joue-le. " +
  "Dans 'corrections' : liste les vraies fautes du DERNIER message de l'utilisateur (grammaire, vocabulaire, tournure pas naturelle). 'faux' = l'extrait exact, 'correct' = la version corrigée, " +
  "'pourquoi' = explication très courte en français. Ignore la ponctuation et les majuscules. Liste vide si le message est correct. " +
  "Si l'utilisateur écrit en français, mets dans 'corrections' comment le dire en anglais. " +
  "Dans 'mots' : 0 à 2 mots ou expressions utiles de niveau B1-B2 tirés de ta réponse, avec leur traduction française.";
const SCHEMA = { type: "OBJECT", properties: {
  reponse: { type: "STRING" },
  corrections: { type: "ARRAY", items: { type: "OBJECT", properties: { faux: { type: "STRING" }, correct: { type: "STRING" }, pourquoi: { type: "STRING" } }, required: ["faux", "correct", "pourquoi"] } },
  mots: { type: "ARRAY", items: { type: "OBJECT", properties: { en: { type: "STRING" }, fr: { type: "STRING" } }, required: ["en", "fr"] } },
}, required: ["reponse", "corrections", "mots"] };
let waiting = false;

const fixHtml = (corr) => corr.length
  ? `<div class="fix"><div class="fix-t">${ic("pencil-line")}Correction</div>${corr.map((c) => `<p><s>${esc(c.faux)}</s> → <ins>${esc(c.correct)}</ins><em>${esc(c.pourquoi)}</em></p>`).join("")}</div>`
  : `<div class="fix good"><div class="fix-t">${ic("circle-check")}Aucune faute</div></div>`;
const wordsHtml = (m, i) => `<div class="newwords">${m.mots.map((w, j) => { const have = hasWord(w.en);
  return `<button class="chip" type="button" data-add="${i}:${j}"${have ? " disabled" : ""}>${ic(have ? "check" : "plus")}${esc(w.en)} · ${esc(w.fr)}</button>`; }).join("")}</div>`;

export function renderTalk() {
  const hasKey = !!state.settings.geminiKey, empty = !state.chat.length;
  $("#talk-nokey").classList.toggle("hidden", hasKey);
  $("#talk-empty").classList.toggle("hidden", !hasKey || !empty || waiting);
  $("#composer").classList.toggle("hidden", !hasKey);
  $("#new-chat").classList.toggle("hidden", empty);
  const n = nextLesson(), topics = n ? [[n.unit.icon, `Unité ${n.info.number} : ${n.unit.title}`, n.unit.talk], ...TOPICS] : TOPICS;
  $("#topics").innerHTML = topics.map(([icon, l], i) => `<button class="chip" type="button" data-topic="${i}">${ic(icon)}${esc(l)}</button>`).join("");
  $$("#topics [data-topic]").forEach((b) => (b.onclick = () => send(topics[b.dataset.topic][2], true)));
  $("#new-chat").disabled = waiting;
  $("#chat").innerHTML = state.chat.map((m, i) => m.role === "user"
    ? `<div class="bubble me">${esc(m.text)}</div>` + (state.chat[i + 1] && !m.topic ? fixHtml(state.chat[i + 1].corr || []) : "")
    : `<div class="bubble ai">${sayBtn(m.text)}${esc(m.text)}</div>` + (m.mots?.length ? wordsHtml(m, i) : "")).join("")
    + (waiting ? `<div class="bubble ai wait">${ic("loader-circle", "spin")}Neurone écrit…</div>` : "");
  $$("#chat [data-add]").forEach((b) => (b.onclick = () => {
    const [i, j] = b.dataset.add.split(":").map(Number), m = state.chat[i], w = m.mots[j];
    const sentence = (m.text.match(/[^.!?]+[.!?]?/g) || []).find((s) => wordRe(w.en).test(s)) || "";
    if (addWord(w.en, w.fr, sentence.trim(), "Conversation")) toast(`« ${w.en} » ajouté à tes mots`);
    renderTalk();
  }));
  icons();
}
const toBottom = () => window.scrollTo(0, document.body.scrollHeight);

/** Lance une conversation sur un sujet donné (depuis une unité du parcours). */
export function startTalk(prompt) { if (state.settings.geminiKey) send(prompt, true); }

async function send(text, topic = false) {
  text = clean(text, 600);
  if (!text || waiting) return;
  state.chat.push({ role: "user", text, topic: topic || undefined });
  waiting = true; save(); renderTalk(); toBottom();
  try {
    const history = state.chat.slice(-12).map((m) => ({ role: m.role === "ai" ? "model" : "user", parts: [{ text: m.text }] }));
    const r = await askGemini(PROMPT, history, SCHEMA);
    const list = (x, n) => (Array.isArray(x) ? x : []).slice(0, n);
    state.chat.push({ role: "ai", text: clean(r?.reponse, 1200) || "Sorry, could you say that again?",
      corr: topic ? [] : list(r?.corrections, 5).map((c) => ({ faux: clean(c?.faux, 200), correct: clean(c?.correct, 200), pourquoi: clean(c?.pourquoi, 240) })).filter((c) => c.faux && c.correct),
      mots: list(r?.mots, 2).map((w) => ({ en: clean(w?.en, 40), fr: clean(w?.fr, 60) })).filter((w) => w.en && w.fr) });
    state.chat = state.chat.slice(-60);
    if (state.settings.autoSpeak) speak(state.chat.at(-1).text);
  } catch (e) {
    state.chat.pop(); if (!topic && !msg.value.trim()) { msg.value = text; autosize(); }
    toast(e.userMessage || "Erreur inattendue. Réessaie.", "triangle-alert");
  }
  waiting = false; save(); renderTalk(); toBottom();
}

const msg = $("#msg");
const autosize = () => { msg.style.height = "auto"; msg.style.height = Math.min(140, msg.scrollHeight) + "px"; };
msg.oninput = autosize;
msg.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#composer").requestSubmit(); } };
$("#composer").onsubmit = (e) => { e.preventDefault(); const t = msg.value; if (!t.trim()) return; msg.value = ""; autosize(); send(t); };
$("#new-chat").onclick = () => {
  if (waiting) return;
  const old = state.chat; state.chat = []; save(); renderTalk();
  toast("Nouvelle conversation", "square-pen", () => { state.chat = old; save(); renderTalk(); });
};
