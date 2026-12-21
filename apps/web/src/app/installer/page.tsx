import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/wordmark";

export const metadata: Metadata = { title: "Installer l'application" };

export default function InstallerPage() {
  return (
    <div className="pt-sur mx-auto max-w-2xl px-5 py-10">
      <Link href="/" className="mb-10 inline-block"><Wordmark /></Link>
      <h1 className="text-3xl font-semibold tracking-[-0.03em]">Installer Flair sur ton téléphone</h1>
      <p className="mt-2 text-fil">Une fois installée, Flair s&apos;ouvre en plein écran et peut t&apos;envoyer des notifications, même fermée.</p>
      <section className="mt-8">
        <h2 className="text-lg font-semibold">iPhone (iOS 16.4 ou plus)</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-encre">
          <li>Ouvre Flair dans <strong>Safari</strong> (pas Chrome).</li>
          <li>Touche le bouton <strong>Partager</strong> en bas de l&apos;écran.</li>
          <li>Choisis <strong>Sur l&apos;écran d&apos;accueil</strong>, puis <strong>Ajouter</strong>.</li>
          <li>Ouvre Flair depuis l&apos;icône et active les notifications dans Réglages.</li>
        </ol>
      </section>
      <section className="mt-8">
        <h2 className="text-lg font-semibold">Android</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-encre">
          <li>Ouvre Flair dans <strong>Chrome</strong>.</li>
          <li>Touche le menu <strong>⋮</strong> puis <strong>Installer l&apos;application</strong>.</li>
          <li>Ouvre Flair depuis l&apos;icône et active les notifications dans Réglages.</li>
        </ol>
      </section>
    </div>
  );
}
