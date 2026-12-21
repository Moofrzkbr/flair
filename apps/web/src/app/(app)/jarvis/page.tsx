import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Jarvis" };

export default function JarvisPage() {
  return (
    <>
      <PageHeader title="Jarvis">
        Jarvis repère tout seul les niches de vêtements qui se revendent : quelle marque, quel type de pièce, à quel prix, en combien de jours.
      </PageHeader>
      <EmptyState title="Jarvis a besoin d'observer le marché quelques jours">
        <p>
          Le bot parcourt le catalogue Vêtements de Vinted France et note chaque annonce, puis repasse dessus pour voir lesquelles partent.
          Une niche apparaît ici dès que Jarvis a vu au moins 5 ventes dans la même marque et la même catégorie.
          Compte 3 à 7 jours après le premier démarrage du bot pour un classement fiable.
        </p>
      </EmptyState>
    </>
  );
}
