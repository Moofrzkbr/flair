/**
 * Bot Flair — boucle principale.
 * Une seule page Vinted toutes les `bot_interval_s` secondes (10 minimum), réparties ainsi :
 *   1. fiche détaillée des annonces qui viennent de passer un filtre (prioritaire) ;
 *   2. sinon, à tour de rôle : collecte marché (pour Jarvis), recherches des filtres, revérification des ventes.
 * Sur 429/403, tout s'arrête (pause qui double à chaque refus, 5 min → 2 h).
 */
import type { Filter } from "@flair/shared";
import { config } from "./config";
import { connect, db, logEvent } from "./db";
import { applyDetails, detailQueue, ingest } from "./ingest";
import { applyRecheck, nextRecheck } from "./recheck";
import { knownCatalogs } from "./refs";
import { loadFilters, loadUser, state, watchChanges } from "./state";
import { heartbeat, VERSION } from "./control";
import { aiLoop } from "./ai";
import { VintedHttp } from "./vinted/http";
import { VintedError } from "./vinted/types";

const vinted = new VintedHttp();
vinted.onRequest = (ok) => {
  state.requests.push(Date.now());
  state.lastRequestAt = new Date();
  if (!ok) state.errors.push(Date.now());
};

let catalogs: number[] = [...config.seedCatalogs];
let catIdx = 0;
let filterIdx = 0;
let tickNo = 0;
let busy = false;

/** Paramètres de recherche Vinted pour un filtre */
function queryFor(f: Filter): Record<string, string | string[]> | null {
  if (f.source_url) {
    try {
      const u = new URL(f.source_url);
      const q: Record<string, string[]> = {};
      u.searchParams.forEach((v, k) => (q[k] ??= []).push(v));
      return q;
    } catch {
      /* lien abîmé : on retombe sur les critères */
    }
  }
  const c = f.criteria;
  if (!c.keywords?.length && !c.brands?.length) return null; // la collecte marché suffit
  const q: Record<string, string | string[]> = { search_text: [c.keywords?.[0], c.brands?.[0]].filter(Boolean).join(" ") };
  if (c.price_max != null) q.price_to = String(c.price_max);
  if (c.price_min != null) q.price_from = String(c.price_min);
  if (c.vinted_catalog_ids?.length) q["catalog[]"] = c.vinted_catalog_ids.map(String);
  if (c.vinted_brand_ids?.length) q["brand_ids[]"] = c.vinted_brand_ids.map(String);
  return q;
}

async function marketSearch() {
  const catalogId = catalogs[catIdx++ % catalogs.length];
  const items = await vinted.search({ catalogId });
  const n = await ingest(items);
  state.message = `Collecte : ${items.length} annonces lues, ${n} nouvelles (catalogue ${catalogId})`;
}

async function filterSearch(): Promise<boolean> {
  const candidates = state.filters.map((f) => [f, queryFor(f)] as const).filter(([, q]) => q);
  if (!candidates.length) return false;
  const [f, q] = candidates[filterIdx++ % candidates.length];
  const items = await vinted.searchQuery(q!);
  const n = await ingest(items, true);
  state.message = `Filtre « ${f.name} » : ${items.length} annonces lues, ${n} nouvelles`;
  return true;
}

async function recheck(): Promise<boolean> {
  const id = await nextRecheck();
  if (!id) return false;
  const item = await vinted.getItem(id);
  const status = await applyRecheck(id, item);
  if (status === "sold") state.message = `Vente détectée (annonce ${id})`;
  return true;
}

async function tick() {
  if (state.paused || Date.now() < state.backoffUntil) return;
  busy = true;
  try {
    const detailId = detailQueue.shift();
    if (detailId) {
      const item = await vinted.getItem(detailId);
      if (item) await applyDetails(item);
    } else {
      const slot = tickNo++ % 4;
      if (slot === 2) (await recheck()) || (await marketSearch());
      else if (slot === 0) await marketSearch();
      else (await filterSearch()) || (await marketSearch());
    }
    state.backoffMs = 0;
  } catch (e) {
    state.errors.push(Date.now());
    if (e instanceof VintedError && (e.status === 429 || e.status === 403)) {
      state.backoffMs = Math.min(state.backoffMs ? state.backoffMs * 2 : 5 * 60_000, 2 * 3600_000);
      state.backoffUntil = Date.now() + state.backoffMs;
      await logEvent("warn", `${e.message} Pause de ${Math.round(state.backoffMs / 60_000)} min.`);
    } else {
      await logEvent("error", `Erreur de collecte : ${(e as Error).message}`);
    }
  } finally {
    busy = false;
  }
}

async function main() {
  console.log(`Bot Flair ${VERSION} — démarrage`);
  await connect();
  await loadUser();
  await loadFilters();
  watchChanges();
  catalogs = [...new Set([...config.seedCatalogs, ...(await knownCatalogs())])];
  await logEvent("info", `Bot démarré (version ${VERSION}), ${state.filters.length} filtre(s) actif(s).`);
  await heartbeat();
  setInterval(() => void heartbeat(), 30_000);
  // Les catégories découvertes rejoignent la rotation de la collecte
  setInterval(async () => {
    catalogs = [...new Set([...config.seedCatalogs, ...(await knownCatalogs())])];
  }, 30 * 60_000);
  void aiLoop(() => busy);

  for (;;) {
    const t0 = Date.now();
    await tick();
    // pages publiques complètes : 10 s minimum entre deux pages, pour rester léger
    const interval = Math.max(10, Number(state.settings?.bot_interval_s ?? 10)) * 1000;
    await new Promise((r) => setTimeout(r, Math.max(500, interval - (Date.now() - t0))));
  }
}

for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, async () => {
    await logEvent("info", "Bot arrêté.");
    await db.from("bot_status").update({ message: "Arrêté proprement" }).eq("id", "main");
    process.exit(0);
  });
}

main().catch(async (e) => {
  console.error(e);
  await logEvent("error", `Le bot s'est arrêté : ${(e as Error).message}`).catch(() => undefined);
  process.exit(1);
});
