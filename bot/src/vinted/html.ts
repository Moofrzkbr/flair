/**
 * Lecture des pages PUBLIQUES de Vinted (catalogue, fiche d'annonce), comme un visiteur.
 * Deux méthodes, la première qui marche gagne :
 *  1. les données que la page embarque pour s'afficher (flux Next.js « self.__next_f ») ;
 *  2. à défaut, les vignettes HTML (lien /items/…, texte du lien, photo).
 */
import { parseItem } from "./parse";
import type { VItem } from "./types";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " " };
export const decodeHtml = (s: string) =>
  s.replace(/&(#x?[0-9a-f]+|[a-z]+|#\d+);/gi, (m, e: string) => {
    if (ENTITIES[e.toLowerCase()]) return ENTITIES[e.toLowerCase()];
    if (e.startsWith("#x")) return String.fromCodePoint(parseInt(e.slice(2), 16));
    if (e.startsWith("#")) return String.fromCodePoint(Number(e.slice(1)));
    return m;
  });

/** Texte des données Next.js embarquées dans la page (les morceaux sont des chaînes JSON). */
export function nextPayload(html: string): string {
  let out = "";
  for (const m of html.matchAll(/self\.__next_f\.push\(\[\d+,\s*"((?:[^"\\]|\\.)*)"\]\)/g)) {
    try {
      out += JSON.parse(`"${m[1]}"`) as string;
    } catch {
      /* morceau illisible : on passe */
    }
  }
  return out;
}

/** Objet JSON complet qui commence à `start` (accolades équilibrées, chaînes respectées). */
function objectAt(text: string, start: number): unknown | null {
  let depth = 0;
  let inStr = false;
  for (let i = start; i < text.length && i - start < 200_000; i++) {
    const c = text[i];
    if (inStr) {
      if (c === "\\") i++;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) {
      try {
        return JSON.parse(text.slice(start, i + 1));
      } catch {
        return null;
      }
    }
  }
  return null;
}

/** Tous les objets « annonce » (avec id + title + price) trouvés dans les données de la page. */
export function itemsFromPayload(payload: string): Record<string, unknown>[] {
  const found = new Map<number, Record<string, unknown>>();
  for (const m of payload.matchAll(/\{"id":(\d{6,}),/g)) {
    const o = objectAt(payload, m.index!) as Record<string, unknown> | null;
    if (!o || typeof o.title !== "string" || !("price" in o)) continue;
    const id = Number(o.id);
    // garder la version la plus complète si l'annonce apparaît plusieurs fois
    const prev = found.get(id);
    if (!prev || Object.keys(o).length > Object.keys(prev).length) found.set(id, o);
  }
  return [...found.values()];
}

/**
 * Plan B : les vignettes. Le texte du lien Vinted ressemble à
 * « Veste Detroit, marque: Carhartt, état: Très bon état, taille: M, 24,00 €, 26,10 € inclut la Protection acheteurs ».
 */
export function itemsFromTiles(html: string, base: string): VItem[] {
  const anchors = [...html.matchAll(/<a\b[^>]*href="([^"]*\/items\/(\d{6,})[^"]*)"[^>]*>/g)];
  const out = new Map<number, VItem>();
  anchors.forEach((a, i) => {
    const id = Number(a[2]);
    if (out.has(id)) return;
    const tag = a[0];
    const label = decodeHtml(tag.match(/\btitle="([^"]*)"/)?.[1] ?? tag.match(/aria-label="([^"]*)"/)?.[1] ?? "");
    const block = html.slice(a.index!, anchors[i + 1]?.index ?? a.index! + 6000);
    const img = block.match(/<img\b[^>]*src="(https:\/\/images\d*\.vinted\.net[^"]+)"/)?.[1];
    const parts = label.split(/,\s+/); // « 15,00 € » garde sa virgule
    const field = (k: RegExp) => parts.find((p) => k.test(p))?.replace(k, "").trim() ?? null;
    const price = parts.map((p) => p.match(/^(\d+(?:[.,]\d+)?)\s*€$/)?.[1]).find(Boolean);
    const title = parts[0]?.trim();
    if (!title || !price) return;
    const href = decodeHtml(a[1]);
    const item = parseItem(
      {
        id, title, price: price.replace(",", "."), brand_title: field(/^marque\s*:\s*/i), status: field(/^[ée]tat\s*:\s*/i),
        size_title: field(/^taille\s*:\s*/i), url: href.startsWith("http") ? href : `${base}${href}`,
        photo: img ? { url: decodeHtml(img) } : undefined,
      },
      base,
    );
    if (item) out.set(id, item);
  });
  return [...out.values()];
}

