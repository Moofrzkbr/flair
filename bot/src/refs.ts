/**
 * Référentiels remplis à la volée : marques, catégories, niches, vendeurs.
 * Tout est mis en cache en mémoire pour ne pas interroger la base à chaque annonce.
 */
import { normalize } from "@flair/shared";
import { db } from "./db";
import type { VItem } from "./vinted/types";

const SEEDS: Record<number, { name: string; gender: "femmes" | "hommes" | "enfants" }> = {
  4: { name: "Femmes · Vêtements", gender: "femmes" },
  2050: { name: "Hommes · Vêtements", gender: "hommes" },
};

/** Marques « vides » : pas de niche possible */
const NO_BRAND = new Set(["sans marque", "autre", "autres", "no brand", "fait main", "marque inconnue"]);

export const slugify = (s: string) => normalize(s).replace(/ /g, "-");

type Brand = { id: number; name: string; counterfeit_risk: boolean };
const brands = new Map<string, Brand>(); // slug → marque
const categories = new Map<number, { id: number; name: string }>(); // id Vinted → catégorie
const niches = new Map<string, number>(); // clé → id

export function isRealBrand(title: string | null): title is string {
  return Boolean(title && !NO_BRAND.has(normalize(title)));
}

export async function brandFor(item: VItem): Promise<Brand | null> {
  if (!isRealBrand(item.brandTitle)) return null;
  const slug = slugify(item.brandTitle);
  const hit = brands.get(slug);
  if (hit) return hit;
  const { data } = await db
    .from("brands")
    .upsert({ name: item.brandTitle, slug, vinted_brand_id: item.vintedBrandId }, { onConflict: "slug" })
    .select("id, name, counterfeit_risk")
    .single();
  let b = data;
  if (!b) {
    // conflit sur vinted_brand_id (même marque, autre orthographe) : on relit
    const r = await db.from("brands").select("id, name, counterfeit_risk").or(`slug.eq.${slug}${item.vintedBrandId ? `,vinted_brand_id.eq.${item.vintedBrandId}` : ""}`).limit(1).maybeSingle();
    b = r.data;
  }
  if (b) brands.set(slug, b);
  return b ?? null;
}

export async function categoryFor(item: VItem): Promise<{ id: number; name: string } | null> {
  const vid = item.vintedCatalogId;
  if (!vid) return null;
  const hit = categories.get(vid);
  // nom générique remplacé dès qu'on apprend le vrai nom
  if (hit && (!item.catalogTitle || hit.name === item.catalogTitle)) return hit;
  const seed = SEEDS[vid];
  const name = item.catalogTitle ?? hit?.name ?? seed?.name ?? `Catalogue ${vid}`;
  const { data } = await db
    .from("categories")
    .upsert({ vinted_catalog_id: vid, name, path: name, gender: seed?.gender ?? null }, { onConflict: "vinted_catalog_id" })
    .select("id, name")
    .single();
  if (data) categories.set(vid, data);
  return data ?? null;
}

export async function nicheFor(brand: Brand | null, cat: { id: number; name: string } | null): Promise<number | null> {
  if (!brand || !cat) return null;
  const key = `b${brand.id}:c${cat.id}`;
  const hit = niches.get(key);
  if (hit) return hit;
  const { data } = await db
    .from("niches")
    .upsert({ key, brand_id: brand.id, category_id: cat.id, label: `${brand.name} · ${cat.name}` }, { onConflict: "key" })
    .select("id")
    .single();
  if (data) niches.set(key, data.id);
  return data?.id ?? null;
}

/** Catégories connues autres que les catalogues de départ : la collecte tourne dessus. */
export async function knownCatalogs(): Promise<number[]> {
  const { data } = await db.from("categories").select("vinted_catalog_id").limit(300);
  return (data ?? []).map((c) => c.vinted_catalog_id);
}
