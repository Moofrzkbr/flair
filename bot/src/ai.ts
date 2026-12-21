/**
 * Worker IA local (Ollama), CONTRAT-BOT §4. Règles pour 8 Go de RAM :
 * un seul petit modèle (~3B Q4), une tâche à la fois, keep_alive court,
 * pause si la RAM libre passe sous 1,5 Go. La collecte passe toujours avant.
 * Les chiffres donnés à l'IA viennent du SQL ; elle ne fait que rédiger.
 */
import os from "node:os";
import type { AiJob } from "@flair/shared";
import { config } from "./config";
import { db, logEvent } from "./db";

const durations: number[] = [];

export const ai = {
  state: "hors_ligne" as "pret" | "occupe" | "pause_ram" | "hors_ligne",
  avgMs: () => (durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null),
};

async function ollamaUp() {
  try {
    const r = await fetch(`${config.ollamaUrl}/api/tags`, { signal: AbortSignal.timeout(3000) });
    return r.ok;
  } catch {
    return false;
  }
}

async function chat(messages: { role: string; content: string }[]) {
  const r = await fetch(`${config.ollamaUrl}/api/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: config.aiModelText, messages, stream: false, keep_alive: "2m", options: { num_ctx: 4096, temperature: 0.3 } }),
    signal: AbortSignal.timeout(4 * 60_000),
  });
  if (!r.ok) throw new Error(`Ollama a répondu ${r.status}. Le modèle ${config.aiModelText} est-il installé (ollama pull) ?`);
  const j = (await r.json()) as { message?: { content?: string } };
  return j.message?.content?.trim() ?? "";
}

const SYSTEM = `Tu es Jarvis, l'assistant d'un revendeur de vêtements sur Vinted en France.
Réponds en français, simplement, en quelques phrases.
N'invente JAMAIS de chiffre : utilise seulement les chiffres fournis dans le contexte. S'il n'y en a pas, dis-le.`;

/** Contexte chiffré tiré de la base (top niches) pour les questions de chat. */
async function context() {
  const { data } = await db.rpc("niche_ranking", { p_days: 30, p_min_sales: 5 });
  const top = (data ?? []).slice(0, 15).map((n) =>
    `- ${n.label} : score ${n.score}, ${n.sold} ventes en 30 j, revente médiane ${n.sold_median ?? "?"} €, achat typique ${n.buy_typical ?? "?"} €, marge estimée ${n.est_margin ?? "?"} €, tendance ${n.trend_pct ?? "?"} %`,
  );
  return top.length ? `Niches observées (calculées par la base de données) :\n${top.join("\n")}` : "Aucune niche observée pour l'instant.";
}

async function handle(job: AiJob): Promise<unknown> {
  const input = (job.input ?? {}) as { question?: string; messages?: { role: string; content: string }[] };
  switch (job.kind) {
    case "chat":
    case "rapport": {
      const msgs = input.messages ?? [{ role: "user", content: input.question ?? "Fais-moi un point sur les niches." }];
      const answer = await chat([{ role: "system", content: `${SYSTEM}\n\n${await context()}` }, ...msgs.slice(-8)]);
      return { answer };
    }
    default:
      throw new Error("Ce type de tâche n'est pas encore disponible dans cette version du bot.");
  }
}

/** Boucle de la file IA : une tâche à la fois, jamais si la RAM manque. */
export async function aiLoop(isBusyCollecting: () => boolean) {
  if (!config.aiEnabled) return;
  for (;;) {
    await new Promise((r) => setTimeout(r, 10_000));
    if (!(await ollamaUp())) {
      ai.state = "hors_ligne";
      continue;
    }
    if (os.freemem() / 1048576 < config.aiMinFreeMb) {
      ai.state = "pause_ram";
      continue;
    }
    ai.state = "pret";
    if (isBusyCollecting()) continue;
    const { data } = await db.rpc("claim_ai_job");
    const job = data?.[0];
    if (!job) continue;
    ai.state = "occupe";
    const t0 = Date.now();
    const ram0 = os.freemem();
    try {
      const result = await handle(job);
      const ms = Date.now() - t0;
      durations.push(ms);
      if (durations.length > 20) durations.shift();
      await db.from("ai_jobs").update({
        status: "termine", result: result as never, model: config.aiModelText, duration_ms: ms,
        ram_used_mb: Math.max(0, Math.round((ram0 - os.freemem()) / 1048576)), finished_at: new Date().toISOString(),
      }).eq("id", job.id);
    } catch (e) {
      await db.from("ai_jobs").update({ status: "echec", error: (e as Error).message, finished_at: new Date().toISOString() }).eq("id", job.id);
      await logEvent("warn", `Tâche IA « ${job.kind} » en échec : ${(e as Error).message}`);
    }
    ai.state = "pret";
  }
}
