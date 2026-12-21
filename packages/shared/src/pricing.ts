/**
 * Calculs d'argent partagés entre le site et le bot.
 * Une seule source de vérité : le « prix d'achat max » affiché sur le site
 * est exactement celui que le bot utilise pour classer une annonce.
 *
 * Tous les montants sont en euros. On arrondit au centime à la fin de chaque calcul.
 */

/** Frais Vinted côté acheteur (France). À mettre à jour si Vinted change sa grille. */
export interface FeeConfig {
  /** Partie fixe de la « Protection acheteurs » (€) */
  buyerFixed: number;
  /** Partie proportionnelle de la « Protection acheteurs » (0.05 = 5 %) */
  buyerRate: number;
  /** Coût moyen de l'emballage quand JE revends (€) */
  packaging: number;
}

export const DEFAULT_FEES: FeeConfig = {
  buyerFixed: 0.7,
  buyerRate: 0.05,
  packaging: 0.3,
};

export const round2 = (n: number): number => Math.round(n * 100) / 100;

/** Frais de protection acheteur payés en plus du prix affiché. */
export function buyerFee(price: number, fees: FeeConfig = DEFAULT_FEES): number {
  if (price <= 0) return 0;
  return round2(fees.buyerFixed + fees.buyerRate * price);
}

/** Ce que l'annonce me coûte vraiment : prix + protection + port. */
export function totalCost(price: number, shipping: number, fees: FeeConfig = DEFAULT_FEES): number {
  return round2(price + buyerFee(price, fees) + shipping);
}

/**
 * Bénéfice net estimé si j'achète à `price` et que je revends à `resale`.
 * Sur Vinted, le vendeur ne paie ni commission ni port (c'est l'acheteur) :
 * il ne reste que l'emballage.
 */
export function estimatedMargin(
  price: number,
  inboundShipping: number,
  resale: number,
  fees: FeeConfig = DEFAULT_FEES,
): number {
  return round2(resale - totalCost(price, inboundShipping, fees) - fees.packaging);
}

/**
 * Prix d'achat maximum pour garder au moins `minMargin` € de bénéfice.
 * On résout : resale − (p + fixe + taux·p + port) − emballage ≥ minMargin
 *          ⇔ p ≤ (resale − fixe − port − emballage − minMargin) / (1 + taux)
 * Arrondi vers le bas au centime : on ne veut jamais dépasser la limite.
 * Renvoie 0 si aucune annonce ne peut être rentable.
 */
export function maxBuyPrice(
  resale: number,
  minMargin: number,
  inboundShipping: number,
  fees: FeeConfig = DEFAULT_FEES,
): number {
  const p = (resale - fees.buyerFixed - inboundShipping - fees.packaging - minMargin) / (1 + fees.buyerRate);
  if (!Number.isFinite(p) || p <= 0) return 0;
  return Math.floor(p * 100) / 100;
}

/** Remise de l'annonce par rapport au prix médian du marché, en % (négatif = moins cher). */
export function discountVsMarket(price: number, marketMedian: number): number | null {
  if (marketMedian <= 0) return null;
  return round2(((price - marketMedian) / marketMedian) * 100);
}

/** Retour sur investissement en % (bénéfice / argent engagé). */
export function roi(profit: number, invested: number): number | null {
  if (invested <= 0) return null;
  return round2((profit / invested) * 100);
}

export type Verdict = "pepite" | "bonne_affaire" | "prix_marche" | "trop_cher" | "inconnu";

/**
 * Verdict affiché sur la carte d'annonce.
 * - pépite      : marge ≥ 2 × marge minimum
 * - bonne affaire : marge ≥ marge minimum
 * - prix marché : marge positive mais sous le minimum
 * - trop cher   : on perd de l'argent
 * - inconnu     : pas assez de ventes observées dans la niche (sampleSize < 5)
 */
export function verdict(margin: number | null, minMargin: number, sampleSize: number): Verdict {
  if (margin === null || sampleSize < 5) return "inconnu";
  if (margin >= minMargin * 2) return "pepite";
  if (margin >= minMargin) return "bonne_affaire";
  if (margin > 0) return "prix_marche";
  return "trop_cher";
}
