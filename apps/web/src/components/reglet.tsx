import { eurCourt } from "@/lib/format";

/**
 * Le « réglet de prix » : l'élément signature de Flair.
 * Une règle graduée qui montre la fourchette des prix VENDUS de la niche
 * (P25 → P75, médiane en trait fort), le prix de l'annonce (repère en encre)
 * et le prix d'achat max (trait ruban). On voit en une seconde si c'est une affaire.
 */
export interface RegletProps {
  p25: number;
  median: number;
  p75: number;
  price: number;
  maxBuy?: number | null;
  /** Nombre de ventes observées : affiché pour rappeler la fiabilité */
  sample?: number;
  className?: string;
}

const TICKS = 24;

export function Reglet({ p25, median, p75, price, maxBuy, sample, className }: RegletProps) {
  // Domaine : de 0,5×P25 à 1,25×P75, élargi si le prix ou le max sortent de la règle.
  const lo = Math.max(0, Math.min(p25 * 0.5, price * 0.9, maxBuy ?? Infinity));
  const hi = Math.max(p75 * 1.25, price * 1.05);
  // Positions en % : la règle s'adapte à la largeur de la carte sans déformer les repères.
  const x = (v: number) => `${3 + ((v - lo) / (hi - lo || 1)) * 94}%`;
  const w = (a: number, b: number) => `${Math.max(0.5, ((b - a) / (hi - lo || 1)) * 94)}%`;

  const label =
    `Prix ${eurCourt(price)}. Ventes de la niche : 25 % sous ${eurCourt(p25)}, médiane ${eurCourt(median)}, 75 % sous ${eurCourt(p75)}` +
    (maxBuy ? `. Prix d'achat max ${eurCourt(maxBuy)}.` : ".");

  return (
    <figure className={className} aria-label={label} role="img">
      <svg className="block h-[30px] w-full overflow-visible" aria-hidden>
        {/* Bande P25–P75 : là où se vend la moitié des articles */}
        <rect x={x(p25)} y={11} width={w(p25, p75)} height={8} fill="var(--trait-fort)" opacity={0.55} />
        {/* Graduations du ruban */}
        <line x1="3%" x2="97%" y1={19} y2={19} stroke="var(--trait-fort)" />
        {Array.from({ length: TICKS + 1 }, (_, i) => {
          const tx = `${3 + (i / TICKS) * 94}%`;
          return <line key={i} x1={tx} x2={tx} y1={19} y2={i % 4 === 0 ? 25 : 22} stroke="var(--trait-fort)" />;
        })}
        {/* Médiane des ventes */}
        <line x1={x(median)} x2={x(median)} y1={8} y2={25} stroke="var(--fil)" strokeWidth={1.5} />
        {/* Prix d'achat max : au-delà, on ne gagne plus assez */}
        {maxBuy ? <line x1={x(maxBuy)} x2={x(maxBuy)} y1={5} y2={25} stroke="var(--ruban)" strokeWidth={2} /> : null}
        {/* L'annonce : un repère triangulaire posé sur la règle */}
        <svg x={x(price)} y={0} overflow="visible">
          <path d="M -5 1 L 5 1 L 0 9 Z" fill="var(--encre)" />
          <line x1={0} x2={0} y1={9} y2={19} stroke="var(--encre)" strokeWidth={1.5} />
        </svg>
      </svg>
      <figcaption className="mt-1 flex justify-between gap-1 whitespace-nowrap text-[10.5px] text-fil chiffres">
        <span>{eurCourt(p25)}</span>
        <span className="text-encre">méd. {eurCourt(median)}{sample ? <span className="font-normal text-fil"> ({sample} ventes)</span> : null}</span>
        <span>{eurCourt(p75)}</span>
      </figcaption>
    </figure>
  );
}
