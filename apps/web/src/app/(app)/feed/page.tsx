import type { Metadata } from "next";
import { supabaseServer } from "@/lib/supabase/server";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Feed" };

export default async function FeedPage() {
  const sb = await supabaseServer();
  const [{ count: filters }, { data: bot }, { count: matches }] = await Promise.all([
    sb.from("filters").select("id", { count: "exact", head: true }).eq("is_active", true),
    sb.from("bot_status").select("heartbeat_at").eq("id", "main").maybeSingle(),
    sb.from("filter_matches").select("listing_id", { count: "exact", head: true }),
  ]);

  const botSeen = Boolean(bot);
  const hasFilters = (filters ?? 0) > 0;

  return (
    <>
      <PageHeader title="Feed">Les nouvelles annonces qui passent tes filtres, à la seconde où le bot les voit.</PageHeader>
      {(matches ?? 0) === 0 ? (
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
        <p className="text-fil">Le feed en temps réel arrive en phase 2.</p>
      )}
    </>
  );
}
