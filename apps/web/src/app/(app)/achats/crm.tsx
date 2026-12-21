"use client";
import { useMemo, useState } from "react";
import type { Expense, Sale, StockItem, StockStatus } from "@flair/shared";
import { itemCost, monthSummary, saleProfit } from "@flair/shared";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Button } from "@/components/ui";
import { eur, eurSigne } from "@/lib/format";

const STATUS: Record<StockStatus, string> = {
  a_recevoir: "À recevoir", recu: "Reçu", a_photographier: "À photographier", en_ligne: "En ligne",
  reserve: "Réservé", vendu: "Vendu", envoye: "Envoyé", termine: "Terminé", litige: "Litige", retour: "Retour",
};
const SOLD: StockStatus[] = ["vendu", "envoye", "termine"];
const SOURCES: Record<StockItem["source"], string> = {
  vinted: "Vinted", friperie: "Friperie", vide_grenier: "Vide-grenier", depot_vente: "Dépôt-vente", lot: "Lot", autre: "Autre",
};
const PLATFORMS: Record<Sale["platform"], string> = {
  vinted: "Vinted", leboncoin: "Leboncoin", ebay: "eBay", facebook: "Facebook", main_propre: "Main propre", autre: "Autre",
};
const EXP_CAT: Record<Expense["category"], string> = {
  emballage: "Emballage", transport: "Transport", abonnement: "Abonnement", materiel: "Matériel", autre: "Autre",
};

const input = "h-11 w-full rounded-md bg-toile-2 px-3 text-base ring-1 ring-inset ring-trait focus:ring-trait-fort outline-none";
const lab = "etiquette mb-1.5 block";
const today = () => new Date().toISOString().slice(0, 10);
const n = (s: string) => {
  const v = Number(s.replace(",", "."));
  return Number.isFinite(v) && v >= 0 ? v : NaN;
};
const days = (from: string) => Math.floor((Date.now() - new Date(from).getTime()) / 86_400_000);

function Kpi({ label, value, tone }: { label: string; value: string; tone?: "ok" | "perte" }) {
  return (
    <div className="bg-toile p-4">
      <p className="etiquette">{label}</p>
      <p className={`mt-2 text-xl chiffres ${tone === "ok" ? "text-ruban-texte" : tone === "perte" ? "text-perte" : "text-encre"}`}>{value}</p>
    </div>
  );
}

