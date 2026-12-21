import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/wordmark";

export const metadata: Metadata = { title: "Risques et limites" };

export default function AProposPage() {
  return (
    <div className="pt-sur mx-auto max-w-2xl px-5 py-10">
      <Link href="/" className="mb-10 inline-block"><Wordmark /></Link>
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">Risques et limites</h1>
      <div className="mt-6 flex flex-col gap-5 text-base leading-relaxed text-encre">
        <p><strong>Flair n&apos;est pas affilié à Vinted.</strong> Vinted ne fournit pas d&apos;API publique : le bot lit les pages de recherche publiques, depuis un seul compte, à un rythme réglable, et ralentit de lui-même si Vinted répond par des erreurs.</p>
        <p><strong>L&apos;automatisation peut aller contre les conditions d&apos;utilisation de Vinted.</strong> Ton compte peut être limité ou suspendu. Garde un rythme de requêtes raisonnable et n&apos;utilise pas Flair sur un compte que tu ne peux pas te permettre de perdre.</p>
        <p><strong>Ce que Flair refuse de faire :</strong> acheter sans ton clic, envoyer des messages ou des offres en masse, suivre ou liker automatiquement, utiliser plusieurs comptes, des proxys ou une fausse empreinte de navigateur, republier en boucle.</p>
        <p><strong>Les chiffres sont des estimations.</strong> Prix de revente, marges et vitesses de vente sont calculés à partir des annonces observées. Quand il n&apos;y a pas assez de ventes, Flair l&apos;écrit au lieu d&apos;inventer.</p>
        <p><strong>L&apos;analyse d&apos;authenticité est indicative.</strong> Elle ne dit jamais « authentique à 100 % ». Pour un article cher, passe par un service d&apos;authentification professionnel.</p>
      </div>
    </div>
  );
}
