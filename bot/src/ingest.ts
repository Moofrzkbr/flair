/**
 * Enregistrement des annonces (CONTRAT-BOT §2.3) dans l'ordre « vitesse d'abord » :
 * vendeur → annonce → match + alerte → (plus tard) fiche détaillée et photos.
 */
import {
  buyerFee, discountVsMarket, estimatedMargin, inQuietHours, inSchedule, matchesFilter, maxBuyPrice, verdict,
  type Filter, type ListingSignals,
} from "@flair/shared";
import { db, logEvent } from "./db";
import { brandFor, categoryFor, isRealBrand, nicheFor } from "./refs";
import { marketFor, nicheScore, state } from "./state";
import { sendDiscord, sendTelegram, type AlertPayload } from "./notify";
import type { VItem } from "./vinted/types";

/** Annonces qui correspondent à un filtre et dont il faut la fiche détaillée */
export const detailQueue: number[] = [];

const RE_LOT = /\blot\b|\bx\s?[2-9]\b|vide[- ]dressing/i;
const RE_HURRY = /d[ée]m[ée]nag|urgent|tout doit partir|vide[- ]dressing/i;
const today = () => new Date().toISOString().slice(0, 10);

async function signalsFor(item: VItem, hasBrand: boolean, medianPrice: number | null, counterfeitBrand: boolean): Promise<ListingSignals> {
  const s: ListingSignals = {};
  if (!hasBrand) {
    const { data } = await db.rpc("guess_brand", { p_text: item.title });
    const g = data?.[0];
    if (g && g.written.toLowerCase() !== g.name.toLowerCase()) s.misspelled_brand = g.written;
  }
  const lot = item.title.match(/\bx\s?([2-9])\b|lot de (\d+)/i);
  if (RE_LOT.test(item.title)) s.lot = { pieces: Number(lot?.[1] ?? lot?.[2] ?? 0) || 2 };
  if (RE_HURRY.test(`${item.title} ${item.description ?? ""}`)) s.seller_in_hurry = true;
  if (counterfeitBrand) {
    s.counterfeit_risk = medianPrice && item.price < medianPrice * 0.4 ? "eleve" : item.photos.length < 3 ? "impossible" : "moyen";
  }
  return s;
}

/**
 * Traite une page de résultats. `forFilter` : recherche lancée pour un filtre précis
 * (on n'enregistre alors que ce qui passe un filtre).
 */
export async function ingest(items: VItem[], forFilter = false) {
  if (!items.length || !state.settings) return 0;
  const ids = items.map((i) => i.id);
  const { data: known } = await db.from("listings").select("id").in("id", ids);
  const seen = new Set((known ?? []).map((k) => k.id));
  const fresh = items.filter((i) => !seen.has(i.id) && i.state === "active");
  if (state.marketToday.day !== today()) state.marketToday = { day: today(), count: 0 };
  const cap = Number(process.env.MARKET_MAX_PER_DAY ?? 6000);

  const shipping = Number(state.settings.default_shipping);
  const minMargin = Number(state.settings.min_margin);
  const now = new Date();
  const filters = state.filters.filter((f) => inSchedule(f.schedule, now));
  let saved = 0;

  for (const item of fresh) {
    const brand = await brandFor(item);
    const cat = await categoryFor(item);
    const nicheId = await nicheFor(brand, cat);
    const market = await marketFor(nicheId);
    const resale = market?.median ?? null;
    const sample = market?.sample ?? 0;
    const margin = resale !== null && sample >= 5 ? estimatedMargin(item.price, shipping, resale) : null;
    const signals = await signalsFor(item, Boolean(brand), resale, brand?.counterfeit_risk ?? false);

    const input = {
      title: item.title, description: item.description, brandName: brand?.name ?? item.brandTitle,
      brandId: brand?.id ?? null, vintedBrandId: item.vintedBrandId, categoryId: cat?.id ?? null,
      vintedCatalogId: item.vintedCatalogId, vintedSizeId: item.vintedSizeId, size: item.size, condition: item.condition,
      price: item.price, country: item.country, photoCount: item.photos.length, misspelled: Boolean(signals.misspelled_brand),
      margin, nicheScore: null as number | null,
    };
    const needScore = filters.some((f) => f.criteria.min_score != null);
    if (needScore) input.nicheScore = await nicheScore(nicheId);
    const matched = filters.filter((f) => matchesFilter(input, f.criteria));

    // Plafond journalier des annonces « marché » pour rester sous 500 Mo
    const market_only = matched.length === 0;
    if (market_only && (forFilter || !isRealBrand(item.brandTitle) || state.marketToday.count >= cap)) continue;

    if (item.seller) await db.from("sellers").upsert({ id: item.seller.id, login: item.seller.login }, { onConflict: "id" });
    const { error } = await db.from("listings").upsert(
      {
        id: item.id, url: item.url, title: item.title, price: item.price, currency: item.currency,
        buyer_fee: buyerFee(item.price), shipping_estimate: shipping,
        brand_id: brand?.id ?? null, brand_raw: item.brandTitle, category_id: cat?.id ?? null, niche_id: nicheId,
        size: item.size, condition: item.condition, first_photo_url: item.photos[0]?.thumb ?? item.photos[0]?.url ?? null,
        photo_count: item.photos.length, posted_at: item.postedAt?.toISOString() ?? null,
        seller_id: item.seller?.id ?? null, country: item.country ?? "FR", favourites_count: item.favourites,
        signals: signals as never,
      },
      { onConflict: "id" },
    );
    if (error) {
      await logEvent("warn", `Annonce ${item.id} non enregistrée : ${error.message}`);
      continue;
    }
    saved++;
    state.listings.push(Date.now());
    if (market_only) state.marketToday.count++;

    for (const f of matched) await onMatch(item, f, { margin, resale, sample, brand: brand?.name ?? item.brandTitle, shipping, minMargin });
    if (matched.length) detailQueue.push(item.id);
  }
  return saved;
}

