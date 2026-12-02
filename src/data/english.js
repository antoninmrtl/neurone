// Matière « Anglais » : le parcours complet. Une future matière (culture générale…) = un fichier du même format.
// Chaque niveau a sa première unité ouverte : on peut revoir les bases et avancer en B1 en parallèle.
import { A2 } from "./english-a2.js";
import { A2_VERBS } from "./english-a2-verbs.js";
import { A2_AUX } from "./english-a2-aux.js";
import { B1 } from "./english-b1.js";
import { B2 } from "./english-b2.js";

// Ordre des bases : les verbes arrivent au moment où on en a besoin
const A2_ORDER = ["en13", "en26", "en14", "en19", "en15", "en16", "en20", "en21", "en22", "en23", "en24", "en25", "en17", "en18"];
const a2 = [...A2, ...A2_VERBS, ...A2_AUX];

export const ENGLISH = {
  name: "Anglais",
  levels: [
    { id: "A2", title: "Niveau A2 · Les bases", units: A2_ORDER.map((id) => a2.find((u) => u.id === id)) },
    { id: "B1", title: "Niveau B1 · Intermédiaire", units: B1 },
    { id: "B2", title: "Niveau B2 · Avancé", units: B2 },
  ],
};
