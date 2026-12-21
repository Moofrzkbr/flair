import type { Metadata } from "next";
import { supabaseServer } from "@/lib/supabase/server";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { LiveFeed } from "./live-feed";

export const metadata: Metadata = { title: "Feed" };

export default async function FeedPage() {
  const sb = await supabaseServer();
  const { data: claims } = await sb.auth.getClaims();
  const userId = claims?.claims.sub ?? "";
  const [{ data: filterRows }, { data: bot }, { data: feed }, { data: settings }] = await Promise.all([
    sb.from("filters").select("id, name, is_active").order("created_at"),
    sb.from("bot_status").select("heartbeat_at").eq("id", "main").maybeSingle(),
    sb.rpc("feed", { p_limit: 40 }),
    sb.from("user_settings").select("channels").maybeSingle(),
  ]);

  const botSeen = Boolean(bot);
  const hasFilters = (filterRows ?? []).some((f) => f.is_active);
  const rows = feed ?? [];

  return (
    <>
      <PageHeader title="Feed">Les nouvelles annonces qui passent tes filtres, à la seconde où le bot les voit.</PageHeader>
      {rows.length === 0 && !(botSeen && hasFilters) ? (
        <EmptyState
          title="Le feed se remplit dès que le bot tourne"
          steps={[
            {
              title: "Installer le bot sur ton PC Windows",
              text: "Une commande PowerShell installe tout. Le site affichera « Bot en ligne » en haut de l'écran.",
              done: botSeen,
            },
            {
              title: "Créer un filtre",
              text: "Mots-clés, marques, tailles, prix max. Jarvis t'en proposera à partir des niches qui montent.",
              done: hasFilters,
            },
            {
              title: "Activer les notifications",
              text: "Sur iPhone, ajoute d'abord Flair à l'écran d'accueil.",
            },
          ]}
          actions={
            <>
              <ButtonLink href="/filtres">Créer un filtre</ButtonLink>
              <ButtonLink href="/bot" variant="secondaire">Voir l&apos;état du bot</ButtonLink>
            </>
          }
        />
      ) : (
        <LiveFeed
          initial={rows}
          filters={(filterRows ?? []).map((f) => ({ id: f.id, name: f.name }))}
          userId={userId}
          sound={settings?.channels?.sound ?? true}
        />
      )}
    </>
  );
}
