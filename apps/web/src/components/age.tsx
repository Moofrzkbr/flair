"use client";
import { age } from "@/lib/format";
import { useNow } from "@/lib/use-now";

/** « 4 s », mis à jour chaque seconde par l'horloge partagée. */
export function Age({ from, className }: { from: number; className?: string }) {
  const now = useNow();
  // Avant l'hydratation (now = 0) on n'affiche rien : évite un décalage serveur/navigateur.
  return (
    <time dateTime={new Date(from).toISOString()} className={className} suppressHydrationWarning>
      {now === 0 ? "\u00a0" : age(from, now)}
    </time>
  );
}
