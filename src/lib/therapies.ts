import type { CollectionEntry } from "astro:content";

type Therapie = CollectionEntry<"therapies">;

// Description pour Google : texte de référencement (ou accroche), puis durée et tarif,
// repris des champs de la fiche pour ne pas les écrire deux fois.
export function descriptionTherapie({ data }: Therapie): string {
  const texte = data.seoDescription ?? data.excerpt;
  const infos = [data.duration, data.price].filter(Boolean).join(", ");
  if (!infos) return texte;
  return `${texte} ${data.schedule ? "Cours" : "Séance"} : ${infos}.`;
}

export function trierTherapies(therapies: Therapie[]): Therapie[] {
  return therapies
    .filter((therapie) => !therapie.data.draft)
    .toSorted((a, b) => a.data.order - b.data.order);
}

// Thérapies proposées en cours collectif à horaires fixes (champ `schedule`).
// Elles ont leur propre encart : les listes de thérapies individuelles les excluent.
export function coursCollectifs(therapies: Therapie[]): Therapie[] {
  return therapies.filter((therapie) => therapie.data.schedule);
}

export function therapiesIndividuelles(therapies: Therapie[]): Therapie[] {
  return therapies.filter((therapie) => !therapie.data.schedule);
}

type Therapeute = CollectionEntry<"therapeutes">;

const JOURS = [
  "lundi",
  "mardi",
  "mercredi",
  "jeudi",
  "vendredi",
  "samedi",
  "dimanche",
];

// « 10h45 » → 645 minutes, pour trier les créneaux d'un même jour.
function minutes(time: string): number {
  const [heures, mins] = time.split("h");
  return Number(heures) * 60 + Number(mins || 0);
}

// Fiche du ou de la thérapeute d'un créneau. La référence est déjà vérifiée au build ;
// l'erreur ne sert qu'à TypeScript.
function trouverTherapeute(id: string, therapeutes: Therapeute[]): Therapeute {
  const therapeute = therapeutes.find((t) => t.id === id);
  if (!therapeute) throw new Error(`Thérapeute introuvable : ${id}`);
  return therapeute;
}

// Une séance du planning : un cours, un jour, une heure, une personne.
export type Seance = {
  jour: string;
  heure: string;
  therapie: Therapie;
  therapeute: Therapeute;
};

// Toutes les séances des cours collectifs, triées par jour puis par heure. Filtres facultatifs :
// un seul cours (fiche du cours) ou une seule personne (sa page).
export function seances(
  therapies: Therapie[],
  therapeutes: Therapeute[],
  filtre: { therapie?: string; therapeute?: string } = {},
): Seance[] {
  return therapies
    .filter(({ id }) => !filtre.therapie || id === filtre.therapie)
    .flatMap((therapie) =>
      (therapie.data.schedule ?? []).flatMap(({ teacher, slots }) =>
        slots.map(({ day, time }) => ({
          jour: day,
          heure: time,
          therapie,
          therapeute: trouverTherapeute(teacher.id, therapeutes),
        })),
      ),
    )
    .filter(
      ({ therapeute }) =>
        !filtre.therapeute || therapeute.id === filtre.therapeute,
    )
    .toSorted(
      (a, b) =>
        JOURS.indexOf(a.jour) - JOURS.indexOf(b.jour) ||
        minutes(a.heure) - minutes(b.heure),
    );
}

// Séances regroupées par jour (déjà triées), pour une ligne par jour.
export function seancesParJour(
  liste: Seance[],
): { jour: string; seances: Seance[] }[] {
  const jours = [...new Set(liste.map(({ jour }) => jour))];
  return jours.map((jour) => ({
    jour,
    seances: liste.filter((seance) => seance.jour === jour),
  }));
}

// « Karine et Cassandra » : prénoms des thérapeutes qui proposent ces thérapies (champ `therapies`
// de leur fiche), dans l'ordre de l'équipe.
export function avecQui(
  therapies: Therapie[],
  therapeutes: Therapeute[],
): string {
  const prenoms = therapeutes
    .filter(({ data }) =>
      data.therapies.some(({ id }) => therapies.some((t) => t.id === id)),
    )
    .toSorted((a, b) => a.data.order - b.data.order)
    .map(({ data }) => data.name.split(" ")[0]);
  return prenoms.length > 1
    ? `${prenoms.slice(0, -1).join(", ")} et ${prenoms.at(-1)}`
    : prenoms.join("");
}

// Même chose pour chaque thérapie d'une liste : { "yin-yoga": "Karine et Cassandra", … }.
export function avecParTherapie(
  therapies: Therapie[],
  therapeutes: Therapeute[],
): Record<string, string> {
  return Object.fromEntries(
    therapies.map((therapie) => [
      therapie.id,
      avecQui([therapie], therapeutes),
    ]),
  );
}

// Thérapeutes présents dans une liste de séances, dans l'ordre de l'équipe.
export function therapeutesDesSeances(liste: Seance[]): Therapeute[] {
  const parId = new Map(
    liste.map(({ therapeute }) => [therapeute.id, therapeute]),
  );
  return [...parId.values()].toSorted((a, b) => a.data.order - b.data.order);
}

// Tarif commun à tous les cours, s'il y en a un (sinon chaque fiche donne le sien).
export function tarifCommun(cours: Therapie[]): string | undefined {
  const tarifs = new Set(cours.map(({ data }) => data.price));
  const [tarif] = tarifs;
  return tarifs.size === 1 ? tarif : undefined;
}
