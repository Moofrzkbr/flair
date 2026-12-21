import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Achats et ventes" };

export default function AchatsPage() {
  return (
    <>
      <PageHeader title="Achats et ventes">Ton stock, tes ventes et ton bénéfice du mois face à l&apos;objectif de 500 €.</PageHeader>
      <EmptyState title="Aucun article dans ton stock">
        <p>Dès qu&apos;un achat est confirmé depuis le feed, il arrive ici avec son prix, ses frais et sa niche. Tu pourras aussi ajouter un article acheté en friperie ou en vide-grenier.</p>
      </EmptyState>
    </>
  );
}
