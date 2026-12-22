import { describe, expect, it } from "vitest";
import { decodeHtml, itemsFromPayload, nextPayload, parseCatalogPage, parseItemPage } from "./html";

const item = {
  id: 5123456789, title: "Veste Carhartt Detroit", price: { amount: "24.0", currency_code: "EUR" },
  brand_title: "Carhartt", size_title: "M", status: "Très bon état", path: "/items/5123456789-veste",
  photo: { url: "https://images1.vinted.net/t/a/f800/1.jpeg" }, user: { id: 42, login: "julie" },
};
// La page embarque ses données dans des chaînes JS : guillemets échappés
const chunk = JSON.stringify(`1:["$","div",null,{"items":[${JSON.stringify(item)}],"x":{"id":12345678,"name":"pas une annonce"}}]`);
const page = `<html><body><script>self.__next_f.push([1,${chunk}])</script></body></html>`;

describe("pages publiques Vinted", () => {
  it("décode les entités HTML", () => expect(decodeHtml("La page n&#39;existe pas &amp; co")).toBe("La page n'existe pas & co"));
  it("lit les données embarquées", () => {
    expect(nextPayload(page)).toContain('"title":"Veste Carhartt Detroit"');
    expect(itemsFromPayload(nextPayload(page))).toHaveLength(1);
    const r = parseCatalogPage(page, "https://www.vinted.fr");
    expect(r.method).toBe("donnees");
    expect(r.items[0]).toMatchObject({ id: 5123456789, price: 24, brandTitle: "Carhartt", condition: "tres_bon", url: "https://www.vinted.fr/items/5123456789-veste" });
  });
  it("plan B : les vignettes", () => {
    const html = `<div class="new-item-box"><a href="/items/7777777-jean-levis" title="Jean 501, marque: Levi&#39;s, état: Bon état, taille: W32, 15,00 €, 16,45 € inclut la Protection acheteurs"></a><img src="https://images1.vinted.net/t/b/310x430/2.jpeg"></div>`;
    const r = parseCatalogPage(html, "https://www.vinted.fr");
    expect(r.method).toBe("vignettes");
    expect(r.items[0]).toMatchObject({ id: 7777777, title: "Jean 501", brandTitle: "Levi's", condition: "bon", size: "W32", price: 15 });
    expect(r.items[0].photos[0].url).toContain("310x430");
  });
  it("fiche : garde l'objet de la bonne annonce", () => {
    const detail = { ...item, description: "Portée deux fois", photos: [{ url: "a" }, { url: "b" }], is_closed: true };
    const c = JSON.stringify(`2:${JSON.stringify({ item: detail, similar: [{ ...item, id: 999999999 }] })}`);
    const p = parseItemPage(`<script>self.__next_f.push([1,${c}])</script>`, 5123456789, "https://www.vinted.fr");
    expect(p).toMatchObject({ id: 5123456789, state: "sold", description: "Portée deux fois" });
    expect(p?.photos).toHaveLength(2);
  });
});

describe("format réel fin 2026", () => {
  it("catalogue : champs camelCase et vignette « marque / taille · état »", () => {
    const real = {
      id: 11296379472, title: "BTS Camiseta gráfica negra", url: "/items/11296379472-bts-camiseta-grafica",
      favouriteCount: 7, price: { amount: "17.00", currencyCode: "EUR" }, serviceFee: { amount: "1.55", currencyCode: "EUR" },
      thumbnailUrl: "https://images1.vinted.net/t/04_x/310x430/1.jpeg", thumbnailUrls: ["https://images1.vinted.net/t/04_x/310x430/1.jpeg"],
      user: { id: 222439125, photo: null, isBusiness: true }, photos: [{ url: "https://images1.vinted.net/t/04_x/f800/1.jpeg" }],
      itemBox: { firstLine: "BTS", secondLine: "L · Très bon état", accessibilityLabel: "…" },
    };
    const c = JSON.stringify(`5:${JSON.stringify({ items: [real] })}`);
    const r = parseCatalogPage(`<script>self.__next_f.push([1,${c}])</script>`, "https://www.vinted.fr");
    expect(r.items[0]).toMatchObject({
      id: 11296379472, price: 17, currency: "EUR", brandTitle: "BTS", size: "L", condition: "tres_bon", favourites: 7,
      url: "https://www.vinted.fr/items/11296379472-bts-camiseta-grafica", seller: { id: 222439125 },
    });
    expect(r.items[0].photos[0]).toMatchObject({ url: "https://images1.vinted.net/t/04_x/f800/1.jpeg" });
  });
  it("fiche : fiche produit schema.org (vendue)", () => {
    const ld = { "@context": "https://schema.org", "@type": "Product", name: "Veste Carhartt", description: "Très peu portée",
      image: ["https://img/1.jpg", "https://img/2.jpg"], brand: { "@type": "Brand", name: "Carhartt" },
      offers: { "@type": "Offer", price: "24.00", priceCurrency: "EUR", availability: "https://schema.org/SoldOut", url: "https://www.vinted.fr/items/5-veste" } };
    const p = parseItemPage(`<script type="application/ld+json">${JSON.stringify(ld)}</script>`, 5, "https://www.vinted.fr");
    expect(p).toMatchObject({ id: 5, title: "Veste Carhartt", price: 24, brandTitle: "Carhartt", state: "sold", description: "Très peu portée" });
    expect(p?.photos).toHaveLength(2);
  });
});
