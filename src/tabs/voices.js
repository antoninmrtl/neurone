// Feuille « Voix anglaise » (Réglages) : écouter les voix de l'iPhone et en choisir une.
// Interface : openVoicePicker(onChange).
import { $$, esc, ic, openSheet, sheetHead } from "../core/ui.js";
import { state, save } from "../core/store.js";
import { englishVoices, currentVoice, voiceLabel, speak, onVoicesReady } from "../core/speech.js";

const SAMPLE = "Hi! I'm your English voice. Let's learn something new today.";
let onChangeCb = () => {}, open = false;

function render() {
  const list = englishVoices(), cur = currentVoice(), premium = list.some((v) => /premium/i.test(v.name + v.voiceURI));
  openSheet(sheetHead("Voix") + `
    ${premium ? "" : `<div class="group voice-tip"><b>Pour une voix bien plus naturelle (gratuit)</b>
      <ol class="rule"><li>Ouvre l'app <b>Réglages</b> de l'iPhone, puis <b>Accessibilité</b>.</li>
      <li><b>Contenu énoncé</b> → <b>Voix</b> → <b>Anglais</b>.</li>
      <li>Choisis <b>Ava</b> ou <b>Zoe</b> (américain) ou <b>Serena</b> (britannique), puis la version <b>Premium</b> : touche le nuage pour la télécharger.</li>
      <li>Reviens ici : elle apparaît en tête de liste.</li></ol></div>`}
    <div class="group list plain">${list.length ? list.map((v) => { const l = voiceLabel(v), on = cur && v.voiceURI === cur.voiceURI;
      return `<button class="list-row voice${on ? " on" : ""}" type="button" data-voice="${esc(v.voiceURI)}">
        <span class="grow"><div class="t">${esc(l.name)}</div><div class="s">${esc(l.detail)}</div></span>${on ? ic("check", "voice-check") : ic("play", "voice-play")}</button>`; }).join("")
      : `<div class="list-row"><span class="grow muted">Aucune voix anglaise trouvée sur cet appareil.</span></div>`}</div>`);
  $$("#sheet [data-voice]").forEach((b) => (b.onclick = () => {
    state.settings.voice = b.dataset.voice; save(); render(); onChangeCb(); speak(SAMPLE, false, b.dataset.voice);
  }));
}

export function openVoicePicker(onChange) { onChangeCb = onChange; open = true; render(); }
// La liste des voix arrive parfois après l'ouverture (iOS) : on redessine si la feuille est ouverte
onVoicesReady(() => { if (open && !document.querySelector("#sheet").classList.contains("hidden") && document.querySelector("#sheet [data-voice], #sheet .voice-tip")) render(); });
