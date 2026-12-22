/**
 * Accès à Vinted par ses pages publiques, comme un visiteur non connecté.
 * - une session anonyme (cookies posés par la page d'accueil), rien d'autre ;
 * - aucune usurpation d'empreinte, aucun proxy, aucun compte ;
 * - 429 / 403 → VintedError, le planificateur met tout en pause (backoff).
 * Le rythme (une requête toutes les N secondes) est géré par le planificateur.
 */
import { config } from "../config";
import { parseItem, parseSearch, parseUser } from "./parse";
import { VintedError, type VintedSource, type VItem, type VUser } from "./types";

export class VintedHttp implements VintedSource {
  private cookies = new Map<string, string>();
  private sessionAt = 0;
  private userCache = new Map<number, { at: number; user: VUser | null }>();
  /** Appelé à chaque requête (compteurs du battement de cœur) */
  onRequest: (ok: boolean) => void = () => {};

  constructor(private base = config.vintedBase, private ua = config.userAgent) {}

  private headers(json: boolean): Record<string, string> {
    const h: Record<string, string> = {
      "user-agent": this.ua,
      "accept-language": "fr-FR,fr;q=0.9",
      accept: json ? "application/json, text/plain, */*" : "text/html,*/*",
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

  /** Session anonyme renouvelée toutes les 30 minutes ou après un 401. */
  private async session(force = false) {
    if (!force && this.cookies.size && Date.now() - this.sessionAt < 30 * 60_000) return;
    this.cookies.clear();
    const res = await fetch(`${this.base}/`, { headers: this.headers(false), redirect: "follow" });
    this.onRequest(res.ok);
    if (res.status === 429 || res.status === 403) throw new VintedError(res.status, `Vinted refuse l'accès (${res.status}).`);
    this.keepCookies(res);
    await res.arrayBuffer();
    this.sessionAt = Date.now();
  }

  private async getJson(path: string, retry = true): Promise<unknown | null> {
    await this.session();
    const res = await fetch(`${this.base}${path}`, { headers: this.headers(true), signal: AbortSignal.timeout(20_000) });
    this.keepCookies(res);
    this.onRequest(res.ok || res.status === 404);
    if (res.status === 401 && retry) {
      await this.session(true);
      return this.getJson(path, false);
    }
    if (res.status === 404 || res.status === 410) {
      // Une page HTML « introuvable » veut dire que l'ADRESSE de l'API a changé,
      // pas que l'annonce est supprimée : on ne doit surtout rien marquer « retiré ».
      if ((res.headers.get("content-type") ?? "").includes("text/html")) {
        await res.arrayBuffer();
        throw new VintedError(404, `Adresse de l'API Vinted introuvable (${path.split("?")[0]}).`);
      }
      return null;
    }
    if (res.status === 429 || res.status === 403) throw new VintedError(res.status, `Vinted demande de ralentir (${res.status}).`);
    if (!res.ok) throw new VintedError(res.status, `Réponse Vinted inattendue (${res.status}).`);
    return res.json();
  }

  /** Adresses possibles de la recherche (Vinted les déplace parfois). La première qui répond est gardée. */
  static SEARCH_PATHS = [
    process.env.VINTED_SEARCH_PATH?.trim(),
    "/api/v2/catalog/items",
    "/web/api/core/catalog/items",
    "/api/v2/items",
    "/api/v3/catalog/items",
  ].filter((p): p is string => Boolean(p));
  private searchPath: string | null = null;

  private async searchJson(q: URLSearchParams): Promise<unknown | null> {
    if (this.searchPath) return this.getJson(`${this.searchPath}?${q}`);
    let last: unknown = null;
    for (const p of VintedHttp.SEARCH_PATHS) {
      try {
        const json = await this.getJson(`${p}?${q}`);
        if (json && Array.isArray((json as { items?: unknown }).items)) {
          this.searchPath = p;
          return json;
        }
      } catch (e) {
        if (!(e instanceof VintedError) || e.status !== 404) throw e;
        last = e;
      }
    }
    throw last ?? new VintedError(404, "Aucune adresse de recherche Vinted ne répond.");
  }

  async search({ catalogId, page = 1, perPage = 96 }: { catalogId: number; page?: number; perPage?: number }): Promise<VItem[]> {
    const q = new URLSearchParams({ page: String(page), per_page: String(perPage), order: "newest_first", catalog_ids: String(catalogId) });
    const json = await this.searchJson(q);
    // La recherche ne dit pas toujours la catégorie : on note celle qu'on a demandée.
    return parseSearch(json, this.base).map((i) => ({ ...i, vintedCatalogId: i.vintedCatalogId ?? catalogId }));
  }

  async searchQuery(params: Record<string, string | string[]>): Promise<VItem[]> {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) for (const x of Array.isArray(v) ? v : [v]) q.append(k, x);
    q.set("order", "newest_first");
    q.set("per_page", "96");
    q.set("page", "1");
    const json = await this.searchJson(q);
    return parseSearch(json, this.base);
  }

  /**
   * Relevé pour le diagnostic : ce que Vinted renvoie vraiment (statut, type, clés du JSON,
   * nombre d'annonces), sans jamais afficher la valeur des cookies.
   */
  async probe(): Promise<string[]> {
    const out: string[] = [];
    this.cookies.clear();
    const home = await fetch(`${this.base}/`, { headers: this.headers(false), redirect: "follow" });
    this.keepCookies(home);
    const homeText = await home.text();
    out.push(`page d'accueil : statut ${home.status}, ${homeText.length} caractères, cookies reçus : ${[...this.cookies.keys()].join(", ") || "aucun"}`);
    this.sessionAt = Date.now();
    // Adresses d'API citées dans le code de la page d'accueil (indice si Vinted a déménagé)
    const found = [...new Set([...homeText.matchAll(/["'`](\/(?:web\/)?api\/[a-z0-9_\/.-]{3,80})/gi)].map((m) => m[1]))];
    const useful = found.filter((p) => /catalog|item|search/i.test(p)).slice(0, 15);
    out.push(`adresses d'API vues dans la page : ${found.length} (${useful.join(" ; ") || "aucune utile"})`);
    // La page publique du catalogue (celle du navigateur) contient-elle les annonces ?
    const cat = await fetch(`${this.base}/catalog?catalog[]=2050&order=newest_first`, { headers: this.headers(false), redirect: "follow" });
    const catText = await cat.text();
    const links = new Set([...catText.matchAll(/\/items\/(\d{6,})-/g)].map((m) => m[1])).size;
    const jsonItems = (catText.match(/"id":\d{6,},"title":"/g) ?? []).length;
    const prices = (catText.match(/"price":\{"amount":"/g) ?? []).length;
    out.push(`page catalogue : statut ${cat.status}, ${catText.length} car., ${links} liens d'annonces, ${jsonItems} annonces en JSON, ${prices} prix`);
    const marks = ["__NEXT_DATA__", "self.__next_f", "application/json", "catalogItems", "item-box"].filter((m) => catText.includes(m));
    out.push(`page catalogue, repères : ${marks.join(", ") || "aucun"}`);
    const qs = "page=1&per_page=5&order=newest_first&catalog_ids=2050";
    for (const p of VintedHttp.SEARCH_PATHS) {
      const res = await fetch(`${this.base}${p}?${qs}`, { headers: this.headers(true) });
      const text = await res.text();
      let detail = `${text.length} car., ${res.headers.get("content-type")?.split(";")[0] ?? "?"}`;
      try {
        const j = JSON.parse(text) as Record<string, unknown>;
        const items = Array.isArray(j.items) ? j.items : null;
        detail += `, clés : ${Object.keys(j).slice(0, 8).join(", ")}${items ? `, ${items.length} annonces` : ""}`;
        if (typeof j.message === "string") detail += `, message : « ${j.message.slice(0, 120)} »`;
        if (items?.[0] && typeof items[0] === "object") detail += `, champs : ${Object.keys(items[0] as object).slice(0, 12).join(", ")}`;
      } catch {
        const title = text.match(/<title>([^<]{0,80})/i)?.[1];
        detail += title ? `, titre : « ${title.trim()} »` : "";
      }
      out.push(`${p} : statut ${res.status}, ${detail}`);
    }
    return out;
  }

  async getItem(id: number): Promise<VItem | null> {
    for (const p of [`/api/v2/items/${id}/details`, `/api/v2/items/${id}`]) {
      try {
        const json = await this.getJson(p);
        return json ? parseItem(json, this.base) : null;
      } catch (e) {
        if (!(e instanceof VintedError) || e.status !== 404) throw e;
      }
    }
    // aucune adresse ne marche : on ne conclut rien (surtout pas « supprimée »)
    throw new VintedError(404, "Adresse de la fiche Vinted introuvable.");
  }

  async getUser(id: number): Promise<VUser | null> {
    const hit = this.userCache.get(id);
    if (hit && Date.now() - hit.at < 24 * 3600_000) return hit.user;
    const json = await this.getJson(`/api/v2/users/${id}`);
    const user = json ? parseUser(json) : null;
    this.userCache.set(id, { at: Date.now(), user });
    if (this.userCache.size > 5000) this.userCache.delete(this.userCache.keys().next().value!);
    return user;
  }
}
