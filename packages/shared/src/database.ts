/**
 * Types des tables Supabase, utilisés par le site ET le bot.
 * Ils doivent suivre supabase/migrations/. Après une migration :
 *   npx supabase gen types typescript --project-id ibzxjydblfpownxsstkj > packages/shared/src/database.generated.ts
 * puis reporter ici les colonnes changées.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Brand = {
  id: number; vinted_brand_id: number | null; name: string; slug: string;
  counterfeit_risk: boolean; created_at: string;
};
export type Category = {
  id: number; vinted_catalog_id: number; parent_id: number | null; name: string; path: string;
  gender: "femmes" | "hommes" | "enfants" | "mixte" | null;
};
export type Seller = {
  id: number; login: string; rating: number | null; reviews_count: number; country: string | null;
  city: string | null; last_active_at: string | null; member_since: string | null;
  items_count: number | null; updated_at: string;
};
export type Niche = {
  id: number; key: string; brand_id: number; category_id: number; size: string | null;
  label: string; created_at: string;
};
export type ListingStatus = "active" | "reserved" | "sold" | "removed";
export type Condition = "neuf_etiquette" | "neuf" | "tres_bon" | "bon" | "satisfaisant";
export type Listing = {
  id: number; url: string; title: string; description: string | null;
  brand_id: number | null; brand_raw: string | null; category_id: number | null; niche_id: number | null;
  size: string | null; condition: Condition | null; color: string | null; material: string | null;
  price: number; currency: string; buyer_fee: number; shipping_estimate: number; total_price: number;
  country: string; seller_id: number | null; favourites_count: number | null; views_count: number | null;
  photo_count: number; first_photo_url: string | null; status: ListingStatus;
  posted_at: string | null; first_seen_at: string; last_checked_at: string;
  sold_detected_at: string | null; details_fetched_at: string | null; price_drops: number;
  signals: ListingSignals; keep: boolean;
};
/** Signaux calculés par le bot (voir CONTRAT-BOT.md) */
export type ListingSignals = {
  misspelled_brand?: string;   // « carhart » → marque corrigée
  lot?: { pieces: number };
  seller_in_hurry?: boolean;
  counterfeit_risk?: "faible" | "moyen" | "eleve" | "impossible";
  duplicate_of?: number;
};
export type ListingPhoto = {
  listing_id: number; position: number; url: string; thumb_url: string | null;
  width: number | null; height: number | null;
};
export type ListingSnapshot = {
  id: number; listing_id: number; observed_at: string; price: number; status: string;
  favourites_count: number | null;
};
export type NicheStatsDaily = {
  niche_id: number; day: string; active_count: number; new_count: number; sold_count: number;
  sold_p25: number | null; sold_median: number | null; sold_p75: number | null;
  active_p25: number | null; active_median: number | null; active_p75: number | null;
  median_hours_to_sell: number | null;
};
export type AuthReferencePoint = {
  id: number; brand_id: number; area: string; description: string; image_url: string | null;
  created_by: string | null; created_at: string;
};
export type ScoreWeights = { demande: number; marge: number; concurrence: number };
export type UserSettings = {
  user_id: string; monthly_goal: number; min_margin: number; default_shipping: number;
  score_weights: ScoreWeights; bot_interval_s: number;
  quiet_hours: { enabled: boolean; from: string; to: string };
  channels: { push: boolean; sound: boolean; discord: boolean; telegram: boolean };
  discord_webhook: string | null; telegram_chat_id: string | null;
  feature_flags: Record<string, boolean>; theme: "auto" | "clair" | "sombre"; updated_at: string;
};
export type AlertLevel = "silencieux" | "normal" | "pepite";
export type FilterCriteria = {
  keywords?: string[]; exclude?: string[]; brand_ids?: number[]; sizes?: string[];
  conditions?: Condition[]; category_ids?: number[]; colors?: string[]; materials?: string[];
  price_min?: number; price_max?: number; countries?: string[]; min_photos?: number;
  min_rating?: number; min_reviews?: number; min_margin?: number; min_score?: number;
  misspelled_only?: boolean;
  /** Marques écrites en clair : le bot les relie à brands / brand_aliases */
  brands?: string[];
  /** Repris tels quels d'un lien de recherche Vinted importé */
  vinted_brand_ids?: number[]; vinted_catalog_ids?: number[]; vinted_size_ids?: number[];
};
export type Filter = {
  id: string; user_id: string; name: string; is_active: boolean; criteria: FilterCriteria;
  source_url: string | null; schedule: Json | null; alert_level: AlertLevel;
  created_at: string; updated_at: string;
};
export type FilterMatch = {
  filter_id: string; listing_id: number; user_id: string; matched_at: string;
  est_resale: number | null; est_margin: number | null; max_buy_price: number | null;
  discount_pct: number | null; verdict: "pepite" | "bonne_affaire" | "prix_marche" | "trop_cher" | "inconnu" | null;
};
export type Alert = {
  id: number; user_id: string; listing_id: number | null; filter_id: string | null;
  kind: "nouvelle_annonce" | "baisse_prix" | "vendeur_suivi" | "bot_hors_ligne" | "rapport";
  level: AlertLevel; title: string; body: string | null; channels: string[];
  created_at: string; read_at: string | null;
};
export type PushSubscriptionRow = {
  id: number; user_id: string; endpoint: string; p256dh: string; auth: string;
  user_agent: string | null; created_at: string;
};
export type Favorite = { user_id: string; listing_id: number; note: string | null; created_at: string };
export type HiddenItem = { user_id: string; kind: "listing" | "seller" | "brand"; ref: string; created_at: string };
export type PurchaseLot = {
  id: string; user_id: string; label: string; total_cost: number; source: string; bought_at: string; created_at: string;
};
export type StockStatus =
  | "a_recevoir" | "recu" | "a_photographier" | "en_ligne" | "reserve"
  | "vendu" | "envoye" | "termine" | "litige" | "retour";
