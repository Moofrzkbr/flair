"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AlertLevel, Condition, Filter, FilterCriteria } from "@flair/shared";
import { criteriaFromVintedUrl } from "@flair/shared";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Button } from "@/components/ui";
import { CONDITION_LABEL } from "@/lib/listing-view";

const LEVELS: { v: AlertLevel; label: string; help: string }[] = [
  { v: "silencieux", label: "Silencieux", help: "Seulement dans le feed" },
  { v: "normal", label: "Normal", help: "Notification" },
  { v: "pepite", label: "Pépite", help: "Notification + son, même la nuit" },
];

type Draft = {
  id?: string;
  name: string;
  is_active: boolean;
  alert_level: AlertLevel;
  source_url: string | null;
  keywords: string;
  exclude: string;
  brands: string;
  sizes: string;
  conditions: Condition[];
  price_min: string;
  price_max: string;
  min_photos: string;
  min_margin: string;
  misspelled_only: boolean;
  /** Critères importés de Vinted, gardés tels quels */
  vinted: Pick<FilterCriteria, "vinted_brand_ids" | "vinted_catalog_ids" | "vinted_size_ids">;
};

const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
const num = (s: string) => {
  const n = Number(s.replace(",", "."));
  return s.trim() && Number.isFinite(n) && n >= 0 ? n : undefined;
};

function toDraft(f?: Filter): Draft {
  const c = f?.criteria ?? {};
  return {
    id: f?.id,
    name: f?.name ?? "",
    is_active: f?.is_active ?? true,
    alert_level: f?.alert_level ?? "normal",
    source_url: f?.source_url ?? null,
    keywords: (c.keywords ?? []).join(", "),
    exclude: (c.exclude ?? []).join(", "),
    brands: (c.brands ?? []).join(", "),
    sizes: (c.sizes ?? []).join(", "),
    conditions: c.conditions ?? [],
    price_min: c.price_min?.toString() ?? "",
    price_max: c.price_max?.toString() ?? "",
    min_photos: c.min_photos?.toString() ?? "",
    min_margin: c.min_margin?.toString() ?? "",
    misspelled_only: c.misspelled_only ?? false,
    vinted: { vinted_brand_ids: c.vinted_brand_ids, vinted_catalog_ids: c.vinted_catalog_ids, vinted_size_ids: c.vinted_size_ids },
  };
}

function toCriteria(d: Draft): FilterCriteria {
  const c: FilterCriteria = {};
  const set = <K extends keyof FilterCriteria>(k: K, v: FilterCriteria[K] | undefined) => {
    if (v === undefined || (Array.isArray(v) && v.length === 0) || v === false) return;
    c[k] = v;
  };
  set("keywords", list(d.keywords));
  set("exclude", list(d.exclude));
  set("brands", list(d.brands));
  set("sizes", list(d.sizes).map((s) => s.toUpperCase()));
  set("conditions", d.conditions);
  set("price_min", num(d.price_min));
  set("price_max", num(d.price_max));
  set("min_photos", num(d.min_photos));
  set("min_margin", num(d.min_margin));
  set("misspelled_only", d.misspelled_only);
  set("vinted_brand_ids", d.vinted.vinted_brand_ids);
  set("vinted_catalog_ids", d.vinted.vinted_catalog_ids);
  set("vinted_size_ids", d.vinted.vinted_size_ids);
  return c;
}

/** Résumé lisible d'un filtre pour la liste */
function summary(c: FilterCriteria) {
  const parts: string[] = [];
  if (c.keywords?.length) parts.push(c.keywords.join(" / "));
  if (c.brands?.length) parts.push(c.brands.join(", "));
  if (c.sizes?.length) parts.push(`taille ${c.sizes.join(", ")}`);
  if (c.price_min || c.price_max) parts.push(`${c.price_min ?? 0}–${c.price_max ?? "∞"} €`);
  if (c.min_margin) parts.push(`marge ≥ ${c.min_margin} €`);
  if (c.misspelled_only) parts.push("mal référencées");
  if (c.vinted_brand_ids?.length || c.vinted_catalog_ids?.length) parts.push("critères Vinted importés");
  return parts.join(" · ") || "Tous les vêtements";
}

