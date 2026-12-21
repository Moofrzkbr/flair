import { describe, expect, it } from "vitest";
import {
  buyerFee, totalCost, estimatedMargin, maxBuyPrice, discountVsMarket, roi, verdict, DEFAULT_FEES,
} from "./pricing";

describe("frais acheteur", () => {
  it("0,70 € + 5 %", () => {
    expect(buyerFee(10)).toBe(1.2);
    expect(buyerFee(23.5)).toBe(1.88);
  });
  it("aucun frais pour un prix nul", () => expect(buyerFee(0)).toBe(0));
});

describe("coût total et marge", () => {
  it("prix + protection + port", () => expect(totalCost(10, 3.5)).toBe(14.7));
  it("marge = revente − coût total − emballage", () => {
    // 30 − 14,70 − 0,30
    expect(estimatedMargin(10, 3.5, 30)).toBe(15);
  });
});

describe("prix d'achat max", () => {
  it("garde exactement la marge minimum", () => {
    const max = maxBuyPrice(30, 8, 3.5);
    expect(estimatedMargin(max, 3.5, 30)).toBeGreaterThanOrEqual(8);
    // un centime de plus et on passe sous la marge
    expect(estimatedMargin(max + 0.05, 3.5, 30)).toBeLessThan(8);
  });
  it("0 si la niche ne peut pas être rentable", () => expect(maxBuyPrice(5, 8, 3.5)).toBe(0));
  it("respecte une grille de frais différente", () => {
    expect(maxBuyPrice(30, 8, 0, { ...DEFAULT_FEES, buyerFixed: 0, buyerRate: 0, packaging: 0 })).toBe(22);
  });
});

describe("remise, ROI, verdict", () => {
  it("remise négative quand c'est moins cher", () => expect(discountVsMarket(12, 20)).toBe(-40));
  it("pas de remise sans médiane", () => expect(discountVsMarket(12, 0)).toBeNull());
  it("ROI", () => expect(roi(15, 15)).toBe(100));
  it("verdicts", () => {
    expect(verdict(20, 8, 12)).toBe("pepite");
    expect(verdict(9, 8, 12)).toBe("bonne_affaire");
    expect(verdict(3, 8, 12)).toBe("prix_marche");
    expect(verdict(-1, 8, 12)).toBe("trop_cher");
    expect(verdict(20, 8, 2)).toBe("inconnu");
  });
});
