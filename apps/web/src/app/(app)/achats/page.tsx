import type { Metadata } from "next";
import { supabaseServer } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { Crm } from "./crm";

export const metadata: Metadata = { title: "Achats et ventes" };

export default async function AchatsPage() {
  const sb = await supabaseServer();
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const [{ data: items }, { data: sales }, { data: expenses }, { data: settings }] = await Promise.all([
    sb.from("stock_items").select("*").order("bought_at", { ascending: false }).limit(500),
    sb.from("sales").select("*").order("sold_at", { ascending: false }).limit(1000),
    sb.from("expenses").select("*").gte("spent_at", monthStart).order("spent_at", { ascending: false }),
    sb.from("user_settings").select("monthly_goal").maybeSingle(),
  ]);

  return (
    <>
      <PageHeader title="Achats et ventes">Ton stock, tes ventes et ton bénéfice du mois face à ton objectif.</PageHeader>
      <Crm
        items={items ?? []}
        sales={sales ?? []}
        expenses={expenses ?? []}
        goal={Number(settings?.monthly_goal ?? 500)}
        monthStart={monthStart}
      />
    </>
  );
}
