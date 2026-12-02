// Bruitages synthétisés (Web Audio : aucun fichier à télécharger) et petite vibration.
// Interface : feedback(kind) avec kind = "ok" | "ko" | "done".
import { state } from "./store.js";

let ctx = null;
/** Une note douce : montée rapide, puis extinction. */
function note(freq, at, dur, type = "sine", vol = 0.16) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.05);
}
const SOUNDS = {
  ok: () => { note(880, 0, 0.14); note(1318.5, 0.07, 0.28); note(2637, 0.07, 0.18, "sine", 0.03); }, // deux notes qui montent
  ko: () => { note(233, 0, 0.16, "triangle", 0.2); note(185, 0.09, 0.26, "triangle", 0.18); },     // deux notes graves qui descendent
  done: () => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => note(f, i * 0.09, 0.35, "sine", 0.13)), // petit arpège
};

// Vibration : Android via navigator.vibrate ; iPhone (iOS 18+) via un interrupteur caché, qui fait vibrer quand on le touche
let iosSwitch = null;
function haptic(kind) {
  if (navigator.vibrate) return navigator.vibrate(kind === "ko" ? [30, 60, 30] : 15);
  if (!iosSwitch) {
    iosSwitch = document.createElement("label");
    iosSwitch.setAttribute("aria-hidden", "true");
    iosSwitch.style.cssText = "position:fixed;left:-99px;top:0;width:1px;height:1px;overflow:hidden;opacity:0";
    iosSwitch.innerHTML = '<input type="checkbox" switch tabindex="-1">';
    document.body.append(iosSwitch);
  }
  iosSwitch.click();
  if (kind === "ko") setTimeout(() => iosSwitch.click(), 90);
}

export function feedback(kind) {
  if (state.settings.sounds) {
    try {
      ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === "suspended") ctx.resume();
      SOUNDS[kind]?.();
    } catch {}
  }
  if (state.settings.haptics && kind !== "done") try { haptic(kind); } catch {}
}
