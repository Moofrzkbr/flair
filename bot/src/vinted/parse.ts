/**
 * Lecture défensive du JSON de Vinted. Le format n'est pas documenté et change :
 * chaque champ est lu avec plusieurs noms possibles, et rien ne plante si un champ manque.
 */
import type { Condition } from "@flair/shared";
import type { VItem, VUser } from "./types";

type J = Record<string, unknown>;
const obj = (v: unknown): J | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as J) : null);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null);
const num = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() && Number.isFinite(Number(v.replace(",", ".")))) return Number(v.replace(",", "."));
  const o = obj(v);
  return o ? num(o.amount) : null;
};
const first = <T>(...vals: (T | null | undefined)[]) => vals.find((v) => v !== null && v !== undefined) ?? null;

/** États Vinted (texte ou code) → nos états */
const CONDITION_TEXT: [RegExp, Condition][] = [
  [/neuf avec/i, "neuf_etiquette"],
  [/neuf sans|^neuf$/i, "neuf"],
  [/tr[eè]s bon/i, "tres_bon"],
  [/^bon/i, "bon"],
  [/satisfaisant/i, "satisfaisant"],
];
const CONDITION_ID: Record<number, Condition> = { 6: "neuf_etiquette", 1: "neuf", 2: "tres_bon", 3: "bon", 4: "satisfaisant" };

export function parseCondition(status: unknown, statusId: unknown): Condition | null {
  const id = num(statusId);
  if (id !== null && CONDITION_ID[id]) return CONDITION_ID[id];
  const s = str(status);
  if (!s) return null;
  for (const [re, c] of CONDITION_TEXT) if (re.test(s)) return c;
  return null;
}

function parsePhotos(raw: J): VItem["photos"] {
  const list = Array.isArray(raw.photos) && raw.photos.length ? raw.photos : raw.photo ? [raw.photo] : [];
  const thumbUrls: (string | null)[] = (Array.isArray(raw.thumbnailUrls) ? raw.thumbnailUrls : []).map((t) => str(t) ?? str(obj(t)?.url));
  const out = list
    .map((p, i) => {
      // nouveau format : la photo peut être un simple lien
      if (typeof p === "string") return { url: p, thumb: thumbUrls[i] ?? null, width: null, height: null };
      const o = obj(p);
      if (!o) return null;
      const thumbs = Array.isArray(o.thumbnails) ? o.thumbnails.map(obj).filter(Boolean) as J[] : [];
      const thumb = thumbs.find((t) => /310|medium/.test(String(t.type ?? ""))) ?? thumbs[0];
      const url = str(o.full_size_url) ?? str(o.fullSizeUrl) ?? str(o.url) ?? str(o.thumbnailUrl);
      if (!url) return null;
      return { url, thumb: (thumb ? str(thumb.url) : null) ?? str(o.thumbnailUrl) ?? thumbUrls[i] ?? null, width: num(o.width), height: num(o.height) };
    })
    .filter((p): p is VItem["photos"][number] => p !== null);
  if (!out.length) {
    const t = str(raw.thumbnailUrl) ?? thumbUrls.find(Boolean) ?? null;
    if (t) out.push({ url: t, thumb: t, width: null, height: null });
  }
  return out;
}

/**
 * Nouveau format du catalogue : la vignette dit « marque » (ligne 1) et « taille · état » (ligne 2).
 * Ex. firstLine = "BTS", secondLine = "L · Très bon état".
 */
export function parseItemBox(box: unknown): { brand: string | null; size: string | null; status: string | null } {
  const b = obj(box);
  const brand = str(b?.firstLine);
  const parts = (str(b?.secondLine) ?? "").split(/\s*·\s*/).map((x) => x.trim()).filter(Boolean);
  const status = parts.find((x) => parseCondition(x, null)) ?? null;
  const size = parts.filter((x) => x !== status).join(" / ") || null;
  return { brand: brand && brand !== "$undefined" ? brand : null, size, status };
}

