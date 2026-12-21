"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@flair/shared";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";

let client: ReturnType<typeof createBrowserClient<Database>> | undefined;

/** Client Supabase du navigateur (un seul par onglet, il porte aussi le temps réel). */
export function supabaseBrowser() {
  client ??= createBrowserClient<Database>(SUPABASE_URL, SUPABASE_KEY);
  return client;
}
