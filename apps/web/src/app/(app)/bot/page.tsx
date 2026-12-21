import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { BotDashboard } from "./bot-dashboard";

export const metadata: Metadata = { title: "État du bot" };

export default function BotPage() {
  return (
    <>
      <PageHeader title="État du bot">Le bot tourne sur ton PC Windows. Il écrit un battement de cœur toutes les 30 secondes.</PageHeader>
      <BotDashboard />
    </>
  );
}
