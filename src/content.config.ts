import { defineCollection, reference, type SchemaContext } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const photo = (image: SchemaContext["image"]) =>
  z.object({
    src: image(),
    alt: z.string(),
  });

// Doit rester d'accord avec les icônes déclarées dans components/UI/Icone.astro.
const iconeTherapie = z.enum([
  "feuille",
  "pied",
  "yoga",
  "massage",
  "esprit",
  "horloge",
]);

const therapies = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/therapies" }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      excerpt: z.string(),
      // Référencement (facultatif) : titre de l'onglet et texte affiché sous le lien dans
      // Google. Sans eux, la page reprend `title` et `excerpt`. Durée et tarif sont ajoutés
      // automatiquement à la description (src/lib/therapies.ts).
      seoTitle: z.string().optional(),
      seoDescription: z.string().optional(),
      icon: iconeTherapie,
      // Obligatoire : affichée à côté du tarif partout (cartes, fiche).
      duration: z.string(),
      price: z.string().optional(),
      secondPrice: z.string().optional(),
      pack: z.string().optional(),
      // Cours collectif à horaires fixes : créneaux regroupés par thérapeute, car chacun et
      // chacune prend ses inscriptions à sa façon (champ `booking` de sa fiche).
      // Lu par `seances()` (lib/therapies.ts) : page Planning, fiche du cours, page du ou de la thérapeute.
      schedule: z
        .array(
          z.object({
            teacher: reference("therapeutes"),
            // Un créneau = un jour et une heure (« 10h45 », « 12h ») : le planning les trie.
            slots: z
              .array(
                z.object({
                  day: z.enum([
                    "lundi",
                    "mardi",
                    "mercredi",
                    "jeudi",
                    "vendredi",
                    "samedi",
                    "dimanche",
                  ]),
                  time: z
                    .string()
                    .regex(
                      /^\d{1,2}h(\d{2})?$/,
                      "Heure au format 10h45 ou 12h",
                    ),
                }),
              )
              .min(1),
          }),
        )
        .min(1)
        .optional(),
      image: photo(image).optional(),
      order: z.number().default(0),
      draft: z.boolean().default(false),
    }),
});

const actualites = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/actualites" }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      excerpt: z.string(),
      category: z.enum(["evenement", "conference", "partenaire", "cours"]),
      date: z.coerce.date().optional(),
      endDate: z.coerce.date().optional(),
      location: z.string().optional(),
      image: photo(image),
      // Affiche avec du texte dans l'image : affichée en entier, jamais recadrée.
      poster: z.boolean().default(false),
      externalUrl: z.url().optional(),
      ctaLabel: z.string().optional(),
      // Ordre des actualités permanentes (sans date), du plus petit au plus grand.
      // Les actualités datées sont triées par date, ce champ ne les concerne pas.
      order: z.number().default(0),
      draft: z.boolean().default(false),
    }),
});

// Le texte de présentation est le corps du fichier Markdown.
const therapeutes = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/therapeutes" }),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      role: z.string(),
      // Une phrase : sous le nom sur sa page, et texte de référencement (Google).
      excerpt: z.string(),
      // `false` : pas de page à son nom, seulement sa carte dans l'équipe, qui mène alors à son
      // premier lien (`links`), ou nulle part s'il n'y en a pas.
      page: z.boolean().default(true),
      // Titre de l'onglet et de Google. Sans lui : « Nom, rôle à Millas ».
      seoTitle: z.string().optional(),
      // Phrase de la thérapeute. Celle de Karine est aussi la phrase du héro de l'accueil.
      citation: z.string().optional(),
      // Blocs de sa page, dans l'ordre voulu (composants src/components/Equipe/Bloc*.astro).
      // Sans `sections` : présentation, accompagnements, prise de rendez-vous.
      sections: z
        .array(
          z.discriminatedUnion("type", [
            // Grande photo, avec la citation posée dessus.
            z.object({ type: z.literal("ouverture"), photo: photo(image) }),
            // Deux photos côte à côte, la citation posée sur la seconde.
            z.object({
              type: z.literal("photos"),
              photos: z.array(photo(image)).min(1).max(2),
            }),
            // Corps du Markdown, avec le portrait en galet.
            z.object({ type: z.literal("presentation"), title: z.string() }),
            // Ses thérapies (champ `therapies`). `cartes` : avec ses créneaux de cours ;
            // `colonnes` : présentation légère, icône, nom et accroche.
            z.object({
              type: z.literal("pratiques"),
              title: z.string(),
              text: z.string().optional(),
              variant: z.enum(["cartes", "colonnes"]).default("cartes"),
            }),
            // Ses cours collectifs : tarif, créneaux et inscription, une carte par cours.
            z.object({
              type: z.literal("creneaux"),
              title: z.string(),
              text: z.string().optional(),
            }),
            z.object({
              type: z.literal("parcours"),
              title: z.string(),
              items: z.array(z.string()).min(1),
            }),
            // Prise de rendez-vous : lien `booking.url` s'il existe, sinon téléphone du centre.
            z.object({
              type: z.literal("appel"),
              title: z.string(),
              text: z.string().optional(),
            }),
            // Mot de la fin, sur fond de photo. Un paragraphe par ligne.
            z.object({
              type: z.literal("mot"),
              title: z.string(),
              text: z.array(z.string()).min(1),
              signature: z.string().optional(),
            }),
          ]),
        )
        .optional(),
      photo: photo(image).optional(),
      therapies: z.array(reference("therapies")).default([]),
      // Site personnel, réseaux sociaux : affichés sur sa page (/equipe/<id>/).
      links: z.array(z.object({ label: z.string(), url: z.url() })).default([]),
      // Inscription aux cours collectifs. Sans `url` : téléphone du centre
      // (src/data/coordonnees.ts). Avec `url` : lien propre au ou à la thérapeute (Instagram…).
      booking: z
        .object({
          url: z.url().optional(),
          // Texte du lien, obligatoire avec `url` (« Instagram (@cassanayoga) »).
          label: z.string().optional(),
          // Condition ajoutée à la phrase (« jusqu'à la veille »).
          condition: z.string().optional(),
        })
        .refine((booking) => !booking.url || booking.label, {
          message: "`label` est obligatoire quand `url` est renseignée",
        })
        .optional(),
      order: z.number().default(0),
    }),
});

// Pages éditoriales (pages légales) : en-tête dans le frontmatter, texte dans le corps.
const pages = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/pages" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    updated: z.coerce.date().optional(),
  }),
});

export const collections = { therapies, actualites, therapeutes, pages };