export type StockItem = {
  id: string; user_id: string; listing_id: number | null; lot_id: string | null; niche_id: number | null;
  brand_id: number | null; title: string; size: string | null;
  source: "vinted" | "friperie" | "vide_grenier" | "depot_vente" | "lot" | "autre";
  purchase_price: number; purchase_fees: number; inbound_shipping: number; bought_at: string;
  status: StockStatus; location: string | null; listed_price: number | null; listed_at: string | null;
  authenticity: "inconnu" | "authentique" | "contrefacon"; notes: string | null;
  created_at: string; updated_at: string;
};
export type Sale = {
  id: string; user_id: string; stock_item_id: string;
  platform: "vinted" | "leboncoin" | "ebay" | "facebook" | "main_propre" | "autre";
  sale_price: number; platform_fees: number; shipping_cost: number; sold_at: string; created_at: string;
};
export type Expense = {
  id: string; user_id: string; label: string;
  category: "emballage" | "transport" | "abonnement" | "materiel" | "autre";
  amount: number; spent_at: string; created_at: string;
};
export type AiState = "pret" | "occupe" | "pause_ram" | "hors_ligne";
export type BotStatus = {
  id: string; version: string | null; started_at: string | null; heartbeat_at: string;
  last_request_at: string | null; listings_last_hour: number; requests_last_hour: number;
  errors_last_hour: number; backoff_until: string | null; ram_free_mb: number | null;
  ram_total_mb: number | null; disk_free_gb: number | null; ai_state: AiState;
  ai_model_text: string | null; ai_model_vision: string | null; ai_avg_ms: number | null;
  message: string | null; details: Json;
};
export type BotCommandName = "redemarrer" | "mettre_a_jour" | "pause" | "reprendre" | "diagnostic";
export type BotCommand = {
  id: number; user_id: string; command: BotCommandName;
  status: "en_attente" | "en_cours" | "termine" | "echec"; result: string | null;
  created_at: string; picked_at: string | null; done_at: string | null;
};
export type BotEvent = {
  id: number; at: string; level: "debug" | "info" | "warn" | "error"; source: string;
  message: string; data: Json | null;
};
export type AiJobKind = "chat" | "scan_terrain" | "authenticite" | "annonce" | "studio_photo" | "coach_photo" | "rapport";
export type AiJob = {
  id: string; user_id: string; kind: AiJobKind; priority: number;
  status: "en_attente" | "en_cours" | "termine" | "echec" | "annule";
  input: Json; result: Json | null; error: string | null; model: string | null;
  duration_ms: number | null; ram_used_mb: number | null;
  created_at: string; started_at: string | null; finished_at: string | null;
};

