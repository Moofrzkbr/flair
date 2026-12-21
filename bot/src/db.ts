import { createClient } from "@supabase/supabase-js";
import type { Database } from "@flair/shared";
import { config } from "./config";

/** Client Supabase du bot : clé service_role (passe outre RLS). Jamais côté site. */
export const db = createClient<Database>(config.supabaseUrl, config.serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
  realtime: { params: { eventsPerSecond: 5 } },
});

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
