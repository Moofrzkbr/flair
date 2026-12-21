import type { Condition, FilterCriteria } from "./database";

/** Codes « état » des liens de recherche Vinted → nos états */
const STATUS: Record<string, Condition> = { "6": "neuf_etiquette", "1": "neuf", "2": "tres_bon", "3": "bon", "4": "satisfaisant" };

const nums = (q: URLSearchParams, key: string) =>
  [...q.getAll(`${key}[]`), ...q.getAll(key)].flatMap((v) => v.split(",")).map(Number).filter((n) => Number.isFinite(n) && n > 0);

/**
 * Transforme un lien de recherche Vinted (copié depuis le navigateur) en critères de filtre.
 * Renvoie null si ce n'est pas un lien de catalogue Vinted.
 */
export function criteriaFromVintedUrl(raw: string): { criteria: FilterCriteria; name: string } | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (!/(^|\.)vinted\.[a-z.]+$/.test(u.hostname) || !u.pathname.startsWith("/catalog")) return null;
  const q = u.searchParams;
  const c: FilterCriteria = {};
  const text = q.get("search_text")?.trim();
  if (text) c.keywords = [text];
  const pf = Number(q.get("price_from"));
  const pt = Number(q.get("price_to"));
  if (pf > 0) c.price_min = pf;
  if (pt > 0) c.price_max = pt;
  const brands = nums(q, "brand_ids");
  if (brands.length) c.vinted_brand_ids = brands;
  const cats = nums(q, "catalog");
  if (cats.length) c.vinted_catalog_ids = cats;
  const sizes = nums(q, "size_ids");
  if (sizes.length) c.vinted_size_ids = sizes;
  const conds = nums(q, "status_ids").map((n) => STATUS[String(n)]).filter(Boolean);
  if (conds.length) c.conditions = conds;
  return { criteria: c, name: text ? `Vinted : ${text}` : "Recherche Vinted importée" };
}
