import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Wordmark } from "@/components/wordmark";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Connexion" };

export default function ConnexionPage() {
  return (
    <div className="pt-sur grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 inline-block"><Wordmark /></Link>
        <h1 className="text-2xl font-extrabold tracking-[-0.03em]">Connexion</h1>
        <p className="mt-1 text-fil">Flair est un outil personnel : un seul compte peut être créé.</p>
        <Suspense fallback={<div className="mt-6 h-56 squelette" />}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
