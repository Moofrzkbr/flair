import type { ListingView } from "@/lib/listing-view";
import { CONDITION_LABEL } from "@/lib/listing-view";
import { eur, eurCourt, eurSigne, pct } from "@/lib/format";
import { Reglet } from "./reglet";
import { Age } from "./age";
import { IconPhotos } from "./icons";

const VERDICT: Record<ListingView["verdict"], { label: string; cls: string } | null> = {
  pepite: { label: "Pépite", cls: "bg-ruban text-ruban-encre" },
  bonne_affaire: { label: "Bonne affaire", cls: "bg-encre text-toile" },
  prix_marche: { label: "Prix du marché", cls: "bg-toile text-encre" },
  trop_cher: { label: "Trop cher", cls: "bg-toile text-perte" },
  inconnu: null,
};

const SPEED: Record<NonNullable<ListingView["speed"]>, string> = {
  rapide: "part vite",
  reguliere: "part en quelques jours",
  lente: "part lentement",
};

/**
 * Carte d'annonce du feed. La photo est la star ; les chiffres sont alignés ;
 * le réglet dit en un coup d'œil où se situe le prix dans la niche.
 */
export function ListingCard({ l, fresh = false }: { l: ListingView; fresh?: boolean }) {
  const v = VERDICT[l.verdict];
  return (
    <article
      className={`group relative flex flex-col overflow-hidden rounded-md bg-toile shadow-1 ring-1 ring-trait ${fresh ? "anim-pose" : ""}`}
      aria-label={`${l.brand ?? "Sans marque"} ${l.title}, ${eur(l.totalPrice)}`}
    >
      <a href={l.url} target="_blank" rel="noopener noreferrer" className="relative block aspect-[4/5] bg-toile-2">
        {l.photoUrl ? (
          // Miniature servie par Vinted : on ne copie jamais la photo.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={l.photoUrl} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
        ) : null}
        <Age from={l.seenAt} className="absolute left-2 top-2 rounded-xs bg-toile/95 px-1.5 py-0.5 text-xs font-semibold text-encre chiffres" />
        {l.photoCount > 1 ? (
          <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-xs bg-toile/95 px-1.5 py-0.5 text-xs text-encre chiffres">
            <IconPhotos width={12} height={12} />
            {l.photoCount}
          </span>
        ) : null}
        {v ? (
          <span className={`absolute bottom-2 left-2 rounded-xs px-1.5 py-0.5 text-xs font-bold ${v.cls}`}>{v.label}</span>
        ) : null}
      </a>

      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="min-w-0">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate text-sm font-bold text-encre">{l.brand ?? "Sans marque"}</p>
            {l.size ? <p className="shrink-0 text-xs font-medium text-fil">{l.size}</p> : null}
          </div>
          <p className="truncate text-sm text-fil">{l.title}</p>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 chiffres">
          <p className="text-lg font-bold leading-tight tracking-[-0.02em] text-encre sm:text-xl" title={`${eurCourt(l.price)} + protection acheteurs + port`}>
            {eur(l.totalPrice)}
          </p>
          {l.margin !== null ? (
            <p className={`text-sm font-bold ${l.margin < 0 ? "text-perte" : "text-encre"}`}>
              {eurSigne(l.margin)}<span className="sr-only"> de marge estimée</span>
            </p>
          ) : null}
          <p className="flex w-full justify-between text-micro text-fil" aria-hidden>
            <span>frais et port inclus</span>
            {l.margin !== null ? <span>marge</span> : null}
          </p>
        </div>

        {l.market ? (
          <Reglet p25={l.market.p25} median={l.market.median} p75={l.market.p75} price={l.totalPrice} maxBuy={l.maxBuy} />
        ) : (
          <p className="rounded-sm bg-toile-2 px-2 py-1.5 text-xs text-fil">Pas encore assez de ventes observées pour estimer le prix.</p>
        )}

        <dl className="mt-auto grid grid-cols-2 gap-x-3 gap-y-1 border-t border-trait pt-2 text-xs">
          {l.maxBuy !== null ? (
            <div><dt className="text-fil">Achat max</dt><dd className="font-semibold text-encre">{eur(l.maxBuy)}</dd></div>
          ) : null}
          {l.discountPct !== null ? (
            <div><dt className="text-fil">Vs marché</dt><dd className={`font-semibold ${l.discountPct <= 0 ? "text-encre" : "text-perte"}`}>{pct(l.discountPct)}</dd></div>
          ) : null}
          {l.speed ? <div className="col-span-2 text-fil">Niche : {SPEED[l.speed]}{l.market ? `, ${l.market.sample} ventes vues` : ""}</div> : null}
          {l.condition ? <div className="col-span-2 text-fil">{CONDITION_LABEL[l.condition] ?? l.condition}</div> : null}
          {l.misspelledBrand ? (
            <div className="col-span-2"><span className="rounded-xs bg-ruban px-1 font-semibold text-ruban-encre">Mal référencée</span> <span className="text-fil">écrit « {l.misspelledBrand} »</span></div>
          ) : null}
          {l.counterfeitRisk && l.counterfeitRisk !== "faible" ? (
            <div className="col-span-2 text-fil">Contrefaçon : <span className={l.counterfeitRisk === "eleve" ? "font-semibold text-perte" : "font-semibold text-encre"}>risque {l.counterfeitRisk === "impossible" ? "impossible à juger" : l.counterfeitRisk}</span></div>
          ) : null}
        </dl>
      </div>
    </article>
  );
}
