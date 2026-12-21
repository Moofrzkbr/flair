import type { Verdict } from "@flair/shared";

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
}

export const CONDITION_LABEL: Record<string, string> = {
  neuf_etiquette: "Neuf avec étiquette",
  neuf: "Neuf sans étiquette",
  tres_bon: "Très bon état",
  bon: "Bon état",
  satisfaisant: "Satisfaisant",
};
