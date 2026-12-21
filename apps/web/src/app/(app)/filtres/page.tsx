import type { Metadata } from "next";
import { supabaseServer } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { FiltersEditor } from "./filters-editor";

export const metadata: Metadata = { title: "Filtres" };

export default async function FiltresPage() {
  const sb = await supabaseServer();
  const { data } = await sb.from("filters").select("*").order("created_at");
  return (
    <>
      <PageHeader title="Filtres">Ce que le bot doit te signaler. Chaque filtre a son propre niveau d&apos;alerte.</PageHeader>
      <FiltersEditor initial={data ?? []} />
    </>
  );
}
