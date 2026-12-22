"use client";
import { useState } from "react";
import type { UserSettings } from "@flair/shared";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Button } from "@/components/ui";

const input = "h-11 w-full rounded-md bg-toile-2 px-3 text-base ring-1 ring-inset ring-trait focus:ring-trait-fort outline-none";

/** Canaux d'alerte : c'est le bot qui envoie (Discord, Telegram) ; le son est joué par le site. */
export function AlertsForm({ initial }: { initial: UserSettings }) {
  const [ch, setCh] = useState(initial.channels ?? { push: false, sound: true, discord: false, telegram: false });
  const [discord, setDiscord] = useState(initial.discord_webhook ?? "");
  const [telegram, setTelegram] = useState(initial.telegram_chat_id ?? "");
  const [quiet, setQuiet] = useState(initial.quiet_hours ?? { enabled: false, from: "23:00", to: "08:00" });
  const [interval, setInterval_] = useState(String(initial.bot_interval_s ?? 8));
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [err, setErr] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (discord && !/^https:\/\/(discord|discordapp)\.com\/api\/webhooks\//.test(discord.trim())) {
      return setErr("Le lien Discord doit commencer par https://discord.com/api/webhooks/");
    }
    if (telegram && !/^-?\d+$/.test(telegram.trim())) return setErr("L'identifiant Telegram est un nombre (ex. 123456789).");
    const iv = Number(interval);
    if (!Number.isFinite(iv) || iv < 10 || iv > 300) return setErr("Le rythme doit être entre 10 et 300 secondes.");
    setErr(null);
    setState("saving");
    const { error } = await supabaseBrowser()
      .from("user_settings")
      .update({ channels: ch, discord_webhook: discord.trim() || null, telegram_chat_id: telegram.trim() || null, quiet_hours: quiet, bot_interval_s: iv })
      .eq("user_id", initial.user_id);
    setState(error ? "error" : "saved");
  }

  const toggle = (k: keyof typeof ch, label: string, help: string) => (
    <label key={k} className="flex cursor-pointer items-start gap-3 text-sm">
      <input type="checkbox" checked={ch[k]} onChange={(e) => { setCh({ ...ch, [k]: e.target.checked }); setState("idle"); }} className="mt-0.5 h-4 w-4 accent-[var(--ruban)]" />
      <span><span className="font-medium">{label}</span><span className="block text-fil">{help}</span></span>
    </label>
  );

  return (
    <form onSubmit={save} className="mt-4 grid gap-4">
      {toggle("sound", "Son sur le site", "Un bip quand une pépite arrive dans le feed (onglet ouvert).")}
      {toggle("discord", "Discord", "Le bot poste chaque alerte, avec les photos, dans ton salon.")}
      {ch.discord ? (
        <div>
          <label htmlFor="r-discord" className="etiquette mb-1.5 block">Lien du webhook Discord</label>
          <input id="r-discord" className={input} value={discord} onChange={(e) => setDiscord(e.target.value)} placeholder="https://discord.com/api/webhooks/…" />
          <p className="mt-1 text-xs text-fil">Discord : paramètres du salon › Intégrations › Webhooks › Nouveau webhook › Copier l&apos;URL.</p>
        </div>
      ) : null}
      {toggle("telegram", "Telegram", "Le bot t'envoie un message avec l'album photo.")}
      {ch.telegram ? (
        <div>
          <label htmlFor="r-tg" className="etiquette mb-1.5 block">Ton identifiant de discussion Telegram</label>
          <input id="r-tg" inputMode="numeric" className={`${input} chiffres`} value={telegram} onChange={(e) => setTelegram(e.target.value)} placeholder="123456789" />
          <p className="mt-1 text-xs text-fil">Crée un bot avec @BotFather (jeton dans bot/.env), écris-lui un message, puis demande ton identifiant à @userinfobot.</p>
        </div>
      ) : null}

      <fieldset className="grid gap-2 border-t border-trait pt-4">
        <legend className="etiquette mb-2">Heures calmes</legend>
        <label className="flex cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" checked={quiet.enabled} onChange={(e) => setQuiet({ ...quiet, enabled: e.target.checked })} className="h-4 w-4 accent-[var(--ruban)]" />
          La nuit, seules les alertes « Pépite » sont envoyées
        </label>
        {quiet.enabled ? (
          <div className="flex items-center gap-2 text-sm">
            <label htmlFor="q-from" className="text-fil">de</label>
            <input id="q-from" type="time" className={`${input} !w-32`} value={quiet.from} onChange={(e) => setQuiet({ ...quiet, from: e.target.value })} />
            <label htmlFor="q-to" className="text-fil">à</label>
            <input id="q-to" type="time" className={`${input} !w-32`} value={quiet.to} onChange={(e) => setQuiet({ ...quiet, to: e.target.value })} />
          </div>
        ) : null}
      </fieldset>

      <div className="grid gap-1 border-t border-trait pt-4">
        <label htmlFor="r-iv" className="etiquette">Rythme du bot (secondes entre deux requêtes Vinted)</label>
        <input id="r-iv" inputMode="numeric" className={`${input} chiffres !w-32`} value={interval} onChange={(e) => setInterval_(e.target.value)} />
        <p className="text-xs text-fil">10 s minimum (le bot lit des pages complètes). Plus bas = plus réactif, mais Vinted peut demander de ralentir (le bot se met alors en pause tout seul).</p>
      </div>

      {err ? <p role="alert" className="text-sm text-perte">{err}</p> : null}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={state === "saving"}>{state === "saving" ? "Enregistrement…" : "Enregistrer"}</Button>
        <span role="status" className="text-sm text-fil">{state === "saved" ? "Enregistré, le bot l'applique tout de suite" : state === "error" ? <span className="text-perte">Échec, réessaie.</span> : null}</span>
      </div>
    </form>
  );
}
