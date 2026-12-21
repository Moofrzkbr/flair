/**
 * Détection des ventes (CONTRAT-BOT §2.4) : le bot repasse sur les annonces actives
 * des niches, de plus en plus rarement avec l'âge (2 h, 12 h, 48 h).
 */
import { buyerFee } from "@flair/shared";
import { db } from "./db";
import type { VItem } from "./vinted/types";

const iso = (msAgo: number) => new Date(Date.now() - msAgo).toISOString();
const H = 3600_000;

let queue: number[] = [];
let filledAt = 0;

/** Prochaine annonce à revérifier (les plus en retard d'abord), ou null. */
export async function nextRecheck(): Promise<number | null> {
  if (!queue.length && Date.now() - filledAt > 60_000) {
    filledAt = Date.now();
    const { data } = await db
      .from("listings")
      .select("id")
      .in("status", ["active", "reserved"])
      .not("niche_id", "is", null)
      .gt("first_seen_at", iso(30 * 24 * H))
      .or(
        [
          `and(first_seen_at.gt.${iso(24 * H)},last_checked_at.lt.${iso(2 * H)})`,
          `and(first_seen_at.lte.${iso(24 * H)},first_seen_at.gt.${iso(7 * 24 * H)},last_checked_at.lt.${iso(12 * H)})`,
          `and(first_seen_at.lte.${iso(7 * 24 * H)},last_checked_at.lt.${iso(48 * H)})`,
        ].join(","),
      )
      .order("last_checked_at", { ascending: true })
      .limit(100);
    queue = (data ?? []).map((r) => r.id);
  }
  return queue.shift() ?? null;
}

/** Applique le résultat d'une revérification. `item` null = l'annonce a disparu. */
export async function applyRecheck(id: number, item: VItem | null) {
  const { data: cur } = await db.from("listings").select("price, status, favourites_count, price_drops").eq("id", id).maybeSingle();
  if (!cur) return;
  const now = new Date().toISOString();
  const status = item ? item.state : "removed";
  const patch: Record<string, unknown> = { last_checked_at: now, status };
  if (status === "sold" && cur.status !== "sold") {
    patch.sold_detected_at = now;
    patch.keep = true; // sert aux statistiques
  }
  if (item && item.price !== Number(cur.price)) {
    patch.price = item.price;
    patch.buyer_fee = buyerFee(item.price);
    if (item.price < Number(cur.price)) patch.price_drops = cur.price_drops + 1;
  }
  if (item?.favourites != null) patch.favourites_count = item.favourites;
  await db.from("listings").update(patch as never).eq("id", id);

  const changed = status !== cur.status || (item && item.price !== Number(cur.price)) || (item?.favourites ?? cur.favourites_count) !== cur.favourites_count;
  if (changed) {
    await db.from("listing_snapshots").insert({ listing_id: id, price: item?.price ?? Number(cur.price), status, favourites_count: item?.favourites ?? null });
  }
  return status;
}