function parsePostedAt(raw: J): Date | null {
  const photo = obj(raw.photo) ?? obj(Array.isArray(raw.photos) ? raw.photos[0] : null);
  const ts = first(num(obj(photo?.high_resolution)?.timestamp), num(raw.created_at_ts));
  if (ts && ts > 1e9) return new Date(ts * (ts < 1e12 ? 1000 : 1));
  const iso = str(raw.created_at) ?? str(raw.updated_at);
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
}

function parseState(raw: J): VItem["state"] {
  if (raw.is_closed === true || raw.closing_action === "sold" || raw.item_closing_action === "sold" || raw.is_sold === true) return "sold";
  if (raw.is_hidden === true || raw.is_draft === true || raw.is_visible === false || raw.is_visible === 0) return "removed";
  if (raw.is_reserved === true || raw.reserved === true) return "reserved";
  return "active";
}

const absolute = (u: string, base: string) => (u.startsWith("http") ? u : `${base}${u.startsWith("/") ? "" : "/"}${u}`);

export function parseItem(input: unknown, base = "https://www.vinted.fr"): VItem | null {
  const raw = obj(obj(input)?.item) ?? obj(input);
  if (!raw) return null;
  const id = num(raw.id);
  const title = str(raw.title);
  const price = num(raw.price) ?? num(raw.price_numeric);
  if (!id || !title || price === null) return null;
  const user = obj(raw.user);
  const path = str(raw.path);
  const brand = obj(raw.brand_dto) ?? obj(raw.brand);
  const box = parseItemBox(raw.itemBox);
  return {
    id,
    url: absolute(str(raw.url) ?? path ?? `/items/${id}`, base),
    title,
    description: str(raw.description),
    price,
    currency: str(obj(raw.price)?.currency_code) ?? str(obj(raw.price)?.currencyCode) ?? str(raw.currency) ?? "EUR",
    brandTitle: first(str(raw.brand_title), str(raw.brandTitle), str(brand?.title), box.brand),
    vintedBrandId: first(num(raw.brand_id), num(brand?.id)),
    vintedCatalogId: num(raw.catalog_id),
    catalogTitle: first(str(raw.catalog_title), str(obj(raw.catalog)?.title)),
    size: first(str(raw.size_title), str(raw.sizeTitle), str(raw.size), box.size),
    vintedSizeId: num(raw.size_id),
    condition: parseCondition(raw.status ?? raw.status_title ?? box.status, raw.status_id),
    color: first(str(raw.color1), str(obj(raw.color1_dto)?.title)),
    material: first(str(raw.material), str(obj(raw.material_dto)?.title)),
    photos: parsePhotos(raw),
    postedAt: parsePostedAt(raw),
    favourites: first(num(raw.favourite_count), num(raw.favourites_count), num(raw.favouriteCount)),
    views: first(num(raw.view_count), num(raw.views_count)),
    seller: user && num(user.id) ? { id: num(user.id)!, login: str(user.login) ?? `membre ${num(user.id)}` } : null,
    country: first(str(user?.country_iso_code), str(raw.country_iso_code)),
    state: parseState(raw),
  };
}

export function parseSearch(input: unknown, base?: string): VItem[] {
  const items = obj(input)?.items;
  if (!Array.isArray(items)) return [];
  return items.map((i) => parseItem(i, base)).filter((i): i is VItem => i !== null);
}

export function parseUser(input: unknown): VUser | null {
  const u = obj(obj(input)?.user) ?? obj(input);
  const id = num(u?.id);
  if (!u || !id) return null;
  // Vinted note de 0 à 1 (feedback_reputation) : on ramène sur 5
  const rep = num(u.feedback_reputation);
  const last = str(u.last_loged_on_ts) ?? str(u.last_logged_on_ts);
  return {
    id,
    login: str(u.login) ?? `membre ${id}`,
    rating: rep !== null ? Math.round(rep * 5 * 100) / 100 : null,
    reviews: num(u.feedback_count) ?? 0,
    country: str(u.country_iso_code) ?? str(u.country_code),
    city: str(u.city),
    itemsCount: num(u.item_count),
    lastActiveAt: last ? new Date(last) : null,
  };
}
