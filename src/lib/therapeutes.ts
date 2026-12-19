import type { CollectionEntry } from "astro:content";

type Therapeute = CollectionEntry<"therapeutes">;

export function trierTherapeutes(therapeutes: Therapeute[]): Therapeute[] {
  return therapeutes.toSorted((a, b) => a.data.order - b.data.order);
}

// Adresse de sa page : un seul endroit si la route change.
export function lienTherapeute({ id }: Therapeute): string {
  return `/equipe/${id}/`;
}
