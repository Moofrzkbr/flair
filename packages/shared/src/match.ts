import type { Condition, FilterCriteria } from "./database";

/** Ce que le bot sait d'une annonce au moment de la comparer aux filtres. */
export type MatchInput = {
  title: string;
  description?: string | null;
  brandName?: string | null;
  brandId?: number | null;
  vintedBrandId?: number | null;
  categoryId?: number | null;
  vintedCatalogId?: number | null;
  vintedSizeId?: number | null;
  size?: string | null;
  condition?: Condition | null;
  price: number;
  country?: string | null;
  photoCount?: number;
  sellerRating?: number | null;
  sellerReviews?: number | null;
  misspelled?: boolean;
  margin?: number | null;
  nicheScore?: number | null;
};

/** Minuscules, sans accents, espaces simples : « Très BON » → « tres bon » */
export const normalize = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Une expression passe si tous ses mots sont dans le texte (« veste detroit »). */
const hasPhrase = (text: string, phrase: string) => {
  const words = normalize(phrase).split(" ").filter(Boolean);
  if (words.length === 0) return false;
  const padded = ` ${text} `;
  return words.every((w) => padded.includes(` ${w}`));
};

/**
 * Renvoie true si l'annonce passe le filtre. Un critère absent ne filtre rien.
 * Les critères qui demandent des données pas encore connues (marge, score) bloquent
 * seulement si la donnée existe et est trop basse… sauf la marge : sans prix de marché,
 * un filtre « marge min » ne laisse rien passer (on ne promet pas une marge inconnue).
 */
export function matchesFilter(l: MatchInput, c: FilterCriteria): boolean {
  const text = normalize(`${l.title} ${l.description ?? ""} ${l.brandName ?? ""}`);

  if (c.keywords?.length && !c.keywords.some((k) => hasPhrase(text, k))) return false;
  if (c.exclude?.length && c.exclude.some((k) => hasPhrase(text, k))) return false;

  if (c.brands?.length) {
    const b = normalize(l.brandName ?? "");
    if (!b || !c.brands.some((x) => normalize(x) === b)) return false;
  }
  if (c.brand_ids?.length && (l.brandId == null || !c.brand_ids.includes(l.brandId))) return false;
  if (c.vinted_brand_ids?.length && (l.vintedBrandId == null || !c.vinted_brand_ids.includes(l.vintedBrandId))) return false;
  if (c.category_ids?.length && (l.categoryId == null || !c.category_ids.includes(l.categoryId))) return false;
  if (c.vinted_catalog_ids?.length && (l.vintedCatalogId == null || !c.vinted_catalog_ids.includes(l.vintedCatalogId))) return false;
  if (c.vinted_size_ids?.length && (l.vintedSizeId == null || !c.vinted_size_ids.includes(l.vintedSizeId))) return false;

  if (c.sizes?.length) {
    // « M / 38 / 10 » sur Vinted : on compare chaque morceau
    const parts = (l.size ?? "").toUpperCase().split(/[\s/|,]+/).filter(Boolean);
    if (!c.sizes.some((s) => parts.includes(s.toUpperCase()))) return false;
  }
  if (c.conditions?.length && (!l.condition || !c.conditions.includes(l.condition))) return false;

  if (c.price_min != null && l.price < c.price_min) return false;
  if (c.price_max != null && l.price > c.price_max) return false;
  if (c.countries?.length && l.country && !c.countries.includes(l.country)) return false;
  if (c.min_photos != null && (l.photoCount ?? 0) < c.min_photos) return false;
  if (c.min_rating != null && l.sellerRating != null && l.sellerRating < c.min_rating) return false;
  if (c.min_reviews != null && l.sellerReviews != null && l.sellerReviews < c.min_reviews) return false;
  if (c.misspelled_only && !l.misspelled) return false;
  if (c.min_margin != null && (l.margin == null || l.margin < c.min_margin)) return false;
  if (c.min_score != null && (l.nicheScore == null || l.nicheScore < c.min_score)) return false;
  return true;
}

/** Créneau horaire d'un filtre : { days: [1..7] (lundi=1), from: "08:00", to: "23:00" } */
export function inSchedule(schedule: unknown, now: Date, timeZone = "Europe/Paris"): boolean {
  if (!schedule || typeof schedule !== "object") return true;
  const s = schedule as { days?: number[]; from?: string; to?: string };
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const day = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(get("weekday")) + 1;
  if (s.days?.length && !s.days.includes(day)) return false;
  const hm = `${get("hour").replace("24", "00")}:${get("minute")}`;
  if (s.from && s.to) {
    return s.from <= s.to ? hm >= s.from && hm < s.to : hm >= s.from || hm < s.to; // créneau qui passe minuit
  }
  return true;
}

/** Heures calmes : true si l'heure est dans la plage (ex. 23:00 → 08:00). */
export const inQuietHours = (q: { enabled: boolean; from: string; to: string } | null | undefined, now: Date) =>
  Boolean(q?.enabled) && inSchedule({ from: q!.from, to: q!.to }, now);
