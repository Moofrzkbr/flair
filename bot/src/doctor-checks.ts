/**
 * Diagnostic : vérifie chaque maillon et dit en français ce qui ne va pas.
 * Utilisé par « npm run doctor » et par la commande « diagnostic » du site.
 */
import os from "node:os";
import { config } from "./config";
import { connect, db } from "./db";
import { VintedHttp } from "./vinted/http";

let probed = false;
async function probe(out: string[]) {
  if (probed) return;
  probed = true;
  try {
    for (const l of await new VintedHttp().probe()) out.push(`    ${l}`);
  } catch (e) {
    out.push(`    relevé impossible : ${(e as Error).message}`);
  }
}

export async function runDoctor(): Promise<string[]> {
  const out: string[] = [];
  const ok = (b: boolean, msg: string) => out.push(`${b ? "OK " : "KO "} ${msg}`);

  ok(Number(process.versions.node.split(".")[0]) >= 22, `Node.js ${process.versions.node} (22 ou plus conseillé)`);
  const freeGb = os.freemem() / 1e9;
  ok(freeGb > 1.5, `RAM libre : ${freeGb.toFixed(1)} Go sur ${(os.totalmem() / 1e9).toFixed(1)} Go`);

  try {
    await connect();
    const { data, error } = await db.from("user_settings").select("user_id").limit(1);
    if (error) throw new Error(error.message);
    ok(Boolean(data?.length), data?.length ? "Supabase : connecté, compte trouvé" : "Supabase : connecté mais aucun compte (crée-le sur le site)");
  } catch (e) {
    ok(false, `Supabase : ${(e as Error).message}`);
  }

  try {
    const v = new VintedHttp();
    const items = await v.search({ catalogId: config.seedCatalogs[0] ?? 4, perPage: 5 });
    ok(items.length > 0, items.length ? `Vinted : ${items.length} annonces lues sur la page catalogue (méthode « ${v.lastMethod} », ex. « ${items[0].title} », ${items[0].price} €)` : "Vinted : réponse vide (format peut-être changé)");
    if (!items.length || !items[0].brandTitle || !items[0].country) await probe(out);
    if (items[0]) {
      const d = await v.getItem(items[0].id);
      ok(Boolean(d), d ? `Vinted : fiche détaillée lue (${d.photos.length} photos, état ${d.state})` : "Vinted : fiche détaillée introuvable");
    }
  } catch (e) {
    const m = (e as Error).message;
    ok(false, `Vinted : ${m === "fetch failed" ? "impossible de joindre vinted.fr (connexion Internet ?)" : m}`);
    if (m !== "fetch failed") await probe(out);
  }

  if (config.aiEnabled) {
    try {
      const r = await fetch(`${config.ollamaUrl}/api/tags`, { signal: AbortSignal.timeout(3000) });
      const j = (await r.json()) as { models?: { name: string }[] };
      const has = j.models?.some((m) => m.name.startsWith(config.aiModelText));
      ok(Boolean(has), has ? `Ollama : modèle ${config.aiModelText} présent` : `Ollama répond mais le modèle manque : lance « ollama pull ${config.aiModelText} »`);
    } catch {
      ok(false, "Ollama ne répond pas (installe-le ou mets AI_ENABLED=0 dans bot/.env)");
    }
  }
  out.push(config.telegramToken ? "OK  Telegram : jeton présent" : "--  Telegram : pas de jeton (facultatif)");
  return out;
}