const input = "h-11 w-full rounded-md bg-toile-2 px-3 text-base ring-1 ring-inset ring-trait focus:ring-trait-fort outline-none";
const label = "etiquette mb-1.5 block";

export function FiltersEditor({ initial, suggestion }: {
  initial: Filter[];
  /** Pré-remplissage depuis une niche de Jarvis */
  suggestion?: { name: string; brand: string; size: string; priceMax: string } | null;
}) {
  const router = useRouter();
  const sb = supabaseBrowser();
  const [filters, setFilters] = useState(initial);
  const [draft, setDraft] = useState<Draft | null>(() =>
    suggestion
      ? { ...toDraft(), name: suggestion.name, brands: suggestion.brand, sizes: suggestion.size, price_max: suggestion.priceMax, alert_level: "pepite" }
      : initial.length === 0 ? toDraft() : null,
  );
  const [url, setUrl] = useState("");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const upd = (p: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...p } : d));

  function importUrl() {
    const r = criteriaFromVintedUrl(url);
    if (!r) {
      setMsg({ kind: "err", text: "Ce lien n'est pas une recherche Vinted. Copie l'adresse de la page de résultats (vinted.fr/catalog?…)." });
      return;
    }
    const d = toDraft({ criteria: r.criteria, name: r.name } as Filter);
    setDraft({ ...d, source_url: url.trim() });
    setUrl("");
    setMsg({ kind: "ok", text: "Recherche importée. Vérifie les critères puis enregistre." });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    if (!draft.name.trim()) {
      setMsg({ kind: "err", text: "Donne un nom au filtre." });
      return;
    }
    const pmin = num(draft.price_min), pmax = num(draft.price_max);
    if (pmin !== undefined && pmax !== undefined && pmin > pmax) {
      setMsg({ kind: "err", text: "Le prix minimum est plus grand que le prix maximum." });
      return;
    }
    setSaving(true);
    const row = {
      name: draft.name.trim(),
      is_active: draft.is_active,
      alert_level: draft.alert_level,
      source_url: draft.source_url,
      criteria: toCriteria(draft),
    };
    const res = draft.id
      ? await sb.from("filters").update(row).eq("id", draft.id).select().single()
      : await sb.from("filters").insert(row).select().single();
    setSaving(false);
    if (res.error || !res.data) {
      setMsg({ kind: "err", text: "Enregistrement impossible. Réessaie." });
      return;
    }
    const saved = res.data;
    setFilters((cur) => (draft.id ? cur.map((f) => (f.id === saved.id ? saved : f)) : [...cur, saved]));
    setDraft(null);
    setMsg({ kind: "ok", text: "Filtre enregistré. Le bot l'utilise dès son prochain passage." });
    router.refresh();
  }

  async function toggle(f: Filter) {
    setFilters((cur) => cur.map((x) => (x.id === f.id ? { ...x, is_active: !f.is_active } : x)));
    const { error } = await sb.from("filters").update({ is_active: !f.is_active }).eq("id", f.id);
    if (error) setFilters((cur) => cur.map((x) => (x.id === f.id ? f : x)));
  }

  async function remove(f: Filter) {
    if (!confirm(`Supprimer le filtre « ${f.name} » ? Ses annonces quitteront le feed.`)) return;
    const { error } = await sb.from("filters").delete().eq("id", f.id);
    if (!error) {
      setFilters((cur) => cur.filter((x) => x.id !== f.id));
      if (draft?.id === f.id) setDraft(null);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_26rem]">
      <div className="order-2 lg:order-1">
        {msg ? (
          <p role={msg.kind === "err" ? "alert" : "status"} className={`mb-4 rounded-md px-3 py-2 text-sm ring-1 ${msg.kind === "err" ? "text-perte ring-perte/40" : "text-ruban-texte ring-ruban/40"}`}>
            {msg.text}
          </p>
        ) : null}

        {draft ? (
          <form onSubmit={save} className="hud rounded-md bg-toile p-4 ring-1 ring-trait md:p-5" noValidate>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold tracking-[-0.02em]">{draft.id ? "Modifier le filtre" : "Nouveau filtre"}</h2>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-fil">
                <input type="checkbox" checked={draft.is_active} onChange={(e) => upd({ is_active: e.target.checked })} className="h-4 w-4 accent-[var(--ruban)]" />
                Actif
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="f-name" className={label}>Nom</label>
                <input id="f-name" className={input} value={draft.name} onChange={(e) => upd({ name: e.target.value })} placeholder="Vestes Carhartt M/L" required />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="f-kw" className={label}>Mots-clés (séparés par des virgules)</label>
                <input id="f-kw" className={input} value={draft.keywords} onChange={(e) => upd({ keywords: e.target.value })} placeholder="veste detroit, active jacket" />
                <p className="mt-1 text-xs text-fil">Une annonce passe si elle contient l&apos;un des mots-clés.</p>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="f-ex" className={label}>Mots à exclure</label>
                <input id="f-ex" className={input} value={draft.exclude} onChange={(e) => upd({ exclude: e.target.value })} placeholder="enfant, abîmé, trou" />
              </div>
              <div>
                <label htmlFor="f-br" className={label}>Marques</label>
                <input id="f-br" className={input} value={draft.brands} onChange={(e) => upd({ brands: e.target.value })} placeholder="Carhartt, Dickies" />
              </div>
              <div>
                <label htmlFor="f-sz" className={label}>Tailles</label>
                <input id="f-sz" className={input} value={draft.sizes} onChange={(e) => upd({ sizes: e.target.value })} placeholder="M, L, W32" />
              </div>
              <div>
                <label htmlFor="f-pmin" className={label}>Prix min (€)</label>
                <input id="f-pmin" inputMode="decimal" className={`${input} chiffres`} value={draft.price_min} onChange={(e) => upd({ price_min: e.target.value })} />
              </div>
              <div>
                <label htmlFor="f-pmax" className={label}>Prix max (€)</label>
                <input id="f-pmax" inputMode="decimal" className={`${input} chiffres`} value={draft.price_max} onChange={(e) => upd({ price_max: e.target.value })} />
              </div>
              <div>
                <label htmlFor="f-mm" className={label}>Marge min (€)</label>
                <input id="f-mm" inputMode="decimal" className={`${input} chiffres`} value={draft.min_margin} onChange={(e) => upd({ min_margin: e.target.value })} placeholder="réglage général" />
              </div>
              <div>
                <label htmlFor="f-ph" className={label}>Photos min</label>
                <input id="f-ph" inputMode="numeric" className={`${input} chiffres`} value={draft.min_photos} onChange={(e) => upd({ min_photos: e.target.value })} />
              </div>
            </div>

            <fieldset className="mt-5">
              <legend className={label}>État</legend>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(CONDITION_LABEL) as Condition[]).map((c) => {
                  const on = draft.conditions.includes(c);
                  return (
                    <label key={c} className={`inline-flex h-10 cursor-pointer items-center rounded-md px-3 text-sm ring-1 ring-inset ${on ? "bg-encre text-craie ring-encre" : "text-fil ring-trait-fort hover:text-encre"}`}>
                      <input type="checkbox" className="sr-only" checked={on} onChange={() => upd({ conditions: on ? draft.conditions.filter((x) => x !== c) : [...draft.conditions, c] })} />
                      {CONDITION_LABEL[c]}
                    </label>
                  );
                })}
              </div>
              <p className="mt-1 text-xs text-fil">Rien de coché = tous les états.</p>
            </fieldset>

            <fieldset className="mt-5">
              <legend className={label}>Niveau d&apos;alerte</legend>
              <div className="grid grid-cols-3 gap-px overflow-hidden rounded-md bg-trait ring-1 ring-trait">
                {LEVELS.map((l) => (
                  <label key={l.v} className={`cursor-pointer p-3 ${draft.alert_level === l.v ? "bg-toile-2" : "bg-toile"}`}>
                    <input type="radio" name="level" className="sr-only" checked={draft.alert_level === l.v} onChange={() => upd({ alert_level: l.v })} />
                    <span className="flex items-center gap-2 text-sm font-medium">
                      <span className={`h-2 w-2 rounded-full ${draft.alert_level === l.v ? "bg-ruban" : "bg-trait-fort"}`} aria-hidden />
                      {l.label}
                    </span>
                    <span className="mt-0.5 block text-xs text-fil">{l.help}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm">
              <input type="checkbox" checked={draft.misspelled_only} onChange={(e) => upd({ misspelled_only: e.target.checked })} className="mt-0.5 h-4 w-4 accent-[var(--ruban)]" />
              <span><span className="font-medium">Seulement les annonces mal référencées</span><span className="block text-fil">Marque mal écrite (« carhart », « ralf lauren ») : moins d&apos;acheteurs les voient.</span></span>
            </label>

            {draft.vinted.vinted_brand_ids || draft.vinted.vinted_catalog_ids || draft.vinted.vinted_size_ids ? (
              <p className="mt-4 text-xs text-fil">Ce filtre garde aussi les marques, catégories et tailles choisies sur Vinted (lien importé).</p>
            ) : null}

            <div className="mt-6 flex flex-wrap gap-2">
              <Button type="submit" variant="ruban" disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer"}</Button>
              <Button type="button" variant="secondaire" onClick={() => setDraft(null)}>Annuler</Button>
            </div>
          </form>
        ) : (
          <Button variant="ruban" onClick={() => { setDraft(toDraft()); setMsg(null); }}>Nouveau filtre</Button>
        )}
      </div>

      <aside className="order-1 flex flex-col gap-4 lg:order-2">
        <section className="rounded-md bg-toile p-4 ring-1 ring-trait">
          <h2 className="etiquette">Importer une recherche Vinted</h2>
          <p className="mt-1 text-sm text-fil">Fais ta recherche sur vinted.fr, copie l&apos;adresse de la page, colle-la ici.</p>
          <div className="mt-3 flex gap-2">
            <label htmlFor="f-url" className="sr-only">Lien Vinted</label>
            <input id="f-url" className={input} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.vinted.fr/catalog?…" inputMode="url" />
            <Button type="button" variant="secondaire" onClick={importUrl} disabled={!url.trim()}>Importer</Button>
          </div>
        </section>

        <section>
          <h2 className="etiquette mb-2">Mes filtres · {filters.length}</h2>
          {filters.length === 0 ? (
            <p className="text-sm text-fil">Aucun filtre. Le bot n&apos;envoie rien au feed tant qu&apos;il n&apos;y en a pas.</p>
          ) : (
            <ul className="flex flex-col gap-px overflow-hidden rounded-md bg-trait ring-1 ring-trait">
              {filters.map((f) => (
                <li key={f.id} className="flex items-center gap-3 bg-toile p-3">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={f.is_active}
                    aria-label={`${f.is_active ? "Désactiver" : "Activer"} ${f.name}`}
                    onClick={() => toggle(f)}
                    className={`relative h-6 w-10 shrink-0 cursor-pointer rounded-full ring-1 ring-inset transition-colors ${f.is_active ? "bg-ruban ring-ruban" : "bg-toile-2 ring-trait-fort"}`}
                  >
                    <span className={`absolute top-1 h-4 w-4 rounded-full transition-[left] ${f.is_active ? "left-5 bg-ruban-encre" : "left-1 bg-fil"}`} />
                  </button>
                  <button type="button" className="min-w-0 flex-1 cursor-pointer text-left" onClick={() => { setDraft(toDraft(f)); setMsg(null); }}>
                    <span className="block truncate text-sm font-medium">{f.name}</span>
                    <span className="block truncate text-xs text-fil">{summary(f.criteria)}</span>
                  </button>
                  <span className="etiquette hidden sm:inline">{f.alert_level}</span>
                  <button type="button" onClick={() => remove(f)} className="h-9 cursor-pointer rounded-md px-2 text-xs text-fil hover:text-perte" aria-label={`Supprimer ${f.name}`}>
                    Suppr.
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>
    </div>
  );
}
