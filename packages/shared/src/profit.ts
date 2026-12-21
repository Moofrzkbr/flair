import { round2 } from "./pricing";

export type CostLike = { purchase_price: number; purchase_fees: number; inbound_shipping: number };
export type SaleLike = { sale_price: number; platform_fees: number; shipping_cost: number };

/** Ce qu'un article t'a coûté au total (prix + protection acheteur + port d'arrivée). */
export const itemCost = (i: CostLike) => round2(Number(i.purchase_price) + Number(i.purchase_fees) + Number(i.inbound_shipping));

/** Bénéfice d'une vente : prix de vente − frais de la plateforme − port payé − coût de l'article. */
export const saleProfit = (s: SaleLike, i: CostLike) =>
  round2(Number(s.sale_price) - Number(s.platform_fees) - Number(s.shipping_cost) - itemCost(i));

export type MonthSummary = {
  revenue: number; profit: number; expenses: number; net: number; sales: number;
  avgBasket: number | null; roi: number | null; goalPct: number;
};

/** Bilan du mois : bénéfice net = bénéfices des ventes − dépenses annexes. */
export function monthSummary(
  sales: { sale: SaleLike; item: CostLike }[],
  expenses: number[],
  goal: number,
): MonthSummary {
  const revenue = round2(sales.reduce((a, s) => a + Number(s.sale.sale_price), 0));
  const profit = round2(sales.reduce((a, s) => a + saleProfit(s.sale, s.item), 0));
  const cost = sales.reduce((a, s) => a + itemCost(s.item), 0);
  const exp = round2(expenses.reduce((a, e) => a + Number(e), 0));
  const net = round2(profit - exp);
  return {
    revenue, profit, expenses: exp, net, sales: sales.length,
    avgBasket: sales.length ? round2(revenue / sales.length) : null,
    roi: cost > 0 ? round2((profit / cost) * 100) : null,
    goalPct: goal > 0 ? Math.max(0, Math.min(100, Math.round((net / goal) * 100))) : 0,
  };
}
