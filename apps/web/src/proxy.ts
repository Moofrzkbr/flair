import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@flair/shared";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/env";

/**
 * S'exécute avant chaque page :
 * 1. rafraîchit la session Supabase (le cookie reste valide des semaines sur le téléphone) ;
 * 2. renvoie vers /connexion si on ouvre une page privée sans être connecté.
 */
const PUBLIC_PATHS = ["/", "/connexion", "/a-propos", "/installer", "/auth/callback"];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet, headers) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const isLoggedIn = Boolean(data?.claims);
  const path = request.nextUrl.pathname;
  // La page de référence du design system n'existe qu'en développement.
  const isPublic = PUBLIC_PATHS.includes(path) || (process.env.NODE_ENV === "development" && path === "/design-system");

  if (!isLoggedIn && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/connexion";
    url.searchParams.set("suite", path);
    return NextResponse.redirect(url);
  }
  if (isLoggedIn && path === "/connexion") {
    const url = request.nextUrl.clone();
    url.pathname = "/feed";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  // Tout sauf les fichiers statiques, le service worker et les icônes
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|icons/|.*\\.(?:svg|png|jpg|webp)$).*)"],
};
