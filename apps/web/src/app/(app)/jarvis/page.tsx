import type { Metadata } from "next";
import Link from "next/link";
import type { NicheRank } from "@flair/shared";
import { supabaseServer } from "@/lib/supabase/server";
import { EmptyState, PageHeader } from "@/components/ui";
import { eurCourt, eurSigne, pct } from "@/lib/format";

export const metadata: Metadata = { title: "Jarvis" };

const delai = (h: number | null) => (h === null ? "—" : h < 48 ? `${Math.round(h)} h` : `${Math.round(h / 24)} j`);

/** Barre de note 0-100 : on voit d'où vient le score. */
function Note({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="flex justify-between">
        <span className="etiquette !text-[10px]">{label}</span>
        <span className="text-[11px] text-encre chiffres">{value}</span>
      </div>
      <div className="mt-1 h-1 bg-toile-2" aria-hidden>
        <div className="h-full bg-encre/70" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

function NicheRow({ n, rang }: { n: NicheRank; rang: number }) {
  const top = (n.score ?? 0) >= 75;
  return (
    <li className={`hud grid gap-4 rounded-md bg-toile p-4 ring-1 md:grid-cols-[3rem_1fr_9rem_14rem] md:items-center ${top ? "ring-ruban/50" : "ring-trait"}`}>
      <div className="flex items-baseline gap-3 md:block">
        <span className="etiquette">#{String(rang).padStart(2, "0")}</span>
        <p className={`text-3xl leading-none chiffres ${top ? "text-ruban-texte" : "text-encre"}`} aria-label={`Score ${n.score ?? 0} sur 100`}>
          {n.score ?? 0}
        </p>
      </div>

      <div className="min-w-0">
        <p className="truncate font-semibold tracking-[-0.01em]">{n.label}</p>
        <p className="truncate text-sm text-fil">
          {[n.brand, n.category, n.size ? `taille ${n.size}` : null].filter(Boolean).join(" · ")}
        </p>
        <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
          <div className="flex gap-1"><dt className="text-fil">Ventes 30 j</dt><dd className="chiffres">{n.sold}</dd></div>
          <div className="flex gap-1"><dt className="text-fil">En vente</dt><dd className="chiffres">{n.active}</dd></div>
          <div className="flex gap-1"><dt className="text-fil">Part en</dt><dd className="chiffres">{delai(n.median_hours_to_sell)}</dd></div>
          {n.trend_pct !== null ? (
            <div className="flex gap-1">
              <dt className="text-fil">Tendance 7 j</dt>
              <dd className={`chiffres ${n.trend_pct > 0 ? "text-ruban-texte" : n.trend_pct < 0 ? "text-perte" : ""}`}>{pct(n.trend_pct)}</dd>
            </div>
          ) : null}
        </dl>
      </div>

      <div className="chiffres text-sm">
        <p className="flex justify-between gap-2 md:block"><span className="etiquette !text-[10px] md:block">Revente médiane</span>{n.sold_median !== null ? eurCourt(Number(n.sold_median)) : "—"}</p>
        <p className="mt-1 flex justify-between gap-2 md:block"><span className="etiquette !text-[10px] md:block">Achat typique</span>{n.buy_typical !== null ? eurCourt(Number(n.buy_typical)) : "—"}</p>
        <p className={`mt-1 flex justify-between gap-2 md:block ${n.est_margin !== null && n.est_margin < 0 ? "text-perte" : ""}`}>
          <span className="etiquette !text-[10px] md:block">Marge estimée</span>{n.est_margin !== null ? eurSigne(Number(n.est_margin)) : "—"}
        </p>
      </div>

      <div className="grid gap-2">
        <Note label="Demande" value={n.note_demande} />
        <Note label="Marge" value={n.note_marge} />
        <Note label="Concurrence" value={n.note_concurrence} />
        {n.buy_typical !== null ? (
          <Link
            href={`/filtres?${new URLSearchParams({ nom: n.label, marque: n.brand ?? "", taille: n.size ?? "", max: String(Math.floor(Number(n.buy_typical))) })}`}
            className="mt-1 text-xs text-encre underline decoration-ruban underline-offset-4"
          >
            Surveiller cette niche
          </Link>
        ) : null}
      </div>
    </li>
  );
}

export default async function JarvisPage() {
  const sb = await supabaseServer();
  const [{ data }, { data: settings }] = await Promise.all([
    sb.rpc("niche_ranking", { p_days: 30, p_min_sales: 5 }),
    sb.from("user_settings").select("score_weights").maybeSingle(),
  ]);
  const niches = data ?? [];
  const w = settings?.score_weights ?? { demande: 0.4, marge: 0.35, concurrence: 0.25 };
  const montantes = niches.filter((n) => (n.trend_pct ?? 0) >= 25).sort((a, b) => (b.trend_pct ?? 0) - (a.trend_pct ?? 0)).slice(0, 5);

  return (
    <>
      <PageHeader title="Jarvis">
        Les niches de vêtements qui se revendent, trouvées toutes seules à partir des ventes observées sur Vinted France.
      </PageHeader>

      {niches.length === 0 ? (
        <EmptyState title="Jarvis a besoin d'observer le marché quelques jours">
          <p>
            Le bot parcourt le catalogue Vêtements de Vinted France et note chaque annonce, puis repasse dessus pour voir lesquelles partent.
            Une niche apparaît ici dès que Jarvis a vu au moins 5 ventes dans la même marque et la même catégorie.
            Compte 3 à 7 jours après le premier démarrage du bot pour un classement fiable.
          </p>
        </EmptyState>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_18rem]">
          <ol className="flex flex-col gap-2">
            {niches.slice(0, 50).map((n, i) => <NicheRow key={n.niche_id} n={n} rang={i + 1} />)}
          </ol>

          <aside className="flex flex-col gap-4">
            <section className="rounded-md bg-toile p-4 ring-1 ring-trait">
              <h2 className="etiquette">Comment le score est calculé</h2>
              <p className="mt-2 text-sm text-fil">
                Chaque niche reçoit trois notes de 0 à 100 en se comparant aux autres, puis une moyenne pondérée :
              </p>
              <ul className="mt-2 flex flex-col gap-1 text-sm">
                <li className="flex justify-between"><span>Demande (ventes par jour)</span><span className="chiffres">{Math.round(w.demande * 100)} %</span></li>
                <li className="flex justify-between"><span>Marge (revente − achat − frais)</span><span className="chiffres">{Math.round(w.marge * 100)} %</span></li>
                <li className="flex justify-between"><span>Concurrence (annonces par vente)</span><span className="chiffres">{Math.round(w.concurrence * 100)} %</span></li>
              </ul>
              <p className="mt-3 text-xs text-fil">
                Les chiffres sont calculés par la base de données, pas par une IA. <Link href="/reglages" className="text-encre underline decoration-ruban underline-offset-4">Changer les poids</Link>
              </p>
            </section>

            {montantes.length ? (
              <section className="rounded-md bg-toile p-4 ring-1 ring-trait">
                <h2 className="etiquette">Niches qui montent</h2>
                <ul className="mt-2 flex flex-col gap-1.5 text-sm">
                  {montantes.map((n) => (
                    <li key={n.niche_id} className="flex justify-between gap-2">
                      <span className="truncate">{n.label}</span>
                      <span className="shrink-0 text-ruban-texte chiffres">{pct(n.trend_pct ?? 0)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </aside>
        </div>
      )}
    </>
  );
}
