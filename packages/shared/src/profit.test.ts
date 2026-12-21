import { describe, expect, it } from "vitest";
import { itemCost, monthSummary, saleProfit } from "./profit";

const item = { purchase_price: 12, purchase_fees: 1.3, inbound_shipping: 3.5 };
describe("profit", () => {
  it("coût et bénéfice d'une vente", () => {
    expect(itemCost(item)).toBe(16.8);
    expect(saleProfit({ sale_price: 35, platform_fees: 0, shipping_cost: 0 }, item)).toBe(18.2);
  });
  it("bilan du mois avec dépenses", () => {
    const s = monthSummary([{ sale: { sale_price: 35, platform_fees: 0, shipping_cost: 0 }, item }], [4.2], 500);
    expect(s).toMatchObject({ revenue: 35, profit: 18.2, expenses: 4.2, net: 14, sales: 1, avgBasket: 35, goalPct: 3 });
  });
});
