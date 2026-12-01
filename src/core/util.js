// Petits outils purs (dates, texte, hasard), sans dépendance.
const pad = (n) => String(n).padStart(2, "0");
export const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => dateKey();
export const addDays = (key, n) => { const [y, m, d] = key.split("-").map(Number); return dateKey(new Date(y, m - 1, d + n)); };
export const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);

export const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const plural = (n, word, many = word + "s") => `${n} ${n > 1 ? many : word}`;

/** Texte borné et nettoyé (pour tout ce qui vient de l'IA ou d'un import). */
export const clean = (s, max) => String(s ?? "").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
/** Forme comparable : minuscules, sans accents ni ponctuation, sans « to » devant un verbe. */
export const norm = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’‘]/g, "'")
  .replace(/[^a-z0-9' ]/g, " ").replace(/\s+/g, " ").trim().replace(/^to /, "");
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Trouve le mot entier dans une phrase (groupe 1 : caractère avant, groupe 2 : le mot). */
export const wordRe = (w) => new RegExp(`(^|[^a-z'])(${reEsc(w)})(?=$|[^a-z])`, "i");

/** Distance d'édition : 1 = une lettre en trop, en moins ou différente. */
export function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
