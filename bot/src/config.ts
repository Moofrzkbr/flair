/**
 * Configuration du bot, lue dans bot/.env (jamais commité).
 * Voir bot/.env.example pour la liste commentée.
 */
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

export const BOT_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const envFile = join(BOT_DIR, ".env");
if (existsSync(envFile)) process.loadEnvFile(envFile);

const req = (k: string) => {
  const v = process.env[k]?.trim();
  if (!v) throw new Error(`Il manque ${k} dans bot/.env (voir bot/.env.example).`);
  return v;
};
const opt = (k: string, d: string) => process.env[k]?.trim() || d;
const list = (k: string, d: string) => opt(k, d).split(",").map((x) => Number(x.trim())).filter((n) => n > 0);

export const config = {
  supabaseUrl: opt("SUPABASE_URL", "https://ibzxjydblfpownxsstkj.supabase.co"),
  get serviceKey() {
    return req("SUPABASE_SERVICE_ROLE_KEY");
  },
  vintedBase: opt("VINTED_BASE_URL", "https://www.vinted.fr"),
  /** Identité envoyée à Vinted. Honnête par défaut : pas d'usurpation de navigateur. */
  userAgent: opt("VINTED_USER_AGENT", "FlairBot/0.1 (outil personnel de veille, 1 requete toutes les quelques secondes)"),
  /** Catalogues de départ : Femmes > Vêtements (4) et Hommes > Vêtements (2050). */
  seedCatalogs: list("VINTED_CATALOG_IDS", "4,2050"),
  ollamaUrl: opt("OLLAMA_URL", "http://127.0.0.1:11434"),
  aiModelText: opt("AI_MODEL_TEXT", "qwen2.5:3b"),
  aiEnabled: opt("AI_ENABLED", "1") === "1",
  telegramToken: process.env.TELEGRAM_BOT_TOKEN?.trim() || null,
  siteUrl: opt("SITE_URL", "https://flair-vinted.vercel.app"),
  /** RAM libre sous laquelle l'IA se met en pause (Mo) */
  aiMinFreeMb: Number(opt("AI_MIN_FREE_MB", "1536")),
};
