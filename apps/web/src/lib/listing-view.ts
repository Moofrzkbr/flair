import type { FeedRow, Verdict } from "@flair/shared";

/** Ce dont la carte d'annonce a besoin, déjà calculé (aucun calcul dans le composant). */
export interface ListingView {
  id: number;
  url: string;
  title: string;
  brand: string | null;
  size: string | null;
  condition: string | null;
  photoUrl: string | null;
  photoCount: number;
  price: number;
  totalPrice: number;
  /** Mise en ligne (ou première vue par le bot), en ms epoch */
  seenAt: number;
  seller: { login: string; rating: number | null; reviews: number } | null;
  verdict: Verdict;
  margin: number | null;
  maxBuy: number | null;
  discountPct: number | null;
  market: { p25: number; median: number; p75: number; sample: number } | null;
  speed: "rapide" | "reguliere" | "lente" | null;
  counterfeitRisk: "faible" | "moyen" | "eleve" | "impossible" | null;
  misspelledBrand: string | null;
  favorite?: boolean;
  matchedAt?: number;
  filterName?: string | null;
}

export const CONDITION_LABEL: Record<string, string> = {
  neuf_etiquette: "Neuf avec étiquette",
  neuf: "Neuf sans étiquette",
  tres_bon: "Très bon état",
  bon: "Bon état",
  satisfaisant: "Satisfaisant",
};

const n = (v: number | string | null) => (v === null ? null : Number(v));

/** Vitesse de la niche à partir du délai médian de vente (heures). */
export function speedFromHours(h: number | null): ListingView["speed"] {
  if (h === null) return null;
  if (h <= 72) return "rapide";
  if (h <= 24 * 10) return "reguliere";
  return "lente";
}

/** Convertit une ligne SQL du feed en vue de carte. Les chiffres viennent tous du SQL. */
export function toListingView(r: FeedRow): ListingView {
  const sample = r.sold_sample ?? 0;
  const hasMarket = r.sold_p25 !== null && r.sold_median !== null && r.sold_p75 !== null && sample >= 5;
  return {
    id: r.listing_id,
    url: r.url,
    title: r.title,
    brand: r.brand,
    size: r.size,
    condition: r.condition,
    photoUrl: r.photo_url,
    photoCount: r.photo_count,
    price: Number(r.price),
    totalPrice: Number(r.total_price),
    seenAt: new Date(r.seen_at).getTime(),
    seller: r.seller_login ? { login: r.seller_login, rating: n(r.seller_rating), reviews: r.seller_reviews ?? 0 } : null,
    verdict: r.verdict ?? "inconnu",
    margin: n(r.est_margin),
    maxBuy: n(r.max_buy_price),
    discountPct: n(r.discount_pct),
    market: hasMarket ? { p25: Number(r.sold_p25), median: Number(r.sold_median), p75: Number(r.sold_p75), sample } : null,
    speed: speedFromHours(n(r.median_hours_to_sell)),
    counterfeitRisk: r.counterfeit_risk,
    misspelledBrand: r.misspelled_brand,
    favorite: r.favorite,
    matchedAt: new Date(r.matched_at).getTime(),
    filterName: r.filter_name,
  };
}
