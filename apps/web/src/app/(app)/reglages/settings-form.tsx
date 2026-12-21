"use client";
import { useState } from "react";
import type { UserSettings } from "@flair/shared";
import { maxBuyPrice } from "@flair/shared";
import { supabaseBrowser } from "@/lib/supabase/client";
import { eur } from "@/lib/format";
import { Button } from "@/components/ui";

const FIELDS = [
  { key: "monthly_goal", label: "Objectif de bénéfice par mois", suffix: "€", step: 10 },
  { key: "min_margin", label: "Marge minimum par article", suffix: "€", step: 0.5 },
  { key: "default_shipping", label: "Port payé quand j'achète", suffix: "€", step: 0.1 },
] as const;
type Key = (typeof FIELDS)[number]["key"];

export function SettingsForm({ initial }: { initial: UserSettings }) {
  const [values, setValues] = useState<Record<Key, string>>({
    monthly_goal: String(initial.monthly_goal),
    min_margin: String(initial.min_margin),
    default_shipping: String(initial.default_shipping),
  });
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const num = (k: Key) => Number(values[k].replace(",", "."));
  const valid = FIELDS.every((f) => Number.isFinite(num(f.key)) && num(f.key) >= 0);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setState("saving");
    const { error } = await supabaseBrowser()
      .from("user_settings")
      .update({ monthly_goal: num("monthly_goal"), min_margin: num("min_margin"), default_shipping: num("default_shipping") })
      .eq("user_id", initial.user_id);
    setState(error ? "error" : "saved");
  }

  // Exemple concret pour comprendre l'effet des réglages
  const example = maxBuyPrice(30, num("min_margin") || 0, num("default_shipping") || 0);

  return (
    <form onSubmit={save} className="mt-4 grid gap-3">
      {FIELDS.map((f) => (
        <label key={f.key} className="grid grid-cols-[1fr_8rem] items-center gap-3">
          <span className="text-sm text-encre">{f.label}</span>
          <span className="flex h-11 items-center rounded-sm bg-toile-2 pr-3 ring-1 ring-trait focus-within:ring-2 focus-within:ring-ruban">
            <input
              inputMode="decimal"
              value={values[f.key]}
              onChange={(e) => { setValues({ ...values, [f.key]: e.target.value }); setState("idle"); }}
              className="h-full w-full bg-transparent px-3 text-right font-semibold text-encre outline-none chiffres"
            />
            <span className="text-sm text-fil">{f.suffix}</span>
          </span>
        </label>
      ))}
      <p className="rounded-sm bg-toile-2 px-3 py-2 text-sm text-fil chiffres">
        Exemple : un article qui se revend 30 € ne doit pas coûter plus de <strong className="text-encre">{eur(example)}</strong> (frais de protection inclus).
      </p>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={!valid || state === "saving"}>{state === "saving" ? "Enregistrement…" : "Enregistrer"}</Button>
        <span role="status" className="text-sm text-fil">
          {state === "saved" ? "Enregistré" : state === "error" ? <span className="text-perte">Échec de l&apos;enregistrement, réessaie.</span> : null}
        </span>
      </div>
    </form>
  );
}
