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
    if (res.status === 404 || res.status === 410) return null;
    if (res.status === 429 || res.status === 403) throw new VintedError(res.status, `Vinted demande de ralentir (${res.status}).`);
    if (!res.ok) throw new VintedError(res.status, `Réponse Vinted inattendue (${res.status}).`);
    return res.json();
  }

  async search({ catalogId, page = 1, perPage = 96 }: { catalogId: number; page?: number; perPage?: number }): Promise<VItem[]> {
    const q = new URLSearchParams({ page: String(page), per_page: String(perPage), order: "newest_first", catalog_ids: String(catalogId) });
    const json = await this.getJson(`/api/v2/catalog/items?${q}`);
    // La recherche ne dit pas toujours la catégorie : on note celle qu'on a demandée.
    return parseSearch(json, this.base).map((i) => ({ ...i, vintedCatalogId: i.vintedCatalogId ?? catalogId }));
  }

  async searchQuery(params: Record<string, string | string[]>): Promise<VItem[]> {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) for (const x of Array.isArray(v) ? v : [v]) q.append(k, x);
    q.set("order", "newest_first");
    q.set("per_page", "96");
    q.set("page", "1");
    const json = await this.getJson(`/api/v2/catalog/items?${q}`);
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
    for (const [label, qs] of [
      ["sans catégorie", "page=1&per_page=5&order=newest_first"],
      ["catalogue 4", "page=1&per_page=5&order=newest_first&catalog_ids=4"],
      ["catalogue 2050", "page=1&per_page=5&order=newest_first&catalog_ids=2050"],
    ] as const) {
      const res = await fetch(`${this.base}/api/v2/catalog/items?${qs}`, { headers: this.headers(true) });
      const text = await res.text();
      let detail = `${text.length} caractères, type ${res.headers.get("content-type") ?? "?"}`;
      try {
        const j = JSON.parse(text) as Record<string, unknown>;
        const items = Array.isArray(j.items) ? j.items : null;
        detail += `, clés : ${Object.keys(j).slice(0, 8).join(", ")}${items ? `, ${items.length} annonces` : ""}`;
        if (typeof j.message === "string") detail += `, message : « ${j.message.slice(0, 120)} »`;
        if (items?.[0] && typeof items[0] === "object") detail += `, champs : ${Object.keys(items[0] as object).slice(0, 12).join(", ")}`;
      } catch {
        detail += `, début : « ${text.replace(/\s+/g, " ").slice(0, 120)} »`;
      }
      out.push(`recherche ${label} : statut ${res.status}, ${detail}`);
    }
    return out;
  }

  async getItem(id: number): Promise<VItem | null> {
    const json = (await this.getJson(`/api/v2/items/${id}/details`)) ?? (await this.getJson(`/api/v2/items/${id}`));
    return json ? parseItem(json, this.base) : null;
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
