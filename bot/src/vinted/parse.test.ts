import { describe, expect, it } from "vitest";
import { parseCondition, parseItem, parseSearch, parseUser } from "./parse";

// Exemple au format observé des résultats de recherche Vinted
const sample = {
  items: [
    {
      id: 5123456789,
      title: "Veste Carhartt Detroit",
      price: { amount: "24.0", currency_code: "EUR" },
      brand_title: "Carhartt",
      size_title: "M",
      status: "Très bon état",
      url: "https://www.vinted.fr/items/5123456789-veste-carhartt-detroit",
      favourite_count: 3,
      view_count: 0,
      user: { id: 42, login: "julie" },
      photo: {
        url: "https://images1.vinted.net/t/a/f800/1.jpeg",
        high_resolution: { timestamp: 1766300000 },
        thumbnails: [{ type: "thumb310x430", url: "https://images1.vinted.net/t/a/310x430/1.jpeg" }],
      },
    },
    { id: 1, title: "sans prix" },
  ],
};

describe("parse Vinted", () => {
  it("lit une recherche et ignore les lignes incomplètes", () => {
    const r = parseSearch(sample);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({
      id: 5123456789, price: 24, brandTitle: "Carhartt", size: "M", condition: "tres_bon",
      seller: { id: 42, login: "julie" }, state: "active", favourites: 3,
    });
    expect(r[0].photos[0].thumb).toContain("310x430");
    expect(r[0].postedAt?.getTime()).toBe(1766300000 * 1000);
  });
  it("états : texte et codes", () => {
    expect(parseCondition("Neuf avec étiquette", null)).toBe("neuf_etiquette");
    expect(parseCondition("Neuf sans étiquette", null)).toBe("neuf");
    expect(parseCondition("Bon état", null)).toBe("bon");
    expect(parseCondition(null, 4)).toBe("satisfaisant");
  });
  it("fiche détaillée : vendue, catalogue, photos", () => {
    const i = parseItem({ item: { id: 7, title: "Jean", price: "15", is_closed: true, catalog_id: 1206, photos: [{ url: "a" }, { full_size_url: "b" }] } });
    expect(i).toMatchObject({ state: "sold", vintedCatalogId: 1206, price: 15 });
    expect(i?.photos.map((p) => p.url)).toEqual(["a", "b"]);
  });
  it("membre : note ramenée sur 5", () => {
    expect(parseUser({ user: { id: 3, login: "x", feedback_reputation: 0.96, feedback_count: 120 } })).toMatchObject({ rating: 4.8, reviews: 120 });
  });
});
