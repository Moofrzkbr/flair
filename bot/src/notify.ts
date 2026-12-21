/**
 * Envoi des alertes : Discord (webhook) et Telegram (bot). Gratuits tous les deux.
 * Les photos ne sont jamais téléchargées : on envoie les liens Vinted.
 */
import { config } from "./config";
import { logEvent } from "./db";

export type AlertPayload = {
  title: string;
  brand: string | null;
  price: number;
  total: number;
  margin: number | null;
  maxBuy: number | null;
  verdict: string;
  url: string;
  photos: string[];
  filterName: string;
  description?: string | null;
};

const eur = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const VERDICT: Record<string, string> = {
  pepite: "PÉPITE", bonne_affaire: "Bonne affaire", prix_marche: "Prix du marché", trop_cher: "Trop cher", inconnu: "Marché inconnu",
};

function lines(a: AlertPayload) {
  return [
    `${VERDICT[a.verdict] ?? a.verdict} · filtre « ${a.filterName} »`,
    `${eur(a.total)} tout compris (prix affiché ${eur(a.price)})`,
    a.margin !== null ? `Marge estimée : ${a.margin >= 0 ? "+" : ""}${eur(a.margin)}` : "Marge : pas encore assez de ventes observées",
    a.maxBuy ? `Achat max conseillé : ${eur(a.maxBuy)}` : null,
  ].filter(Boolean) as string[];
}

export async function sendDiscord(webhook: string, a: AlertPayload) {
  if (!/^https:\/\/(discord|discordapp)\.com\/api\/webhooks\//.test(webhook)) return;
  // Discord groupe les embeds qui partagent la même url : album de photos
  const embeds = a.photos.slice(0, 4).map((p, i) =>
    i === 0
      ? {
          title: `${a.brand ? `${a.brand} · ` : ""}${a.title}`.slice(0, 250),
          url: a.url,
          description: [...lines(a), a.description ? `\n${a.description.slice(0, 300)}` : ""].join("\n"),
          color: a.verdict === "pepite" ? 0xc6f432 : 0x1f2423,
          image: { url: p },
        }
      : { url: a.url, image: { url: p } },
  );
  const res = await fetch(webhook, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "Flair", embeds: embeds.length ? embeds : [{ title: a.title, url: a.url, description: lines(a).join("\n") }] }),
  });
  if (!res.ok) await logEvent("warn", `Discord a refusé l'alerte (${res.status}). Vérifie le lien du webhook dans Réglages.`);
}

export async function sendTelegram(chatId: string, a: AlertPayload) {
  if (!config.telegramToken) return;
  const api = `https://api.telegram.org/bot${config.telegramToken}`;
  const caption = `${a.brand ? `${a.brand} · ` : ""}${a.title}\n${lines(a).join("\n")}\n${a.url}`.slice(0, 1000);
  const photos = a.photos.slice(0, 10);
  const res =
    photos.length > 1
      ? await fetch(`${api}/sendMediaGroup`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ chat_id: chatId, media: photos.map((p, i) => ({ type: "photo", media: p, ...(i === 0 ? { caption } : {}) })) }),
        })
      : await fetch(`${api}/${photos.length ? "sendPhoto" : "sendMessage"}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(photos.length ? { chat_id: chatId, photo: photos[0], caption } : { chat_id: chatId, text: caption }),
        });
  if (!res.ok) await logEvent("warn", `Telegram a refusé l'alerte (${res.status}). Vérifie l'identifiant de discussion dans Réglages.`);
}
