"use client";
import { useSyncExternalStore } from "react";
import type { BotStatus } from "@flair/shared";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useNow } from "@/lib/use-now";
import { age } from "@/lib/format";

/** Le bot est « en ligne » si son dernier battement de cœur date de moins de 90 s (3 battements ratés). */
export const OFFLINE_AFTER_MS = 90_000;

/**
 * Un seul abonnement temps réel à bot_status pour toute l'app, partagé par
 * tous les composants qui en ont besoin (barre latérale, en-tête mobile, page Bot).
 * undefined = chargement, null = le bot ne s'est jamais connecté.
 */
let current: BotStatus | null | undefined = undefined;
const listeners = new Set<() => void>();
let stop: (() => void) | undefined;

function emit(next: BotStatus | null) {
  current = next;
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!stop) {
    const sb = supabaseBrowser();
    sb.from("bot_status").select("*").eq("id", "main").maybeSingle().then(({ data }) => emit(data ?? null));
    const ch = sb
      .channel("bot-status")
      .on("postgres_changes", { event: "*", schema: "public", table: "bot_status" }, (p) => {
        if (p.new && "id" in p.new) emit(p.new as BotStatus);
      })
      .subscribe();
    stop = () => void sb.removeChannel(ch);
  }
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0 && stop) {
      stop();
      stop = undefined;
    }
  };
}

export function useBotStatus() {
  return useSyncExternalStore(subscribe, () => current, () => undefined);
}

export function BotPill({ compact = false }: { compact?: boolean }) {
  const status = useBotStatus();
  const now = useNow();
  if (status === undefined || now === 0) {
    return <span className={`inline-block h-3 squelette ${compact ? "w-3 rounded-full" : "w-28"}`} aria-hidden />;
  }
  const beat = status ? new Date(status.heartbeat_at).getTime() : 0;
  const online = Boolean(status) && now - beat < OFFLINE_AFTER_MS;
  const text = !status ? "Bot jamais connecté" : online ? "Bot en ligne" : `Bot hors ligne depuis ${age(beat, now)}`;
  return (
    <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.06em] text-fil" title={text}>
      <span className={`h-2 w-2 rounded-full ${online ? "voyant bg-ok" : "bg-perte/70"}`} aria-hidden />
      <span className={compact ? "sr-only" : ""}>{text}</span>
    </span>
  );
}
