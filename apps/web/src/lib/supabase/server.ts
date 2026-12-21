import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@flair/shared";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";

/** Client Supabase côté serveur : lit la session depuis les cookies de la requête. */
export async function supabaseServer() {
  const store = await cookies();
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (toSet) => {
        // Dans un Server Component on ne peut pas écrire de cookie : le proxy s'en charge.
        try {
          toSet.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {}
      },
    },
  });
}
