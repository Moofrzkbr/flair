"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconAchats, IconBot, IconFeed, IconFiltres, IconJarvis, IconReglages } from "./icons";
import { Wordmark } from "./wordmark";
import { BotPill } from "./bot-pill";

const MAIN = [
  { href: "/feed", label: "Feed", Icon: IconFeed },
  { href: "/jarvis", label: "Jarvis", Icon: IconJarvis },
  { href: "/achats", label: "Achats", Icon: IconAchats },
  { href: "/reglages", label: "Réglages", Icon: IconReglages },
] as const;

const SECONDARY = [
  { href: "/filtres", label: "Filtres", Icon: IconFiltres },
  { href: "/bot", label: "État du bot", Icon: IconBot },
] as const;

const isActive = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

/** Barre latérale (ordinateur) */
export function SideNav() {
  const path = usePathname();
  return (
    <nav aria-label="Navigation principale" className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-trait bg-craie/80 px-3 py-4 backdrop-blur-sm md:flex">
      <Link href="/feed" className="mb-8 px-2"><Wordmark /></Link>
      <p className="etiquette mb-2 px-2">Navigation</p>
      <ul className="flex flex-col gap-0.5">
        {[...MAIN.slice(0, 3), ...SECONDARY, MAIN[3]].map(({ href, label, Icon }) => {
          const active = isActive(path, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`relative flex h-10 items-center gap-3 rounded-md px-2 text-sm transition-colors duration-[var(--duration-instant)] ${active ? "bg-toile-2 text-encre" : "text-fil hover:bg-toile hover:text-encre"}`}
              >
                {active ? <span className="absolute -left-3 inset-y-2 w-[2px] bg-ruban" aria-hidden /> : null}
                <Icon className={active ? "text-encre" : ""} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-auto px-2"><BotPill /></div>
    </nav>
  );
}

/** En-tête mobile : logo + état du bot */
export function TopBar() {
  return (
    <header className="pt-sur sticky top-0 z-20 border-b border-trait bg-craie/95 backdrop-blur-sm md:hidden">
      <div className="flex h-12 items-center justify-between px-4">
        <Link href="/feed" aria-label="Flair, retour au feed"><Wordmark /></Link>
        <div className="flex items-center gap-1">
          <Link href="/filtres" className="grid h-11 w-11 place-items-center text-fil" aria-label="Filtres"><IconFiltres /></Link>
          <Link href="/bot" className="flex h-11 items-center" aria-label="État du bot"><BotPill compact /></Link>
        </div>
      </div>
    </header>
  );
}

/** Barre du bas (téléphone) : 4 destinations, zones tactiles de 56 px */
export function BottomNav() {
  const path = usePathname();
  return (
    <nav aria-label="Navigation principale" className="pb-sur fixed inset-x-0 bottom-0 z-30 border-t border-trait bg-craie/95 backdrop-blur-md md:hidden">
      <ul className="grid grid-cols-4">
        {MAIN.map(({ href, label, Icon }) => {
          const active = isActive(path, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`relative flex h-14 flex-col items-center justify-center gap-1 font-mono text-[10.5px] uppercase tracking-[0.06em] ${active ? "text-encre" : "text-fil"}`}
              >
                {/* Repère actif : un trait de signal en haut */}
                {active ? <span className="absolute inset-x-7 top-0 h-[2px] bg-ruban shadow-[0_0_12px_var(--lueur)]" aria-hidden /> : null}
                <Icon />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