/** Annonces d'une page de catalogue : données embarquées d'abord, vignettes sinon. */
export function parseCatalogPage(html: string, base: string): { items: VItem[]; method: "donnees" | "vignettes" | "aucune" } {
  const fromData = itemsFromPayload(nextPayload(html))
    .map((o) => parseItem(o, base))
    .filter((i): i is VItem => i !== null);
  if (fromData.length) return { items: fromData, method: "donnees" };
  const tiles = itemsFromTiles(html, base);
  return { items: tiles, method: tiles.length ? "vignettes" : "aucune" };
}

/** Blocs « fiche produit » standard (schema.org, ceux que lit Google) présents dans la page. */
export function jsonLd(html: string): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  for (const m of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      const j = JSON.parse(m[1]) as unknown;
      const list = Array.isArray(j) ? j : [j];
      for (const x of list) {
        const o = x as Record<string, unknown>;
        if (Array.isArray(o["@graph"])) out.push(...(o["@graph"] as Record<string, unknown>[]));
        else out.push(o);
      }
    } catch {
      /* bloc illisible */
    }
  }
  return out;
}

const s = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null);

/** Fiche produit schema.org → annonce. La disponibilité dit si c'est vendu. */
export function itemFromProduct(p: Record<string, unknown>, id: number, base: string): VItem | null {
  if (!/product/i.test(String(p["@type"] ?? ""))) return null;
  const offers = (Array.isArray(p.offers) ? p.offers[0] : p.offers) as Record<string, unknown> | undefined;
  const price = Number(s(offers?.price)?.replace(",", "."));
  const title = s(p.name);
  if (!title || !Number.isFinite(price)) return null;
  const avail = String(offers?.availability ?? "");
  const images = (Array.isArray(p.image) ? p.image : p.image ? [p.image] : [])
    .map((i) => s(i) ?? s((i as Record<string, unknown>)?.url) ?? s((i as Record<string, unknown>)?.contentUrl))
    .filter((u): u is string => Boolean(u));
  const brand = s((p.brand as Record<string, unknown>)?.name) ?? s(p.brand);
  return parseItem(
    {
      id, title, description: s(p.description), price: String(price), currency: s(offers?.priceCurrency) ?? "EUR",
      brand_title: brand, color: s(p.color), material: s(p.material), size_title: s(p.size),
      url: s(offers?.url) ?? s(p.url) ?? `${base}/items/${id}`,
      photos: images,
      // schema.org : SoldOut / OutOfStock = vendu ; LimitedAvailability / PreOrder = réservé
      is_closed: /SoldOut|OutOfStock|Discontinued/i.test(avail),
      is_reserved: /LimitedAvailability|PreOrder|Reserved/i.test(avail),
    },
    base,
  );
}

/** Fiche d'une annonce depuis sa page publique /items/{id}. */
export function parseItemPage(html: string, id: number, base: string): VItem | null {
  for (const p of jsonLd(html)) {
    const item = itemFromProduct(p, id, base);
    if (item) return item;
  }
  const objs = itemsFromPayload(nextPayload(html)).filter((o) => Number(o.id) === id);
  const best = objs.sort((a, b) => Object.keys(b).length - Object.keys(a).length)[0];
  return best ? parseItem(best, base) : null;
}

/** Résumé lisible d'un objet pour le diagnostic : « clé=valeur courte » */
export function describe(o: unknown, depth = 0): string {
  if (o === null || typeof o !== "object") return JSON.stringify(o)?.slice(0, 40) ?? "?";
  if (Array.isArray(o)) return `[${o.length}]${o[0] !== undefined && depth < 1 ? ` ${describe(o[0], depth + 1)}` : ""}`;
  const entries = Object.entries(o as Record<string, unknown>).slice(0, depth ? 8 : 40);
  return `{${entries.map(([k, v]) => `${k}=${depth < 1 && v && typeof v === "object" ? describe(v, depth + 1) : JSON.stringify(v)?.slice(0, 40)}`).join(", ")}}`;
}

/** Diagnostic de la fiche : tous les objets qui contiennent "id":{id}, quel que soit leur format. */
export function objectsAroundId(payload: string, id: number): unknown[] {
  const out: unknown[] = [];
  for (const m of payload.matchAll(new RegExp(`"id":${id}[,}]`, "g"))) {
    // remonte jusqu'à l'accolade ouvrante de l'objet qui contient cet id
    let depth = 0;
    for (let i = m.index! - 1; i >= 0 && m.index! - i < 50_000; i--) {
      const c = payload[i];
      if (c === "}") depth++;
      else if (c === "{") {
        if (depth === 0) {
          const o = objectAt(payload, i);
          if (o) out.push(o);
          break;
        }
        depth--;
      }
    }
    if (out.length >= 5) break;
  }
  return out;
}