// ---------------------------------------------------------------------------
// Forme attendue par supabase-js (createClient<Database>)
// ---------------------------------------------------------------------------
type Table<Row, Required extends keyof Row = never> = {
  Row: Row;
  Insert: Partial<Row> & Pick<Row, Required>;
  Update: Partial<Row>;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      brands: Table<Brand, "name" | "slug">;
      brand_aliases: Table<{ id: number; brand_id: number; alias: string; kind: string }, "brand_id" | "alias">;
      categories: Table<Category, "vinted_catalog_id" | "name" | "path">;
      sellers: Table<Seller, "id" | "login">;
      niches: Table<Niche, "key" | "brand_id" | "category_id" | "label">;
      listings: Table<Listing, "id" | "url" | "title" | "price">;
      listing_photos: Table<ListingPhoto, "listing_id" | "position" | "url">;
      listing_snapshots: Table<ListingSnapshot, "listing_id" | "price" | "status">;
      niche_stats_daily: Table<NicheStatsDaily, "niche_id" | "day">;
      auth_reference_points: Table<AuthReferencePoint, "brand_id" | "area" | "description">;
      user_settings: Table<UserSettings, "user_id">;
      filters: Table<Filter, "name">;
      filter_matches: Table<FilterMatch, "filter_id" | "listing_id" | "user_id">;
      alerts: Table<Alert, "user_id" | "title">;
      push_subscriptions: Table<PushSubscriptionRow, "endpoint" | "p256dh" | "auth">;
      favorites: Table<Favorite, "listing_id">;
      hidden_items: Table<HiddenItem, "kind" | "ref">;
      purchase_lots: Table<PurchaseLot, "label" | "total_cost">;
      stock_items: Table<StockItem, "title">;
      sales: Table<Sale, "stock_item_id" | "sale_price">;
      expenses: Table<Expense, "label" | "amount">;
      bot_status: Table<BotStatus>;
      bot_commands: Table<BotCommand, "command">;
      bot_events: Table<BotEvent, "message">;
      ai_jobs: Table<AiJob, "kind">;
    };
    Views: { [_ in never]: never };
    Functions: {
      refresh_niche_stats: { Args: { p_day?: string }; Returns: number };
      claim_ai_job: { Args: Record<PropertyKey, never>; Returns: AiJob[] };
      guess_brand: { Args: { p_text: string }; Returns: { brand_id: number; name: string; written: string; score: number }[] };
      niche_ranking: { Args: { p_days?: number; p_min_sales?: number }; Returns: NicheRank[] };
      niche_history: {
        Args: { p_niche: number; p_days?: number };
        Returns: { day: string; sold: number; active: number; sold_median: number | null; active_median: number | null }[];
      };
      feed: {
        Args: { p_limit?: number; p_before?: string | null; p_filter?: string | null; p_sort?: string };
        Returns: FeedRow[];
      };
      storage_usage: {
        Args: Record<PropertyKey, never>;
        Returns: { database_bytes: number; limit_bytes: number; listings_count: number; snapshots_count: number }[];
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

/** Une ligne renvoyée par la fonction SQL feed() */
export type FeedRow = {
  listing_id: number; matched_at: string; filter_id: string; filter_name: string | null;
  url: string; title: string; brand: string | null; size: string | null; condition: string | null;
  photo_url: string | null; photo_count: number; price: number; total_price: number;
  seen_at: string; status: string;
  seller_login: string | null; seller_rating: number | null; seller_reviews: number | null;
  verdict: "pepite" | "bonne_affaire" | "prix_marche" | "trop_cher" | "inconnu" | null;
  est_margin: number | null; max_buy_price: number | null; discount_pct: number | null;
  sold_p25: number | null; sold_median: number | null; sold_p75: number | null;
  sold_sample: number | null; median_hours_to_sell: number | null;
  counterfeit_risk: "faible" | "moyen" | "eleve" | "impossible" | null;
  misspelled_brand: string | null; favorite: boolean;
};

/** Une ligne de niche_ranking() : tous les chiffres sont calculés en SQL */
export type NicheRank = {
  niche_id: number; label: string; brand: string | null; category: string | null; size: string | null;
  sold: number; sold_per_day: number; active: number; sold_median: number | null; buy_typical: number | null;
  est_margin: number | null; median_hours_to_sell: number | null; trend_pct: number | null;
  note_demande: number; note_marge: number; note_concurrence: number; score: number | null;
};
