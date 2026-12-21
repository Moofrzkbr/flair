import { notFound } from "next/navigation";
import type { ListingView } from "@/lib/listing-view";
import { ListingCard } from "@/components/listing-card";
import { Reglet } from "@/components/reglet";
import { Button, EmptyState, PageHeader, Panel } from "@/components/ui";
import { ThemeSwitch } from "@/components/theme-switch";

/**
 * Référence visuelle du design system (DESIGN.md).
 * N'existe qu'en développement : en production, cette page renvoie 404.
 * Les valeurs ci-dessous servent à juger la mise en page ; elles ne sont jamais montrées dans le produit.
 */

// Silhouettes de vêtements dessinées (aucune photo réelle dans la référence)
const SHAPES: Record<string, { bg: string; fg: string; d: string }> = {
  veste: { bg: "#d9d1c4", fg: "#7a5233", d: "M150 120l60-30h60l60 30 50 200-60 20-20-110v280H180V200l-20 110-60-20z" },
  pull: { bg: "#c9ccd3", fg: "#1f2a44", d: "M160 130l50-30h60l50 30 60 220-55 15-35-130v265H190V215l-35 130-55-15z" },
  jean: { bg: "#e4e1da", fg: "#2c4766", d: "M170 110h140l20 420h-75l-15-300-15 300h-75z" },
  doudoune: { bg: "#d6d6cf", fg: "#141414", d: "M140 140l70-40h60l70 40 40 210-60 10-10-90v240H170V270l-10 90-60-10z" },
};
const PHOTO = (k: string) => {
  const s = SHAPES[k]!;
  return `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 600"><rect width="480" height="600" fill="${s.bg}"/><path d="${s.d}" fill="${s.fg}"/></svg>`)}`;
};

type Base = Omit<ListingView, "id" | "title" | "brand" | "price" | "totalPrice" | "verdict" | "margin" | "maxBuy" | "discountPct" | "market">;

function exemples(now: number): ListingView[] {
  const base: Base = {
    url: "#", size: "M", condition: "tres_bon", photoUrl: null, photoCount: 6, seenAt: now - 4000,
    seller: { login: "exemple", rating: 4.9, reviews: 132 }, speed: "rapide", counterfeitRisk: null, misspelledBrand: null,
  };
  return [
    { ...base, id: 1, photoUrl: PHOTO("veste"), title: "Veste Detroit marron vintage", brand: "Carhartt", price: 12, totalPrice: 16.3, verdict: "pepite", margin: 21.4, maxBuy: 27.1, discountPct: -54, market: { p25: 28, median: 38, p75: 46, sample: 41 }, misspelledBrand: "carhart" },
    { ...base, id: 2, photoUrl: PHOTO("pull"), title: "Pull col camionneur bleu marine", brand: "Ralph Lauren", size: "L", price: 19, totalPrice: 24.15, verdict: "bonne_affaire", margin: 9.2, maxBuy: 25.4, discountPct: -21, market: { p25: 26, median: 31, p75: 38, sample: 87 }, speed: "reguliere", seenAt: now - 47000 },
    { ...base, id: 3, photoUrl: PHOTO("jean"), title: "Jean 501 brut", brand: "Levi's", size: "W32 L32", price: 22, totalPrice: 27.3, verdict: "prix_marche", margin: 2.1, maxBuy: 20.9, discountPct: -4, market: { p25: 21, median: 29, p75: 35, sample: 156 }, seenAt: now - 260000 },
    { ...base, id: 4, photoUrl: PHOTO("doudoune"), title: "Doudoune Nuptse 700", brand: "The North Face", size: "S", price: 95, totalPrice: 104.9, verdict: "trop_cher", margin: -18.6, maxBuy: 72.5, discountPct: 12, market: { p25: 70, median: 88, p75: 110, sample: 23 }, counterfeitRisk: "moyen", speed: "lente", seenAt: now - 3600_000 * 3 },
    { ...base, id: 5, photoUrl: null, photoCount: 1, title: "Chemise lin écrue", brand: null, price: 8, totalPrice: 12.6, verdict: "inconnu", margin: null, maxBuy: null, discountPct: null, market: null, speed: null, condition: "bon", seenAt: now - 12000 },
  ];
}

export default async function DesignSystemPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  // eslint-disable-next-line react-hooks/purity -- page de référence, rendue à la demande
  const list = exemples(Date.now());
  return (
    <>
      <PageHeader title="Design system" actions={<ThemeSwitch />}>Référence des composants (développement uniquement).</PageHeader>

      <h2 className="mb-3 text-lg font-semibold">Cartes d&apos;annonce</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {list.map((l, i) => <ListingCard key={l.id} l={l} fresh={i === 0} />)}
      </div>

      <h2 className="mb-3 mt-10 text-lg font-semibold">Réglet de prix</h2>
      <Panel className="max-w-md">
        <Reglet p25={28} median={38} p75={46} price={16.3} maxBuy={27.1} sample={41} />
      </Panel>

      <h2 className="mb-3 mt-10 text-lg font-semibold">Boutons</h2>
      <div className="flex flex-wrap gap-2">
        <Button>Acheter sur Vinted</Button>
        <Button variant="ruban">Activer les alertes</Button>
        <Button variant="secondaire">Masquer</Button>
        <Button variant="discret">Annuler</Button>
        <Button disabled>Désactivé</Button>
      </div>

      <h2 className="mb-3 mt-10 text-lg font-semibold">État vide</h2>
      <EmptyState title="Aucun filtre pour l'instant" steps={[{ title: "Étape faite", text: "Exemple.", done: true }, { title: "Étape à faire", text: "Exemple." }]} />
    </>
  );
}
