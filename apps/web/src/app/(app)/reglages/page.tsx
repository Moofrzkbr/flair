import type { Metadata } from "next";
import { supabaseServer } from "@/lib/supabase/server";
import { octets } from "@/lib/format";
import { PageHeader, Panel } from "@/components/ui";
import { ThemeSwitch } from "@/components/theme-switch";
import { SettingsForm } from "./settings-form";
import { AlertsForm } from "./alerts-form";
import { SignOut } from "./sign-out";

export const metadata: Metadata = { title: "Réglages" };

export default async function ReglagesPage() {
  const sb = await supabaseServer();
  const [{ data: claims }, { data: settings }, { data: usage }] = await Promise.all([
    sb.auth.getClaims(),
    sb.from("user_settings").select("*").maybeSingle(),
    sb.rpc("storage_usage"),
  ]);
  const u = usage?.[0];
  const usedPct = u ? Math.min(100, (u.database_bytes / u.limit_bytes) * 100) : 0;
  const email = typeof claims?.claims?.email === "string" ? claims.claims.email : null;

  return (
    <>
      <PageHeader title="Réglages" />
      <div className="grid max-w-3xl gap-4">
        <Panel aria-labelledby="t-calc">
          <h2 id="t-calc" className="font-semibold">Calcul des marges</h2>
          <p className="mt-1 text-sm text-fil">Ces valeurs servent au prix d&apos;achat max affiché sur chaque annonce.</p>
          {settings ? <SettingsForm initial={settings} /> : <p className="mt-3 text-sm text-perte">Réglages introuvables pour ce compte.</p>}
        </Panel>

        <Panel aria-labelledby="t-alertes">
          <h2 id="t-alertes" className="font-semibold">Alertes</h2>
          <p className="mt-1 text-sm text-fil">Où le bot te prévient quand une annonce passe un filtre.</p>
          {settings ? <AlertsForm initial={settings} /> : null}
        </Panel>

        <Panel aria-labelledby="t-theme">
          <h2 id="t-theme" className="mb-3 font-semibold">Apparence</h2>
          <ThemeSwitch />
        </Panel>

        <Panel aria-labelledby="t-stock">
          <h2 id="t-stock" className="font-semibold">Espace de la base</h2>
          {u ? (
            <>
              <p className="mt-1 text-sm text-fil chiffres">
                {octets(u.database_bytes)} utilisés sur {octets(u.limit_bytes)} (offre gratuite Supabase). {u.listings_count.toLocaleString("fr-FR")} annonces, {u.snapshots_count.toLocaleString("fr-FR")} relevés.
              </p>
              {/* Jauge façon ruban : graduée, se remplit en encre, passe en rouge au-delà de 80 % */}
              <div className="relative mt-3 h-3 rounded-xs bg-toile-2 ring-1 ring-trait" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(usedPct)} aria-label="Espace utilisé">
                <div className={`h-full rounded-xs ${usedPct > 80 ? "bg-perte" : "bg-encre"}`} style={{ width: `${Math.max(usedPct, 1)}%` }} />
              </div>
              <p className="mt-2 text-xs text-fil">Les annonces sans intérêt sont purgées après 30 jours ; les statistiques des niches sont gardées.</p>
            </>
          ) : (
            <p className="mt-1 text-sm text-fil">Mesure indisponible.</p>
          )}
        </Panel>

        <Panel aria-labelledby="t-compte">
          <h2 id="t-compte" className="font-semibold">Compte</h2>
          <p className="mt-1 text-sm text-fil">Connecté en tant que {email ?? "…"}</p>
          <div className="mt-3"><SignOut /></div>
        </Panel>
      </div>
    </>
  );
}
