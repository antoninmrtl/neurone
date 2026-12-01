// Matière « Anglais » : le parcours complet. Une future matière (culture générale…) = un fichier du même format.
// Chaque niveau a sa première unité ouverte : on peut revoir les bases et avancer en B1 en parallèle.
import { A2 } from "./english-a2.js";
import { B1 } from "./english-b1.js";
import { B2 } from "./english-b2.js";

export const ENGLISH = {
  name: "Anglais",
  levels: [
    { id: "A2", title: "Niveau A2 · Les bases", units: A2 },
    { id: "B1", title: "Niveau B1 · Intermédiaire", units: B1 },
    { id: "B2", title: "Niveau B2 · Avancé", units: B2 },
  ],
};
