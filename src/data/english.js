// Matière « Anglais » : le parcours complet. Une future matière (culture générale…) = un fichier du même format.
import { B1 } from "./english-b1.js";
import { B2 } from "./english-b2.js";

export const ENGLISH = {
  name: "Anglais",
  levels: [
    { id: "B1", title: "Niveau B1 · Intermédiaire", units: B1 },
    { id: "B2", title: "Niveau B2 · Avancé", units: B2 },
  ],
};
