import { describe, expect, it } from "vitest";
import { inQuietHours, inSchedule, matchesFilter, normalize } from "./match";

const veste = { title: "Veste Carhartt Détroit marron", brandName: "Carhartt", size: "M / 38", condition: "tres_bon" as const, price: 25, photoCount: 5, country: "FR" };

describe("matchesFilter", () => {
  it("normalise accents et casse", () => expect(normalize("Très BON état")).toBe("tres bon etat"));
  it("mots-clés : une expression suffit, tous ses mots requis", () => {
    expect(matchesFilter(veste, { keywords: ["veste detroit", "active jacket"] })).toBe(true);
    expect(matchesFilter(veste, { keywords: ["active jacket"] })).toBe(false);
  });
  it("exclusions, marque, taille, prix, état", () => {
    expect(matchesFilter(veste, { exclude: ["marron"] })).toBe(false);
    expect(matchesFilter(veste, { brands: ["carhartt"] })).toBe(true);
    expect(matchesFilter(veste, { brands: ["Dickies"] })).toBe(false);
    expect(matchesFilter(veste, { sizes: ["M"] })).toBe(true);
    expect(matchesFilter(veste, { sizes: ["L"] })).toBe(false);
    expect(matchesFilter(veste, { price_max: 20 })).toBe(false);
    expect(matchesFilter(veste, { conditions: ["neuf"] })).toBe(false);
  });
  it("marge minimum : inconnue = refusée", () => {
    expect(matchesFilter(veste, { min_margin: 8 })).toBe(false);
    expect(matchesFilter({ ...veste, margin: 10 }, { min_margin: 8 })).toBe(true);
  });
});

describe("créneaux", () => {
  // 2026-12-21 est un lundi ; 21:30 UTC = 22:30 à Paris
  const lundiSoir = new Date("2026-12-21T21:30:00Z");
  it("jours et heures", () => {
    expect(inSchedule({ days: [1], from: "08:00", to: "23:00" }, lundiSoir)).toBe(true);
    expect(inSchedule({ days: [2] }, lundiSoir)).toBe(false);
  });
  it("heures calmes qui passent minuit", () => {
    expect(inQuietHours({ enabled: true, from: "22:00", to: "08:00" }, lundiSoir)).toBe(true);
    expect(inQuietHours({ enabled: false, from: "22:00", to: "08:00" }, lundiSoir)).toBe(false);
  });
});
