import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Filtres" };

export default function FiltresPage() {
  return (
    <>
      <PageHeader title="Filtres">Ce que le bot doit te signaler. Chaque filtre a son propre niveau d&apos;alerte.</PageHeader>
      <EmptyState title="Aucun filtre pour l'instant">
        <p>L&apos;éditeur de filtres (mots-clés, marques, tailles, prix, import d&apos;une URL de recherche Vinted) arrive en phase 2, avec le feed en temps réel.</p>
      </EmptyState>
    </>
  );
}
