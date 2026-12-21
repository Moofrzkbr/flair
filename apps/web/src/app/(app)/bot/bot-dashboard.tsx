"use client";
import { useEffect, useState } from "react";
import type { BotCommand, BotCommandName, BotEvent } from "@flair/shared";
import { supabaseBrowser } from "@/lib/supabase/client";
import { OFFLINE_AFTER_MS, useBotStatus } from "@/components/bot-pill";
import { useNow } from "@/lib/use-now";
import { age } from "@/lib/format";
import { Button, EmptyState, Panel } from "@/components/ui";

const AI_STATE: Record<string, string> = {
  pret: "Prête",
  occupe: "Traite une tâche",
  pause_ram: "En pause : mémoire insuffisante, la collecte passe avant",
  hors_ligne: "Hors ligne",
};

const COMMANDS: { name: BotCommandName; label: string }[] = [
  { name: "redemarrer", label: "Redémarrer le bot" },
  { name: "mettre_a_jour", label: "Mettre à jour" },
  { name: "diagnostic", label: "Lancer un diagnostic" },
];

export function BotDashboard() {
  const status = useBotStatus();
  const now = useNow();
  const [events, setEvents] = useState<BotEvent[]>([]);
  const [lastCmd, setLastCmd] = useState<BotCommand | null>(null);
  const [sending, setSending] = useState<BotCommandName | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const sb = supabaseBrowser();
    sb.from("bot_events").select("*").order("at", { ascending: false }).limit(30).then(({ data }) => setEvents(data ?? []));
    sb.from("bot_commands").select("*").order("created_at", { ascending: false }).limit(1).maybeSingle().then(({ data }) => setLastCmd(data));
    const ch = sb
      .channel("bot-commands")
      .on("postgres_changes", { event: "*", schema: "public", table: "bot_commands" }, (p) => {
        if (p.new && "id" in p.new) setLastCmd(p.new as BotCommand);
      })
      .subscribe();
    return () => void sb.removeChannel(ch);
  }, []);

  async function send(command: BotCommandName) {
    setSending(command);
    setError(null);
    const { data, error: e } = await supabaseBrowser().from("bot_commands").insert({ command }).select().single();
    setSending(null);
    if (e) setError(`La commande n'a pas été envoyée : ${e.message}`);
    else setLastCmd(data);
  }

  if (status === undefined) return <div className="h-40 max-w-2xl squelette" aria-label="Chargement" />;

  if (status === null) {
    return (
      <EmptyState
        title="Le bot ne s'est encore jamais connecté"
        steps={[
          { title: "Récupérer le code sur le PC", text: <>Dans PowerShell : <code className="rounded-xs bg-toile-2 px-1">git clone</code> du dépôt GitHub (les commandes exactes sont dans <code className="rounded-xs bg-toile-2 px-1">bot/INSTALLATION.md</code>).</> },
          { title: "Lancer l'installation", text: <><code className="rounded-xs bg-toile-2 px-1">bot\install.ps1</code> installe Node.js, Ollama et les modèles, puis te demande les clés Supabase.</> },
          { title: "Vérifier ici", text: "Ce panneau passe en « Bot en ligne » dans les 30 secondes." },
        ]}
      >
        <p>Le code du bot arrive à l&apos;étape 2 du projet. En attendant, le site fonctionne : tu peux régler tes paramètres.</p>
      </EmptyState>
    );
  }

  const beat = new Date(status.heartbeat_at).getTime();
  const online = now - beat < OFFLINE_AFTER_MS;
  const backoff = status.backoff_until && new Date(status.backoff_until).getTime() > now;
  const ramPct = status.ram_total_mb && status.ram_free_mb !== null ? Math.round((1 - status.ram_free_mb / status.ram_total_mb) * 100) : null;

  const rows: [string, string][] = [
    ["Dernier battement", now ? `il y a ${age(beat, now)}` : "…"],
    ["Version", status.version ?? "inconnue"],
    ["Annonces vues (1 h)", String(status.listings_last_hour)],
    ["Requêtes (1 h)", String(status.requests_last_hour)],
    ["Erreurs (1 h)", String(status.errors_last_hour)],
    ["Mémoire utilisée", ramPct !== null ? `${ramPct} % de ${Math.round((status.ram_total_mb ?? 0) / 1024)} Go` : "inconnue"],
    ["Disque libre", status.disk_free_gb !== null ? `${String(status.disk_free_gb).replace(".", ",")} Go` : "inconnu"],
    ["IA locale", AI_STATE[status.ai_state] ?? status.ai_state],
    ["Modèles", [status.ai_model_text, status.ai_model_vision].filter(Boolean).join(" et ") || "aucun"],
    ["Temps moyen d'une tâche IA", status.ai_avg_ms ? `${(status.ai_avg_ms / 1000).toFixed(1).replace(".", ",")} s` : "pas encore mesuré"],
  ];

  return (
    <div className="grid max-w-4xl gap-4 lg:grid-cols-[1fr_20rem]">
      <Panel>
        <div className="flex items-center gap-3">
          <span className={`h-3 w-3 rounded-full ${online ? "bg-ok" : "bg-perte"}`} aria-hidden />
          <p className="text-xl font-semibold tracking-[-0.02em]">{online ? "En ligne" : `Hors ligne depuis ${now ? age(beat, now) : "…"}`}</p>
        </div>
        {backoff ? (
          <p className="mt-2 rounded-sm bg-toile-2 px-3 py-2 text-sm text-encre">
            Vinted a limité les requêtes : le bot ralentit tout seul jusqu&apos;à {new Date(status.backoff_until!).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}.
          </p>
        ) : null}
        {status.message ? <p className="mt-2 text-sm text-fil">{status.message}</p> : null}
        <dl className="mt-4 divide-y divide-trait text-sm chiffres">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-2">
              <dt className="text-fil">{k}</dt>
              <dd className="text-right font-medium text-encre">{v}</dd>
            </div>
          ))}
        </dl>
      </Panel>

      <div className="flex flex-col gap-4">
        <Panel>
          <h2 className="font-semibold">À distance</h2>
          <p className="mt-1 text-sm text-fil">Le bot lit la commande au prochain battement, même si tu n&apos;es pas devant le PC.</p>
          <div className="mt-3 flex flex-col gap-2">
            {COMMANDS.map((c) => (
              <Button key={c.name} variant="secondaire" disabled={!online || sending !== null} onClick={() => send(c.name)}>
                {sending === c.name ? "Envoi…" : c.label}
              </Button>
            ))}
          </div>
          {!online ? <p className="mt-2 text-xs text-fil">Disponible quand le bot est en ligne.</p> : null}
          {error ? <p className="mt-2 text-sm text-perte" role="alert">{error}</p> : null}
          {lastCmd ? (
            <p className="mt-3 text-xs text-fil">
              Dernière commande : {COMMANDS.find((c) => c.name === lastCmd.command)?.label ?? lastCmd.command}, {lastCmd.status.replace("_", " ")}
              {lastCmd.result ? `. ${lastCmd.result}` : ""}
            </p>
          ) : null}
        </Panel>
        <Panel>
          <h2 className="font-semibold">Journal</h2>
          {events.length === 0 ? (
            <p className="mt-1 text-sm text-fil">Aucun événement enregistré.</p>
          ) : (
            <ul className="mt-2 flex max-h-80 flex-col gap-2 overflow-auto text-sm">
              {events.map((e) => (
                <li key={e.id} className="grid grid-cols-[3.5rem_1fr] gap-2">
                  <time className="text-xs text-fil chiffres">{new Date(e.at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</time>
                  <span className={e.level === "error" ? "text-perte" : "text-encre"}>{e.message}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
