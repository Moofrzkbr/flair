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
    <figure className="mt-12 select-none md:mt-16" aria-label={`Exemple : une veste vendue en général entre ${EX.p25} et ${EX.p75} €, affichée à ${eur(EX.price)}, sous le prix d'achat max de ${eur(EX.maxBuy)}.`}>
      {/* Au-dessus : l'annonce (repère) et, sur ordinateur, la bande des ventes */}
      <div className="relative h-[4.75rem]" aria-hidden>
        <div className="absolute bottom-0 flex -translate-x-1/2 flex-col items-center" style={{ left: X(EX.price) }}>
          <span className="text-xl font-extrabold leading-none tracking-[-0.02em] chiffres md:text-3xl">{eur(EX.price)}</span>
          <span className="mt-1 text-xs text-fil md:text-sm">l&apos;annonce</span>
          <span className="mt-1.5 h-0 w-0 border-x-[8px] border-t-[11px] border-x-transparent border-t-encre" />
        </div>
        <span className="absolute bottom-2 hidden -translate-x-1/2 whitespace-nowrap text-sm text-fil md:block" style={{ left: bandCenter }}>
          la moitié des ventes, entre {EX.p25} et {EX.p75} €
        </span>
      </div>

      {/* Le ruban de mesure */}
      <div className="relative mt-1 h-12 rounded-xs bg-ruban md:h-14" aria-hidden>
        <span className="absolute inset-y-0 bg-ruban-encre/15" style={{ left: X(EX.p25), width: `calc(${X(EX.p75)} - ${X(EX.p25)})` }} />
        {Array.from({ length: HI - LO + 1 }, (_, i) => (
          <span key={i} className="absolute top-0 w-px bg-ruban-encre" style={{ left: `${(i / (HI - LO)) * 100}%`, height: i % 5 === 0 ? "45%" : "22%" }} />
        ))}
        {[10, 15, 20, 25, 30, 35].map((v) => (
          <span key={v} className="absolute bottom-1 -translate-x-1/2 text-micro font-bold text-ruban-encre chiffres" style={{ left: X(v) }}>{v}</span>
        ))}
        <span className="absolute inset-y-0 w-[3px] -translate-x-1/2 bg-ruban-encre" style={{ left: X(EX.median) }} />
        <span className="absolute -top-2 -bottom-3 w-1 -translate-x-1/2 bg-ruban-encre" style={{ left: X(EX.maxBuy) }} />
        <span className="absolute top-0 h-[38%] w-[1.5px] -translate-x-1/2 bg-ruban-encre" style={{ left: X(EX.price) }} />
      </div>

      {/* Dessous : le prix d'achat max et la médiane */}
      <figcaption className="relative mt-4 h-12 text-xs text-fil md:text-sm">
        <span className="absolute top-0 -translate-x-[6px] whitespace-nowrap" style={{ left: X(EX.maxBuy) }}>
          <span className="block font-bold text-encre chiffres">achat max {eur(EX.maxBuy)}</span>
          au-delà, la marge tombe sous 8 €
        </span>
        <span className="absolute top-0 hidden -translate-x-1/2 whitespace-nowrap md:block" style={{ left: X(EX.median) }}>
          <span className="block font-bold text-encre">médiane {EX.median} €</span>
          des articles vendus
        </span>
      </figcaption>
      <p className="mt-2 text-xs text-fil md:hidden">Bande foncée : la moitié des ventes, entre {EX.p25} et {EX.p75} €. Trait fin : la médiane, {EX.median} €.</p>
    </figure>
  );
}

export default function Landing() {
  return (
    <div className="pt-sur min-h-dvh">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Wordmark />
        <nav className="flex items-center gap-1 text-sm font-medium">
          <Link href="/a-propos" className="hidden h-11 items-center px-3 text-fil hover:text-encre sm:inline-flex">Risques et limites</Link>
          <ButtonLink href="/connexion" variant="secondaire">Se connecter</ButtonLink>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-20">
        <section className="pt-10 md:pt-20">
          <h1 className="max-w-[16ch] text-4xl font-extrabold leading-[0.95] tracking-[-0.045em] md:text-[5.5rem]">
            Achète seulement ce qui se revend.
          </h1>
          <p className="mt-6 max-w-[52ch] text-lg text-fil">
            Flair surveille les vêtements mis en vente sur Vinted, mesure ce qui part vraiment et à quel prix,
            puis te dit pour chaque annonce jusqu&apos;où tu peux payer en gardant ta marge.
          </p>
          <HeroReglet />
        </section>

        <section className="mt-20 grid gap-10 border-t border-trait pt-10 md:grid-cols-[14rem_1fr]">
          <h2 className="text-xl font-extrabold tracking-[-0.02em]">Ce que fait Flair</h2>
          <dl className="grid gap-8 md:grid-cols-3">
            <div>
              <dt className="font-bold">Le feed, à la seconde</dt>
              <dd className="mt-1 text-fil">Les nouvelles annonces qui passent tes filtres arrivent sur ton téléphone avec le prix total, la marge estimée et le prix d&apos;achat max.</dd>
            </div>
            <div>
              <dt className="font-bold">Jarvis trouve les niches</dt>
              <dd className="mt-1 text-fil">Il observe les ventes de chaque marque et catégorie, puis classe les niches par vitesse de vente, marge et concurrence. La formule du score est visible et réglable.</dd>
            </div>
            <div>
              <dt className="font-bold">Ton bénéfice suivi</dt>
              <dd className="mt-1 text-fil">Chaque achat, chaque vente, chaque frais. Tu sais où tu en es de ton objectif du mois et quel article dort trop longtemps.</dd>
            </div>
          </dl>
        </section>

        <section className="mt-16 grid gap-6 border-t border-trait pt-10 md:grid-cols-[14rem_1fr]">
          <h2 className="text-xl font-extrabold tracking-[-0.02em]">Ce qu&apos;il ne fait pas</h2>
          <p className="max-w-[62ch] text-fil">
            Flair n&apos;achète jamais à ta place, n&apos;envoie aucun message automatique et n&apos;utilise ni faux comptes ni proxys.
            Chaque achat se confirme par toi, sur Vinted. L&apos;outil n&apos;est pas affilié à Vinted.{" "}
            <Link href="/a-propos" className="font-semibold text-encre underline decoration-ruban decoration-2 underline-offset-4">Lire les risques</Link>
          </p>
        </section>
      </main>
    </div>
  );
}