async function onMatch(
  item: VItem,
  f: Filter,
  m: { margin: number | null; resale: number | null; sample: number; brand: string | null; shipping: number; minMargin: number },
) {
  const minMargin = f.criteria.min_margin ?? m.minMargin;
  const maxBuy = m.resale !== null && m.sample >= 5 ? maxBuyPrice(m.resale, minMargin, m.shipping) : null;
  const v = verdict(m.margin, minMargin, m.sample);
  await db.from("filter_matches").upsert(
    {
      filter_id: f.id, listing_id: item.id, user_id: state.userId,
      est_resale: m.resale, est_margin: m.margin, max_buy_price: maxBuy,
      discount_pct: m.resale ? discountVsMarket(item.price, m.resale) : null, verdict: v,
    },
    { onConflict: "filter_id,listing_id" },
  );
  if (f.alert_level === "silencieux") return;

  const s = state.settings!;
  const quiet = inQuietHours(s.quiet_hours, new Date()) && f.alert_level !== "pepite";
  const total = Number((item.price + buyerFee(item.price) + m.shipping).toFixed(2));
  const channels = quiet ? [] : (["push", "discord", "telegram"] as const).filter((c) => s.channels?.[c]);
  await db.from("alerts").insert({
    user_id: state.userId, listing_id: item.id, filter_id: f.id, kind: "nouvelle_annonce", level: f.alert_level,
    title: `${m.brand ? `${m.brand} · ` : ""}${item.title}`.slice(0, 200),
    body: `${total.toFixed(2).replace(".", ",")} € tout compris${m.margin !== null ? ` · marge ${m.margin.toFixed(2).replace(".", ",")} €` : ""}`,
    channels: [...channels],
  });
  if (quiet) return;

  const payload: AlertPayload = {
    title: item.title, brand: m.brand, price: item.price, total, margin: m.margin, maxBuy, verdict: v, url: item.url,
    photos: item.photos.map((p) => p.url), filterName: f.name, description: item.description,
  };
  try {
    if (s.channels?.discord && s.discord_webhook) await sendDiscord(s.discord_webhook, payload);
    if (s.channels?.telegram && s.telegram_chat_id) await sendTelegram(s.telegram_chat_id, payload);
  } catch (e) {
    await logEvent("warn", `Envoi de l'alerte impossible : ${(e as Error).message}`);
  }
}

/** Complète une annonce avec sa fiche détaillée (description, toutes les photos, vendeur). */
export async function applyDetails(item: VItem) {
  await db
    .from("listings")
    .update({
      description: item.description, color: item.color, material: item.material,
      favourites_count: item.favourites, views_count: item.views, photo_count: item.photos.length || undefined,
      details_fetched_at: new Date().toISOString(), last_checked_at: new Date().toISOString(),
    })
    .eq("id", item.id);
  if (item.photos.length) {
    await db.from("listing_photos").upsert(
      item.photos.map((p, i) => ({ listing_id: item.id, position: i, url: p.url, thumb_url: p.thumb, width: p.width, height: p.height })),
      { onConflict: "listing_id,position" },
    );
  }
}
