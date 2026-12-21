import Link from "next/link";
import { Wordmark } from "@/components/wordmark";
import { ButtonLink } from "@/components/ui";
import { eur } from "@/lib/format";

/**
 * Page publique. Le héros est l'objet signature du produit : le réglet de prix,
 * présenté en grand et annoté, parce que c'est ce qui fait gagner de l'argent.
 */
const EX = { p25: 18, median: 24, p75: 31, price: 13.9, maxBuy: 15.5 };
const LO = 6, HI = 40;
const X = (v: number) => `${((v - LO) / (HI - LO)) * 100}%`;

function HeroReglet() {
  const bandCenter = `calc((${X(EX.p25)} + ${X(EX.p75)}) / 2)`;
  return (
    <figure
      className="hud mt-12 select-none rounded-md bg-toile/80 px-4 pb-5 pt-4 ring-1 ring-trait backdrop-blur-sm md:mt-16 md:px-8 md:pb-8 md:pt-6"
      aria-label={`Exemple : une veste vendue en général entre ${EX.p25} et ${EX.p75} €, affichée à ${eur(EX.price)}, sous le prix d'achat max de ${eur(EX.maxBuy)}.`}
    >
      <div className="flex items-center justify-between" aria-hidden>
        <span className="etiquette truncate">Veste en jean · M</span>
        <span className="etiquette inline-flex items-center gap-2 !text-ruban-texte">
          <span className="voyant h-1.5 w-1.5 rounded-full bg-ruban" />Exemple
        </span>
      </div>

      {/* Au-dessus : l'annonce (repère) et, sur ordinateur, la bande des ventes */}
      <div className="relative mt-6 h-[4.75rem]" aria-hidden>
        <div className="absolute bottom-0 flex -translate-x-1/2 flex-col items-center" style={{ left: X(EX.price) }}>
          <span className="text-xl leading-none text-encre chiffres md:text-4xl">{eur(EX.price)}</span>
          <span className="etiquette mt-1.5">l&apos;annonce</span>
          <span className="mt-1.5 h-0 w-0 border-x-[7px] border-t-[10px] border-x-transparent border-t-encre" />
        </div>
        <span className="etiquette absolute bottom-2 hidden -translate-x-1/2 whitespace-nowrap md:block" style={{ left: bandCenter }}>
          50 % des ventes · {EX.p25}–{EX.p75} €
        </span>
      </div>

      {/* La règle graduée */}
      <div className="relative mt-1 h-12 overflow-hidden rounded-xs border border-trait-fort bg-craie md:h-14" aria-hidden>
        <span className="absolute inset-y-0 bg-ruban/15" style={{ left: X(EX.p25), width: `calc(${X(EX.p75)} - ${X(EX.p25)})` }} />
        {Array.from({ length: HI - LO + 1 }, (_, i) => (
          <span key={i} className="absolute top-0 w-px bg-trait-fort" style={{ left: `${(i / (HI - LO)) * 100}%`, height: i % 5 === 0 ? "45%" : "22%" }} />
        ))}
        {[10, 15, 20, 25, 30, 35].map((v) => (
          <span key={v} className="absolute bottom-1 -translate-x-1/2 text-[10px] text-fil chiffres" style={{ left: X(v) }}>{v}</span>
        ))}
        <span className="absolute inset-y-0 w-px -translate-x-1/2 bg-encre" style={{ left: X(EX.median) }} />
        <span className="absolute inset-y-0 w-[2px] -translate-x-1/2 bg-ruban shadow-[0_0_14px_2px_var(--lueur)]" style={{ left: X(EX.maxBuy) }} />
        <span className="absolute top-0 h-[38%] w-[1.5px] -translate-x-1/2 bg-encre" style={{ left: X(EX.price) }} />
        {/* Balayage : la lecture se fait en continu */}
        <span className="balayage pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-encre/[0.06] to-transparent" />
      </div>

      {/* Dessous : le prix d'achat max et la médiane */}
      <figcaption className="relative mt-4 h-12 text-xs text-fil md:text-sm">
        <span className="absolute top-0 -translate-x-[6px] whitespace-nowrap" style={{ left: X(EX.maxBuy) }}>
          <span className="block text-ruban-texte chiffres">achat max {eur(EX.maxBuy)}</span>
          au-delà, marge &lt; 8 €
        </span>
        <span className="absolute top-0 hidden -translate-x-1/2 whitespace-nowrap md:block" style={{ left: X(EX.median) }}>
          <span className="block text-encre chiffres">médiane {EX.median} €</span>
          des articles vendus
        </span>
      </figcaption>
      <p className="mt-2 text-xs text-fil md:hidden">Zone éclairée : la moitié des ventes, entre {EX.p25} et {EX.p75} €. Trait blanc : la médiane, {EX.median} €.</p>
    </figure>
  );
}