export function Crm({ items: i0, sales: s0, expenses: e0, goal, monthStart }: {
  items: StockItem[]; sales: Sale[]; expenses: Expense[]; goal: number; monthStart: string;
}) {
  const sb = supabaseBrowser();
  const [items, setItems] = useState(i0);
  const [sales, setSales] = useState(s0);
  const [expenses, setExpenses] = useState(e0);
  const [panel, setPanel] = useState<null | "achat" | "depense" | { vente: StockItem }>(null);
  const [view, setView] = useState<"stock" | "vendus">("stock");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const monthSales = sales.filter((s) => s.sold_at >= monthStart && byId.has(s.stock_item_id));
  const sum = monthSummary(monthSales.map((s) => ({ sale: s, item: byId.get(s.stock_item_id)! })), expenses.map((e) => e.amount), goal);
  const stock = items.filter((i) => !SOLD.includes(i.status));
  const immobilise = stock.reduce((a, i) => a + itemCost(i), 0);
  const dormants = stock.filter((i) => i.status === "en_ligne" && i.listed_at && days(i.listed_at) > 30);
  const shown = view === "stock" ? stock : items.filter((i) => SOLD.includes(i.status));

  // ---- formulaires ----
  const [a, setA] = useState({ title: "", size: "", source: "vinted" as StockItem["source"], purchase_price: "", purchase_fees: "", inbound_shipping: "", bought_at: today(), listed_price: "" });
  const [v, setV] = useState({ platform: "vinted" as Sale["platform"], sale_price: "", platform_fees: "0", shipping_cost: "0", sold_at: today() });
  const [d, setD] = useState({ label: "", category: "emballage" as Expense["category"], amount: "", spent_at: today() });

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    const price = n(a.purchase_price);
    if (!a.title.trim() || Number.isNaN(price)) return setErr("Il faut au moins un titre et un prix d'achat.");
    setBusy(true);
    const { data, error } = await sb.from("stock_items").insert({
      title: a.title.trim(), size: a.size.trim() || null, source: a.source, purchase_price: price,
      purchase_fees: n(a.purchase_fees || "0") || 0, inbound_shipping: n(a.inbound_shipping || "0") || 0,
      bought_at: a.bought_at, status: a.listed_price ? "en_ligne" : "a_recevoir",
      listed_price: a.listed_price ? n(a.listed_price) : null, listed_at: a.listed_price ? today() : null,
    }).select().single();
    setBusy(false);
    if (error || !data) return setErr("Ajout impossible. Réessaie.");
    setItems((cur) => [data, ...cur]);
    setA({ ...a, title: "", size: "", purchase_price: "", purchase_fees: "", inbound_shipping: "", listed_price: "" });
    setPanel(null);
    setErr(null);
  }

  async function setStatus(item: StockItem, status: StockStatus) {
    if (status === "vendu" && !sales.some((s) => s.stock_item_id === item.id)) {
      setV({ ...v, sale_price: item.listed_price?.toString() ?? "" });
      return setPanel({ vente: item });
    }
    const patch: Partial<StockItem> = { status };
    if (status === "en_ligne" && !item.listed_at) patch.listed_at = today();
    setItems((cur) => cur.map((x) => (x.id === item.id ? { ...x, ...patch } : x)));
    const { error } = await sb.from("stock_items").update(patch).eq("id", item.id);
    if (error) setItems((cur) => cur.map((x) => (x.id === item.id ? item : x)));
  }

  async function addSale(e: React.FormEvent, item: StockItem) {
    e.preventDefault();
    const price = n(v.sale_price);
    if (Number.isNaN(price)) return setErr("Indique le prix de vente.");
    setBusy(true);
    const { data, error } = await sb.from("sales").insert({
      stock_item_id: item.id, platform: v.platform, sale_price: price,
      platform_fees: n(v.platform_fees || "0") || 0, shipping_cost: n(v.shipping_cost || "0") || 0, sold_at: v.sold_at,
    }).select().single();
    if (!error && data) {
      await sb.from("stock_items").update({ status: "vendu" }).eq("id", item.id);
      setSales((cur) => [data, ...cur]);
      setItems((cur) => cur.map((x) => (x.id === item.id ? { ...x, status: "vendu" } : x)));
      setPanel(null);
      setErr(null);
    } else setErr("Enregistrement de la vente impossible.");
    setBusy(false);
  }

  async function addExpense(e: React.FormEvent) {
    e.preventDefault();
    const amount = n(d.amount);
    if (!d.label.trim() || Number.isNaN(amount)) return setErr("Il faut un libellé et un montant.");
    setBusy(true);
    const { data, error } = await sb.from("expenses").insert({ label: d.label.trim(), category: d.category, amount, spent_at: d.spent_at }).select().single();
    setBusy(false);
    if (error || !data) return setErr("Ajout impossible.");
    if (data.spent_at >= monthStart) setExpenses((cur) => [data, ...cur]);
    setD({ ...d, label: "", amount: "" });
    setPanel(null);
    setErr(null);
  }

  async function remove(item: StockItem) {
    if (!confirm(`Supprimer « ${item.title} » et sa vente éventuelle ?`)) return;
    const { error } = await sb.from("stock_items").delete().eq("id", item.id);
    if (!error) {
      setItems((cur) => cur.filter((x) => x.id !== item.id));
      setSales((cur) => cur.filter((s) => s.stock_item_id !== item.id));
    }
  }

  function exportCsv() {
    const rows = [["date", "article", "taille", "source", "plateforme", "prix_achat_total", "prix_vente", "frais", "port", "benefice"]];
    for (const s of sales) {
      const i = byId.get(s.stock_item_id);
      if (!i) continue;
      rows.push([s.sold_at, i.title, i.size ?? "", SOURCES[i.source], PLATFORMS[s.platform], String(itemCost(i)), String(s.sale_price), String(s.platform_fees), String(s.shipping_cost), String(saleProfit(s, i))]);
    }
    const csv = rows.map((r) => r.map((c) => `"${c.replaceAll('"', '""')}"`).join(";")).join("\n");
    const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `flair-ventes-${today()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const vente = panel && typeof panel === "object" ? panel.vente : null;

  return (
    <div className="flex flex-col gap-6">
      {/* Objectif du mois */}
      <section className="hud rounded-md bg-toile p-4 ring-1 ring-trait md:p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="etiquette">Bénéfice net du mois</p>
            <p className={`mt-1 text-4xl chiffres ${sum.net < 0 ? "text-perte" : "text-encre"}`}>{eur(sum.net)}</p>
          </div>
          <p className="text-sm text-fil chiffres">objectif {eur(goal)} · {sum.goalPct} %</p>
        </div>
        <div className="relative mt-4 h-2 bg-toile-2" role="progressbar" aria-valuenow={sum.goalPct} aria-valuemin={0} aria-valuemax={100} aria-label="Progression vers l'objectif">
          <div className="h-full bg-ruban shadow-[0_0_12px_var(--lueur)]" style={{ width: `${sum.goalPct}%` }} />
          {[25, 50, 75].map((t) => <span key={t} className="absolute top-0 h-full w-px bg-craie" style={{ left: `${t}%` }} aria-hidden />)}
        </div>
      </section>

      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-md bg-trait ring-1 ring-trait md:grid-cols-5">
        <Kpi label="Chiffre d'affaires" value={eur(sum.revenue)} />
        <Kpi label="Ventes" value={String(sum.sales)} />
        <Kpi label="Panier moyen" value={sum.avgBasket !== null ? eur(sum.avgBasket) : "—"} />
        <Kpi label="Retour sur achat" value={sum.roi !== null ? `${Math.round(sum.roi)} %` : "—"} tone={sum.roi !== null && sum.roi > 0 ? "ok" : undefined} />
        <Kpi label="Argent immobilisé" value={eur(immobilise)} />
      </section>

      {dormants.length ? (
        <p className="rounded-md px-3 py-2 text-sm ring-1 ring-perte/40">
          <span className="text-perte">{dormants.length} article{dormants.length > 1 ? "s dorment" : " dort"}</span> depuis plus de 30 jours en ligne,
          soit <span className="chiffres">{eur(dormants.reduce((x, i) => x + itemCost(i), 0))}</span> bloqués. Pense à baisser le prix ou à faire une offre aux favoris.
        </p>
      ) : null}

      {err ? <p role="alert" className="rounded-md px-3 py-2 text-sm text-perte ring-1 ring-perte/40">{err}</p> : null}

      <div className="flex flex-wrap gap-2">
        <Button variant="ruban" onClick={() => setPanel(panel === "achat" ? null : "achat")}>Ajouter un achat</Button>
        <Button variant="secondaire" onClick={() => setPanel(panel === "depense" ? null : "depense")}>Ajouter une dépense</Button>
        <Button variant="discret" onClick={exportCsv} disabled={sales.length === 0}>Exporter les ventes (CSV)</Button>
      </div>

      {panel === "achat" ? (
        <form onSubmit={addItem} className="hud grid gap-4 rounded-md bg-toile p-4 ring-1 ring-trait sm:grid-cols-2 md:p-5">
          <div className="sm:col-span-2"><label className={lab} htmlFor="a-t">Article</label><input id="a-t" className={input} value={a.title} onChange={(e) => setA({ ...a, title: e.target.value })} placeholder="Veste Carhartt Detroit marron" /></div>
          <div><label className={lab} htmlFor="a-s">Taille</label><input id="a-s" className={input} value={a.size} onChange={(e) => setA({ ...a, size: e.target.value })} /></div>
          <div><label className={lab} htmlFor="a-src">Source</label>
            <select id="a-src" className={input} value={a.source} onChange={(e) => setA({ ...a, source: e.target.value as StockItem["source"] })}>
              {Object.entries(SOURCES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select></div>
          <div><label className={lab} htmlFor="a-p">Prix payé (€)</label><input id="a-p" inputMode="decimal" className={`${input} chiffres`} value={a.purchase_price} onChange={(e) => setA({ ...a, purchase_price: e.target.value })} /></div>
          <div><label className={lab} htmlFor="a-f">Frais (protection) (€)</label><input id="a-f" inputMode="decimal" className={`${input} chiffres`} value={a.purchase_fees} onChange={(e) => setA({ ...a, purchase_fees: e.target.value })} placeholder="0" /></div>
          <div><label className={lab} htmlFor="a-sh">Port payé (€)</label><input id="a-sh" inputMode="decimal" className={`${input} chiffres`} value={a.inbound_shipping} onChange={(e) => setA({ ...a, inbound_shipping: e.target.value })} placeholder="0" /></div>
          <div><label className={lab} htmlFor="a-d">Acheté le</label><input id="a-d" type="date" className={input} value={a.bought_at} onChange={(e) => setA({ ...a, bought_at: e.target.value })} /></div>
          <div><label className={lab} htmlFor="a-l">Déjà en vente à (€, facultatif)</label><input id="a-l" inputMode="decimal" className={`${input} chiffres`} value={a.listed_price} onChange={(e) => setA({ ...a, listed_price: e.target.value })} /></div>
          <div className="flex items-end gap-2 sm:col-span-2"><Button type="submit" variant="ruban" disabled={busy}>Ajouter au stock</Button><Button type="button" variant="secondaire" onClick={() => setPanel(null)}>Annuler</Button></div>
        </form>
      ) : null}

      {panel === "depense" ? (
        <form onSubmit={addExpense} className="hud grid gap-4 rounded-md bg-toile p-4 ring-1 ring-trait sm:grid-cols-4 md:p-5">
          <div className="sm:col-span-2"><label className={lab} htmlFor="d-l">Libellé</label><input id="d-l" className={input} value={d.label} onChange={(e) => setD({ ...d, label: e.target.value })} placeholder="Sacs d'envoi x50" /></div>
          <div><label className={lab} htmlFor="d-c">Catégorie</label>
            <select id="d-c" className={input} value={d.category} onChange={(e) => setD({ ...d, category: e.target.value as Expense["category"] })}>
              {Object.entries(EXP_CAT).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select></div>
          <div><label className={lab} htmlFor="d-a">Montant (€)</label><input id="d-a" inputMode="decimal" className={`${input} chiffres`} value={d.amount} onChange={(e) => setD({ ...d, amount: e.target.value })} /></div>
          <div className="flex gap-2 sm:col-span-4"><Button type="submit" variant="ruban" disabled={busy}>Ajouter</Button><Button type="button" variant="secondaire" onClick={() => setPanel(null)}>Annuler</Button></div>
        </form>
      ) : null}

      {vente ? (
        <form onSubmit={(e) => addSale(e, vente)} className="hud grid gap-4 rounded-md bg-toile p-4 ring-1 ring-ruban/50 sm:grid-cols-2 md:p-5">
          <p className="sm:col-span-2"><span className="etiquette block">Vente de</span><span className="font-medium">{vente.title}</span> <span className="text-sm text-fil chiffres">· coûté {eur(itemCost(vente))}</span></p>
          <div><label className={lab} htmlFor="v-p">Plateforme</label>
            <select id="v-p" className={input} value={v.platform} onChange={(e) => setV({ ...v, platform: e.target.value as Sale["platform"] })}>
              {Object.entries(PLATFORMS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select></div>
          <div><label className={lab} htmlFor="v-s">Prix de vente (€)</label><input id="v-s" inputMode="decimal" className={`${input} chiffres`} value={v.sale_price} onChange={(e) => setV({ ...v, sale_price: e.target.value })} /></div>
          <div><label className={lab} htmlFor="v-f">Frais plateforme (€)</label><input id="v-f" inputMode="decimal" className={`${input} chiffres`} value={v.platform_fees} onChange={(e) => setV({ ...v, platform_fees: e.target.value })} /><p className="mt-1 text-xs text-fil">Sur Vinted, le vendeur ne paie pas de frais.</p></div>
          <div><label className={lab} htmlFor="v-sh">Port à ta charge (€)</label><input id="v-sh" inputMode="decimal" className={`${input} chiffres`} value={v.shipping_cost} onChange={(e) => setV({ ...v, shipping_cost: e.target.value })} /></div>
          <div><label className={lab} htmlFor="v-d">Vendu le</label><input id="v-d" type="date" className={input} value={v.sold_at} onChange={(e) => setV({ ...v, sold_at: e.target.value })} /></div>
          <p className="self-end text-sm chiffres">
            Bénéfice : {Number.isNaN(n(v.sale_price)) ? "—" : eurSigne(saleProfit({ sale_price: n(v.sale_price), platform_fees: n(v.platform_fees || "0") || 0, shipping_cost: n(v.shipping_cost || "0") || 0 }, vente))}
          </p>
          <div className="flex gap-2 sm:col-span-2"><Button type="submit" variant="ruban" disabled={busy}>Enregistrer la vente</Button><Button type="button" variant="secondaire" onClick={() => setPanel(null)}>Annuler</Button></div>
        </form>
      ) : null}

      <section>
        <div className="mb-2 flex gap-1" role="tablist">
          {(["stock", "vendus"] as const).map((t) => (
            <button key={t} role="tab" aria-selected={view === t} onClick={() => setView(t)} className={`h-9 cursor-pointer rounded-md px-3 font-mono text-[11px] uppercase tracking-[0.06em] ${view === t ? "bg-toile-2 text-encre" : "text-fil hover:text-encre"}`}>
              {t === "stock" ? `En stock · ${stock.length}` : `Vendus · ${items.length - stock.length}`}
            </button>
          ))}
        </div>
        {shown.length === 0 ? (
          <p className="rounded-md border border-dashed border-trait-fort p-6 text-fil">
            {view === "stock" ? "Aucun article en stock. Ajoute ton premier achat avec le bouton ci-dessus." : "Aucune vente enregistrée pour l'instant."}
          </p>
        ) : (
          <ul className="flex flex-col gap-px overflow-hidden rounded-md bg-trait ring-1 ring-trait">
            {shown.map((i) => {
              const s = sales.find((x) => x.stock_item_id === i.id);
              const dormant = dormants.includes(i);
              return (
                <li key={i.id} className="grid grid-cols-[1fr_auto] items-center gap-3 bg-toile p-3 md:grid-cols-[1fr_7rem_7rem_10rem_auto]">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{i.title}{i.size ? <span className="ml-2 font-mono text-[11px] uppercase text-fil">{i.size}</span> : null}</p>
                    <p className="text-xs text-fil">{SOURCES[i.source]} · acheté il y a {days(i.bought_at)} j{dormant ? <span className="text-perte"> · dort depuis {days(i.listed_at!)} j</span> : null}</p>
                  </div>
                  <p className="hidden text-right text-sm chiffres md:block"><span className="etiquette block !text-[10px]">Coût</span>{eur(itemCost(i))}</p>
                  <p className="hidden text-right text-sm chiffres md:block">
                    <span className="etiquette block !text-[10px]">{s ? "Bénéfice" : "En vente"}</span>
                    {s ? <span className={saleProfit(s, i) < 0 ? "text-perte" : "text-ruban-texte"}>{eurSigne(saleProfit(s, i))}</span> : i.listed_price !== null ? eur(i.listed_price) : "—"}
                  </p>
                  <label className="sr-only" htmlFor={`st-${i.id}`}>Statut</label>
                  <select id={`st-${i.id}`} value={i.status} onChange={(e) => setStatus(i, e.target.value as StockStatus)} className="h-10 rounded-md bg-toile-2 px-2 text-sm ring-1 ring-inset ring-trait">
                    {Object.entries(STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                  <button type="button" onClick={() => remove(i)} className="hidden h-9 cursor-pointer px-2 text-xs text-fil hover:text-perte md:block" aria-label={`Supprimer ${i.title}`}>Suppr.</button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {expenses.length ? (
        <section>
          <h2 className="etiquette mb-2">Dépenses du mois · {eur(sum.expenses)}</h2>
          <ul className="flex flex-col gap-px overflow-hidden rounded-md bg-trait text-sm ring-1 ring-trait">
            {expenses.map((e) => (
              <li key={e.id} className="flex justify-between gap-3 bg-toile px-3 py-2">
                <span>{e.label} <span className="text-fil">· {EXP_CAT[e.category]}</span></span>
                <span className="chiffres">{eur(e.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
