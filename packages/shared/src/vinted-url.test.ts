import { describe, expect, it } from "vitest";
import { criteriaFromVintedUrl } from "./vinted-url";

describe("criteriaFromVintedUrl", () => {
  it("lit mots-clés, prix, marques et états", () => {
    const r = criteriaFromVintedUrl(
      "https://www.vinted.fr/catalog?search_text=carhartt%20detroit&price_from=5&price_to=40&brand_ids[]=362&brand_ids[]=88&status_ids[]=6&status_ids[]=2&catalog[]=1206",
    );
    expect(r?.criteria).toEqual({
      keywords: ["carhartt detroit"], price_min: 5, price_max: 40,
      vinted_brand_ids: [362, 88], vinted_catalog_ids: [1206], conditions: ["neuf_etiquette", "tres_bon"],
    });
    expect(r?.name).toBe("Vinted : carhartt detroit");
  });
  it("refuse un lien qui n'est pas Vinted", () => {
    expect(criteriaFromVintedUrl("https://example.com/catalog?search_text=x")).toBeNull();
    expect(criteriaFromVintedUrl("pas un lien")).toBeNull();
  });
});
