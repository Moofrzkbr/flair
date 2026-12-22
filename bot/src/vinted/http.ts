/**
 * Accès à Vinted par ses PAGES PUBLIQUES (catalogue, fiche d'annonce), comme un visiteur non connecté.
 * L'ancienne API interne (/api/v2/catalog/items) répond « La page n'existe pas » depuis fin 2026.
 * - une session anonyme (cookies posés par la page d'accueil), rien d'autre ;
 * - identité honnête, aucune usurpation d'empreinte, aucun proxy, aucun compte ;
 * - 429 / 403 → VintedError, le planificateur met tout en pause (backoff).
 * Le rythme (une page toutes les N secondes) est géré par le planificateur.
 */
import { config } from "../config";
import { describe, itemsFromPayload, jsonLd, nextPayload, objectsAroundId, parseCatalogPage, parseItemPage } from "./html";
import { VintedError, type VintedSource, type VItem, type VUser } from "./types";

export class VintedHttp implements VintedSource {
  private cookies = new Map<string, string>();
  private sessionAt = 0;
  /** Méthode de lecture utilisée à la dernière page (pour le diagnostic) */
  lastMethod = "";
  /** Appelé à chaque requête (compteurs du battement de cœur) */
  onRequest: (ok: boolean) => void = () => {};

  constructor(private base = config.vintedBase, private ua = config.userAgent) {}

  private headers(): Record<string, string> {
    const h: Record<string, string> = {
      "user-agent": this.ua,
      "accept-language": "fr-FR,fr;q=0.9",
      accept: "text/html,application/xhtml+xml,*/*;q=0.8",
    };
    if (this.cookies.size) h.cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
    return h;
  }

  private keepCookies(res: Response) {
    for (const c of res.headers.getSetCookie?.() ?? []) {
      const [pair] = c.split(";");
      const i = pair.indexOf("=");
      if (i > 0) this.cookies.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
    }
  }

  /** Session anonyme renouvelée toutes les 30 minutes. */
  private async session(force = false) {
    if (!force && this.cookies.size && Date.now() - this.sessionAt < 30 * 60_000) return;
    this.cookies.clear();
    const res = await fetch(`${this.base}/`, { headers: this.headers(), redirect: "follow", signal: AbortSignal.timeout(30_000) });
    this.onRequest(res.ok);
    if (res.status === 429 || res.status === 403) throw new VintedError(res.status, `Vinted refuse l'accès (${res.status}).`);
    this.keepCookies(res);
    await res.arrayBuffer();
    this.sessionAt = Date.now();
  }

  /** Une page HTML publique. null = « La page n'existe pas » (404/410). */
  private async page(path: string): Promise<string | null> {
    await this.session();
    const res = await fetch(`${this.base}${path}`, { headers: this.headers(), redirect: "follow", signal: AbortSignal.timeout(30_000) });
    this.keepCookies(res);
    this.onRequest(res.ok || res.status === 404 || res.status === 410);
    if (res.status === 404 || res.status === 410) {
      await res.arrayBuffer();
      return null;
    }
    if (res.status === 429 || res.status === 403) throw new VintedError(res.status, `Vinted demande de ralentir (${res.status}).`);
    if (!res.ok) throw new VintedError(res.status, `Réponse Vinted inattendue (${res.status}).`);
    return res.text();
  }

  private async catalog(q: URLSearchParams): Promise<VItem[]> {
    q.set("order", "newest_first");
    const html = await this.page(`/catalog?${q}`);
    if (html === null) throw new VintedError(404, "La page catalogue de Vinted est introuvable.");
    const { items, method } = parseCatalogPage(html, this.base);
    this.lastMethod = method;
    return items;
  }

  async search({ catalogId, page = 1 }: { catalogId: number; page?: number; perPage?: number }): Promise<VItem[]> {
    const q = new URLSearchParams();
    q.append("catalog[]", String(catalogId));
    if (page > 1) q.set("page", String(page));
    // La page ne dit pas toujours la catégorie exacte : on note celle qu'on a demandée.
    return (await this.catalog(q)).map((i) => ({ ...i, vintedCatalogId: i.vintedCatalogId ?? catalogId }));
  }

