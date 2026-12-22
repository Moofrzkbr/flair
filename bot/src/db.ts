import { createClient } from "@supabase/supabase-js";
import type { Database } from "@flair/shared";
import { config } from "./config";

const auth = config.auth;

/**
 * Client Supabase du bot.
 * - Mode « compte » : clé publique + connexion avec ton e-mail et ton mot de passe Flair (RLS s'applique).
 * - Mode « clé secrète » : service_role (passe outre RLS). Jamais côté site.
 */
export const db = createClient<Database>(config.supabaseUrl, auth.kind === "service" ? auth.key : config.publishableKey, {
  auth: { persistSession: false, autoRefreshToken: auth.kind === "login" },
  realtime: { params: { eventsPerSecond: 5 } },
});

/** À appeler une fois au démarrage. En mode compte, la session se renouvelle toute seule. */
export async function connect() {
  if (auth.kind !== "login") return;
  const { error } = await db.auth.signInWithPassword({ email: auth.email, password: auth.password });
  if (error) {
    throw new Error(
      /invalid/i.test(error.message)
        ? "Connexion refusée : e-mail ou mot de passe Flair incorrect dans bot/.env (ce sont ceux du site)."
        : `Connexion à Flair impossible : ${error.message}`,
    );
  }
}

/** Journal visible sur la page « État du bot » (et dans la console). */
export async function logEvent(level: "info" | "warn" | "error", message: string, data?: unknown) {
  const line = `[${new Date().toLocaleTimeString("fr-FR")}] ${level.toUpperCase()} ${message}`;
  if (level === "error") console.error(line);
  else console.log(line);
  await db.from("bot_events").insert({ level, message, data: (data ?? null) as never }).then(
    () => undefined,
    () => undefined,
  );
}
