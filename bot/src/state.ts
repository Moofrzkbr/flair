/**
 * État partagé du bot : réglages, filtres, compteurs, cache des prix de marché.
 */
import type { Filter, UserSettings } from "@flair/shared";
import { db, logEvent } from "./db";

export const state = {
  userId: "",
  settings: null as UserSettings | null,
  filters: [] as Filter[],
  paused: false,
  backoffUntil: 0,
  backoffMs: 0,
  startedAt: new Date(),
  lastRequestAt: null as Date | null,
  /** horodatages des 60 dernières minutes */
  requests: [] as number[],
  errors: [] as number[],
  listings: [] as number[],
  /** annonces de marché (sans filtre) enregistrées aujourd'hui, pour le plafond journalier */
  marketToday: { day: "", count: 0 },
  message: "Démarrage…",
};

export const hourCount = (arr: number[]) => {
  const limit = Date.now() - 3600_000;
  while (arr.length && arr[0] < limit) arr.shift();
  return arr.length;
};

export async function loadUser() {
  const { data, error } = await db.from("user_settings").select("*").limit(1).maybeSingle();
  if (error) throw new Error(`Lecture des réglages impossible : ${error.message}`);
  if (!data) throw new Error("Aucun compte sur le site. Crée d'abord ton compte sur flair-vinted.vercel.app.");
  state.userId = data.user_id;
  state.settings = data;
}

export async function loadFilters() {
  const { data } = await db.from("filters").select("*").eq("user_id", state.userId).eq("is_active", true);
  state.filters = data ?? [];
}

/** Les filtres et les réglages se mettent à jour en temps réel, sans redémarrer. */
export function watchChanges() {
  db.channel("bot-config")
    .on("postgres_changes", { event: "*", schema: "public", table: "filters" }, () => void loadFilters())
    .on("postgres_changes", { event: "*", schema: "public", table: "user_settings" }, () => void loadUser())
    .subscribe((status) => {
      if (status === "CHANNEL_ERROR") void logEvent("warn", "Temps réel indisponible : relecture des filtres toutes les 5 minutes.");
    });
  setInterval(() => void loadFilters(), 5 * 60_000).unref();
  setInterval(() => void loadUser().catch(() => undefined), 5 * 60_000).unref();
}

/** Prix de marché d'une niche (dernier jour calculé + ventes sur 30 jours), cache 10 min. */
type Market = { p25: number | null; median: number | null; p75: number | null; sample: number; at: number };
const markets = new Map<number, Market>();

export async function marketFor(nicheId: number | null): Promise<Market | null> {
  if (!nicheId) return null;
  const hit = markets.get(nicheId);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit;
  const since = new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10);
  const { data } = await db
    .from("niche_stats_daily")
    .select("day, sold_count, sold_p25, sold_median, sold_p75")
    .eq("niche_id", nicheId)
    .gte("day", since)
    .order("day", { ascending: false });
  const rows = data ?? [];
  const last = rows[0];
  const m: Market = {
    p25: last?.sold_p25 != null ? Number(last.sold_p25) : null,
    median: last?.sold_median != null ? Number(last.sold_median) : null,
    p75: last?.sold_p75 != null ? Number(last.sold_p75) : null,
    sample: rows.reduce((a, r) => a + r.sold_count, 0),
    at: Date.now(),
  };
  markets.set(nicheId, m);
  if (markets.size > 20000) markets.clear();
  return m;
}

/** Scores Jarvis par niche (pour le critère « score minimum »), relus toutes les 30 min. */
let scores = { at: 0, map: new Map<number, number>() };
export async function nicheScore(nicheId: number | null): Promise<number | null> {
  if (!nicheId) return null;
  if (Date.now() - scores.at > 30 * 60_000) {
    const { data } = await db.rpc("niche_ranking", { p_days: 30, p_min_sales: 5 });
    scores = { at: Date.now(), map: new Map((data ?? []).map((r) => [r.niche_id, r.score ?? 0])) };
  }
  return scores.map.get(nicheId) ?? null;
}