const MODULES = [
  { n: "01", t: "Le feed, à la seconde", d: "Les nouvelles annonces qui passent tes filtres arrivent sur ton téléphone avec le prix total, la marge estimée et le prix d'achat max." },
  { n: "02", t: "Jarvis trouve les niches", d: "Il observe les ventes de chaque marque et catégorie, puis classe les niches par vitesse de vente, marge et concurrence. La formule du score est visible et réglable." },
  { n: "03", t: "Ton bénéfice suivi", d: "Chaque achat, chaque vente, chaque frais. Tu sais où tu en es de ton objectif du mois et quel article dort trop longtemps." },
];

export default function Landing() {
  return (
    <div className="pt-sur min-h-dvh">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between border-b border-trait px-5">
        <Wordmark />
        <nav className="flex items-center gap-1 text-sm font-medium">
          <ButtonLink href="/connexion" variant="secondaire">Se connecter</ButtonLink>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-20">
        <section className="pt-10 md:pt-20">
          <p className="etiquette inline-flex items-center gap-2">
            <span className="h-px w-6 bg-ruban" aria-hidden />Vinted · vêtements · France
          </p>
          <h1 className="mt-5 max-w-[15ch] text-[2.75rem] font-semibold leading-[0.92] tracking-[-0.055em] md:text-[6rem]">
            Achète seulement ce qui <span className="text-ruban-texte">se revend.</span>
          </h1>
          <p className="mt-6 max-w-[52ch] text-lg text-fil">
            Flair surveille les vêtements mis en vente sur Vinted, mesure ce qui part vraiment et à quel prix,
            puis te dit pour chaque annonce jusqu&apos;où tu peux payer en gardant ta marge.
          </p>
          <div className="mt-8 flex flex-wrap gap-2">
            <ButtonLink href="/connexion" variant="ruban">Ouvrir le tableau de bord</ButtonLink>
            <ButtonLink href="/a-propos" variant="secondaire">Risques et limites</ButtonLink>
          </div>
          <HeroReglet />
        </section>

        <section className="mt-20">
          <h2 className="etiquette">Ce que fait Flair</h2>
          <ol className="mt-4 grid gap-px overflow-hidden rounded-md bg-trait ring-1 ring-trait md:grid-cols-3">
            {MODULES.map((m) => (
              <li key={m.n} className="bg-toile p-5 md:p-6">
                <span className="text-sm text-ruban-texte chiffres">{m.n}</span>
                <h3 className="mt-6 text-lg font-semibold tracking-[-0.02em]">{m.t}</h3>
                <p className="mt-2 text-fil">{m.d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-16 grid gap-6 border-t border-trait pt-10 md:grid-cols-[14rem_1fr]">
          <h2 className="etiquette pt-1">Ce qu&apos;il ne fait pas</h2>
          <p className="max-w-[62ch] text-fil">
            Flair n&apos;achète jamais à ta place, n&apos;envoie aucun message automatique et n&apos;utilise ni faux comptes ni proxys.
            Chaque achat se confirme par toi, sur Vinted. L&apos;outil n&apos;est pas affilié à Vinted.{" "}
            <Link href="/a-propos" className="text-encre underline decoration-ruban decoration-2 underline-offset-4">Lire les risques</Link>
          </p>
        </section>
      </main>
    </div>
  );
}
