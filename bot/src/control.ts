/**
 * Battement de cœur toutes les 30 s (CONTRAT-BOT §2.1) et commandes à distance (§3.3).
 */
import os from "node:os";
import { execSync, exec } from "node:child_process";
import { readFileSync, statfsSync } from "node:fs";
import { join } from "node:path";
import { BOT_DIR, config } from "./config";
import { db, logEvent } from "./db";
import { hourCount, state } from "./state";
import { ai } from "./ai";
import { runDoctor } from "./doctor-checks";

export const VERSION = (() => {
  const pkg = JSON.parse(readFileSync(join(BOT_DIR, "package.json"), "utf8")) as { version: string };
  let hash = "";
  try {
    hash = execSync("git rev-parse --short HEAD", { cwd: BOT_DIR, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    /* pas de git : tant pis */
  }
  return hash ? `${pkg.version}+${hash}` : pkg.version;
})();

function diskFreeGb() {
  try {
    const s = statfsSync(BOT_DIR);
    return Math.round(((s.bavail * s.bsize) / 1e9) * 100) / 100;
  } catch {
    return null;
  }
}

export async function heartbeat() {
  const backoff = state.backoffUntil > Date.now() ? new Date(state.backoffUntil).toISOString() : null;
  const { error } = await db.from("bot_status").upsert({
    id: "main",
    version: VERSION,
    started_at: state.startedAt.toISOString(),
    heartbeat_at: new Date().toISOString(),
    last_request_at: state.lastRequestAt?.toISOString() ?? null,
    listings_last_hour: hourCount(state.listings),
    requests_last_hour: hourCount(state.requests),
    errors_last_hour: hourCount(state.errors),
    backoff_until: backoff,
    ram_free_mb: Math.round(os.freemem() / 1048576),
    ram_total_mb: Math.round(os.totalmem() / 1048576),
    disk_free_gb: diskFreeGb(),
    ai_state: ai.state,
    ai_model_text: config.aiEnabled ? config.aiModelText : null,
    ai_avg_ms: ai.avgMs(),
    message: state.paused ? "En pause (commande depuis le site)" : backoff ? "Vinted a demandé de ralentir : pause automatique" : state.message,
  });
  if (error) console.error("Battement impossible :", error.message);
  await commands();
}

const run = (cmd: string, cwd: string) =>
  new Promise<string>((resolve, reject) =>
    exec(cmd, { cwd, timeout: 10 * 60_000, windowsHide: true }, (err, stdout, stderr) =>
      err ? reject(new Error((stderr || err.message).slice(-500))) : resolve(stdout.slice(-500)),
    ),
  );

async function commands() {
  const { data } = await db.from("bot_commands").select("*").eq("status", "en_attente").order("created_at").limit(5);
  for (const c of data ?? []) {
    await db.from("bot_commands").update({ status: "en_cours", picked_at: new Date().toISOString() }).eq("id", c.id);
    let result = "";
    let ok = true;
    let exitAfter = false;
    try {
      switch (c.command) {
        case "pause":
          state.paused = true;
          result = "Collecte en pause.";
          break;
        case "reprendre":
          state.paused = false;
          state.backoffUntil = 0;
          result = "Collecte relancée.";
          break;
        case "diagnostic":
          result = (await runDoctor()).join("\n");
          break;
        case "redemarrer":
          result = "Redémarrage…";
          exitAfter = true;
          break;
        case "mettre_a_jour": {
          const root = join(BOT_DIR, "..");
          await run("git pull --ff-only", root);
          await run("npm install --no-audit --no-fund", root);
          result = "Mise à jour installée, redémarrage…";
          exitAfter = true;
          break;
        }
      }
    } catch (e) {
      ok = false;
      result = `Échec : ${(e as Error).message}`;
    }
    await db.from("bot_commands").update({ status: ok ? "termine" : "echec", result, done_at: new Date().toISOString() }).eq("id", c.id);
    await logEvent(ok ? "info" : "error", `Commande « ${c.command} » : ${result.split("\n")[0]}`);
    // run.ps1 relance le bot dès qu'il s'arrête
    if (exitAfter) setTimeout(() => process.exit(0), 500);
  }
}
