"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FeedRow } from "@flair/shared";
import { supabaseBrowser } from "@/lib/supabase/client";
import { toListingView, type ListingView } from "@/lib/listing-view";
import { ListingCard } from "@/components/listing-card";
import { IconCoeur, IconExterne, IconMasquer } from "@/components/icons";

type Sort = "recent" | "marge" | "remise" | "prix";
const SORTS: { v: Sort; label: string }[] = [
  { v: "recent", label: "Plus récentes" },
  { v: "marge", label: "Meilleure marge" },
  { v: "remise", label: "Plus sous le marché" },
  { v: "prix", label: "Prix le plus bas" },
];
const PAGE = 40;

/** Petit « bip » joué pour une pépite (son généré, aucun fichier à télécharger). */
function bip() {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.25);
  } catch {
    /* navigateur sans son : tant pis */
  }
}

export function LiveFeed({ initial, filters, userId, sound }: {
  initial: FeedRow[];
  filters: { id: string; name: string }[];
  userId: string;
  sound: boolean;
}) {
  const sb = supabaseBrowser();
  const [items, setItems] = useState<ListingView[]>(() => initial.map(toListingView));
  const [fresh, setFresh] = useState<Set<number>>(new Set());
  const [waiting, setWaiting] = useState<ListingView[]>([]);
  const [paused, setPaused] = useState(false);
  const [sort, setSort] = useState<Sort>("recent");
  const [filter, setFilter] = useState<string>("");
  const [loadingMore, setLoadingMore] = useState(false);
  const [end, setEnd] = useState(initial.length < PAGE);
  const [error, setError] = useState<string | null>(null);
  const pausedRef = useRef(paused);
  const optsRef = useRef({ sort, filter });
  const knownRef = useRef<Set<number>>(new Set());
  useEffect(() => {
    pausedRef.current = paused;
    optsRef.current = { sort, filter };
  }, [paused, sort, filter]);
  useEffect(() => {
    knownRef.current = new Set([...items, ...waiting].map((i) => i.id));
  }, [items, waiting]);

  const fetchPage = useCallback(
    async (before: string | null) => {
      const { data, error: e } = await sb.rpc("feed", {
        p_limit: PAGE,
        p_before: before,
        p_filter: optsRef.current.filter || null,
        p_sort: optsRef.current.sort,
      });
      if (e) {
        setError("Impossible de charger le feed. Vérifie ta connexion.");
        return null;
      }
      setError(null);
      return (data ?? []).map(toListingView);
    },
    [sb],
  );

  // Tri ou filtre changé : on recharge depuis le début.
  useEffect(() => {
    let cancelled = false;
    void fetchPage(null).then((rows) => {
      if (cancelled || !rows) return;
      setItems(rows);
      setWaiting([]);
      setEnd(rows.length < PAGE);
    });
    return () => {
      cancelled = true;
    };
  }, [sort, filter, fetchPage]);

  // Temps réel : à chaque nouveau match, on va chercher les dernières annonces.
  useEffect(() => {
    const ch = sb
      .channel("feed-matches")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "filter_matches", filter: `user_id=eq.${userId}` },
        async () => {
          const { data } = await sb.rpc("feed", { p_limit: 10, p_filter: optsRef.current.filter || null });
          const nouveaux = (data ?? []).map(toListingView).filter((r) => !knownRef.current.has(r.id));
          if (nouveaux.length === 0) return;
          nouveaux.forEach((n) => knownRef.current.add(n.id));
          if (sound && nouveaux.some((n) => n.verdict === "pepite")) bip();
          if (pausedRef.current) {
            setWaiting((w) => [...nouveaux, ...w]);
          } else {
            setFresh(new Set(nouveaux.map((n) => n.id)));
            setItems((cur) => [...nouveaux, ...cur]);
          }
        },
      )
      .subscribe();
    return () => void sb.removeChannel(ch);
  }, [sb, userId, sound]);

  const resume = useCallback(() => {
    setPaused(false);
    setItems((cur) => [...waiting.filter((w) => !cur.some((c) => c.id === w.id)), ...cur]);
    setFresh(new Set(waiting.map((w) => w.id)));
    setWaiting([]);
  }, [waiting]);

  // Raccourci clavier : espace = pause / reprise (hors champs de saisie).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable]")) return;
      if (e.key === " ") {
        e.preventDefault();
        if (pausedRef.current) resume();
        else setPaused(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [resume]);

  async function more() {
    const last = items.at(-1);
    if (!last?.matchedAt) return;
    setLoadingMore(true);
    const rows = await fetchPage(new Date(last.matchedAt).toISOString());
    setLoadingMore(false);
    if (!rows) return;
    setItems((cur) => [...cur, ...rows.filter((r) => !cur.some((c) => c.id === r.id))]);
    setEnd(rows.length < PAGE);
  }

  async function toggleFavorite(l: ListingView) {
    const on = !l.favorite;
    setItems((cur) => cur.map((i) => (i.id === l.id ? { ...i, favorite: on } : i)));
    const { error: e } = on
      ? await sb.from("favorites").insert({ listing_id: l.id })
      : await sb.from("favorites").delete().eq("listing_id", l.id);
    if (e) setItems((cur) => cur.map((i) => (i.id === l.id ? { ...i, favorite: !on } : i)));
  }

  async function hide(l: ListingView) {
    const before = items;
    setItems((cur) => cur.filter((i) => i.id !== l.id));
    const { error: e } = await sb.from("hidden_items").insert({ kind: "listing", ref: String(l.id) });
    if (e) setItems(before);
  }

  const action = "flex h-11 items-center justify-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-fil hover:bg-toile-2 hover:text-encre cursor-pointer";

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="tri">Trier</label>
        <select id="tri" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-10 rounded-md bg-toile px-3 text-sm ring-1 ring-inset ring-trait-fort">
          {SORTS.map((s) => <option key={s.v} value={s.v}>{s.label}</option>)}
        </select>
        {filters.length > 1 ? (
          <>
            <label className="sr-only" htmlFor="filtre">Filtre</label>
            <select id="filtre" value={filter} onChange={(e) => setFilter(e.target.value)} className="h-10 rounded-md bg-toile px-3 text-sm ring-1 ring-inset ring-trait-fort">
              <option value="">Tous les filtres</option>
              {filters.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </>
        ) : null}
        <button
          type="button"
          onClick={() => (paused ? resume() : setPaused(true))}
          className={`ml-auto inline-flex h-10 cursor-pointer items-center gap-2 rounded-md px-3 font-mono text-[11px] uppercase tracking-[0.06em] ring-1 ring-inset ${paused ? "bg-ruban text-ruban-encre ring-ruban" : "text-fil ring-trait-fort hover:text-encre"}`}
          aria-pressed={paused}
          title="Raccourci : barre d'espace"
        >
          <span className={`h-2 w-2 rounded-full ${paused ? "bg-ruban-encre" : "voyant bg-ok"}`} aria-hidden />
          {paused ? `En pause${waiting.length ? ` · ${waiting.length} nouvelles` : ""}` : "En direct"}
        </button>
      </div>

      {error ? <p role="alert" className="mb-4 rounded-md px-3 py-2 text-sm text-perte ring-1 ring-perte/40">{error}</p> : null}

      {items.length === 0 ? (
        <p className="rounded-md border border-dashed border-trait-fort p-6 text-fil">
          Aucune annonce pour ce choix. Les nouvelles arriveront ici toutes seules.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5" aria-live="polite">
          {items.map((l) => (
            <li key={l.id}>
              <ListingCard
                l={l}
                fresh={fresh.has(l.id)}
                actions={
                  <>
                    <button type="button" className={action} onClick={() => toggleFavorite(l)} aria-pressed={l.favorite} aria-label={l.favorite ? "Retirer des favoris" : "Ajouter aux favoris"}>
                      <IconCoeur width={16} height={16} className={l.favorite ? "fill-ruban text-ruban" : ""} />
                    </button>
                    <button type="button" className={`${action} border-x border-trait`} onClick={() => hide(l)} aria-label="Masquer cette annonce">
                      <IconMasquer width={16} height={16} />
                    </button>
                    <a href={l.url} target="_blank" rel="noopener noreferrer" className={`${action} !text-encre`} aria-label="Ouvrir sur Vinted pour acheter">
                      Vinted <IconExterne width={14} height={14} />
                    </a>
                  </>
                }
              />
            </li>
          ))}
        </ul>
      )}

      {!end && items.length > 0 ? (
        <div className="mt-6 flex justify-center">
          <button type="button" onClick={more} disabled={loadingMore} className="h-11 cursor-pointer rounded-md px-5 text-sm ring-1 ring-inset ring-trait-fort hover:bg-toile-2 disabled:opacity-50">
            {loadingMore ? "Chargement…" : "Voir les annonces plus anciennes"}
          </button>
        </div>
      ) : null}
    </>
  );
}