  /** Recherche avec les paramètres d'un lien Vinted (filtre importé) ou d'un filtre Flair. */
  async searchQuery(params: Record<string, string | string[]>): Promise<VItem[]> {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      // anciens noms de l'API → noms des liens du site
      const key = k === "catalog_ids[]" || k === "catalog_ids" ? "catalog[]" : k;
      for (const x of Array.isArray(v) ? v : [v]) q.append(key, x);
    }
    q.delete("page");
    q.delete("time");
    return this.catalog(q);
  }

  /**
   * Fiche détaillée depuis la page publique de l'annonce.
   * null = la page n'existe plus (annonce supprimée). Page lisible mais sans données → erreur
   * (on ne conclut surtout pas « supprimée »).
   */
  async getItem(id: number): Promise<VItem | null> {
    const html = await this.page(`/items/${id}`);
    if (html === null) return null;
    const item = parseItemPage(html, id, this.base);
    if (!item) throw new VintedError(0, `Fiche ${id} illisible (format de page changé ?).`);
    return item;
  }

  /** Profil vendeur : pas lu pour l'instant (économise des requêtes). */
  async getUser(): Promise<VUser | null> {
    return null;
  }

  /** Relevé pour le diagnostic, sans jamais afficher la valeur des cookies. */
  async probe(): Promise<string[]> {
    const out: string[] = [];
    this.cookies.clear();
    const home = await fetch(`${this.base}/`, { headers: this.headers(), redirect: "follow" });
    this.keepCookies(home);
    const homeText = await home.text();
    out.push(`page d'accueil : statut ${home.status}, ${homeText.length} car., cookies reçus : ${[...this.cookies.keys()].join(", ") || "aucun"}`);
    this.sessionAt = Date.now();
    const cat = await fetch(`${this.base}/catalog?catalog[]=2050&order=newest_first`, { headers: this.headers(), redirect: "follow" });
    const catText = await cat.text();
    const links = new Set([...catText.matchAll(/\/items\/(\d{6,})/g)].map((m) => m[1])).size;
    const r = parseCatalogPage(catText, this.base);
    out.push(`page catalogue : statut ${cat.status}, ${catText.length} car., ${links} liens d'annonces, ${r.items.length} lues (méthode : ${r.method})`);
    if (r.items[0]) {
      const i = r.items[0];
      out.push(`exemple : « ${i.title} », ${i.price} €, marque ${i.brandTitle ?? "?"}, taille ${i.size ?? "?"}, état ${i.condition ?? "?"}, pays ${i.country ?? "?"}, ${i.photos.length} photo(s)`);
      const raw = itemsFromPayload(nextPayload(catText))[0];
      out.push(`champs d'une annonce du catalogue : ${describe(raw)}`);
      // la fiche de cette annonce
      const ip = await fetch(`${this.base}/items/${i.id}`, { headers: this.headers(), redirect: "follow" });
      const ipText = await ip.text();
      const payload = nextPayload(ipText);
      const objs = objectsAroundId(payload, i.id);
      out.push(`fiche ${i.id} : statut ${ip.status}, ${ipText.length} car., données ${payload.length} car., ${objs.length} objet(s) avec cet id, lue : ${parseItemPage(ipText, i.id, this.base) ? "oui" : "non"}`);
      objs.slice(0, 3).forEach((o, n) => out.push(`fiche, objet ${n + 1} : ${describe(o).slice(0, 1500)}`));
      jsonLd(ipText).slice(0, 3).forEach((o, n) => out.push(`fiche produit ${n + 1} : ${describe(o).slice(0, 1500)}`));
      if (!objs.length) {
        const k = payload.indexOf(String(i.id));
        out.push(`fiche, extrait des données : ${k >= 0 ? payload.slice(Math.max(0, k - 150), k + 250) : "id absent des données"}`);
        out.push(`fiche, repères : ${["self.__next_f", "application/ld+json", "__NEXT_DATA__", "item-details", "data-testid"].filter((x) => ipText.includes(x)).join(", ")}`);
      }
    } else {
      // indices pour adapter la lecture si Vinted a encore changé sa page
      const m = catText.match(/<a\b[^>]*\/items\/\d{6,}[^>]*>/)?.[0];
      out.push(`lien d'annonce brut : ${m ? m.replace(/\s+/g, " ").slice(0, 300) : "aucun"}`);
      const i = catText.indexOf('\\"title\\":');
      out.push(`données brutes : ${i >= 0 ? catText.slice(Math.max(0, i - 120), i + 180).replace(/\s+/g, " ") : "aucune"}`);
    }
    return out;
  }
}
