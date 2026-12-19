import type { CollectionEntry } from "astro:content";

type Therapeute = CollectionEntry<"therapeutes">;

export function trierTherapeutes(therapeutes: Therapeute[]): Therapeute[] {
  return therapeutes.toSorted((a, b) => a.data.order - b.data.order);
}

// Adresse de sa page : un seul endroit si la route change.
// Sans page (`page: false`) : son premier lien (son site, ouvert dans un nouvel onglet), sinon rien.
export function lienTherapeute({
  id,
  data,
}: Therapeute): { href: string; externe: boolean } | undefined {
  if (data.page) return { href: `/equipe/${id}/`, externe: false };
  const [site] = data.links;
  return site && { href: site.url, externe: true };
}

// Réseau social d'un lien, reconnu à son adresse : son icône remplace le texte du lien.
const reseaux = {
  "instagram.com": "instagram",
  "tiktok.com": "tiktok",
  "youtube.com": "youtube",
} as const;

export type Reseau = (typeof reseaux)[keyof typeof reseaux];

export function reseauSocial(url: string): Reseau | undefined {
  const domaine = new URL(url).hostname.replace(/^www\./, "");
  return reseaux[domaine as keyof typeof reseaux]; // domaine inconnu : undefined
}

export type Section = NonNullable<Therapeute["data"]["sections"]>[number];

// Blocs de sa page : ceux de sa fiche, sinon une page simple (présentation si le texte existe,
// accompagnements s'il en a, prise de rendez-vous).
export function sectionsTherapeute(therapeute: Therapeute): Section[] {
  if (therapeute.data.sections) return therapeute.data.sections;
  const sections: Section[] = [];
  if (therapeute.body?.trim())
    sections.push({ type: "presentation", title: "Présentation" });
  if (therapeute.data.therapies.length > 0)
    sections.push({
      type: "pratiques",
      title: "Ses accompagnements",
      variant: "cartes",
    });
  sections.push({ type: "appel", title: "Envie de prendre rendez-vous ?" });
  return sections;
}
