"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Button } from "@/components/ui";

const FIELD = "h-11 w-full rounded-sm bg-toile px-3 text-encre ring-1 ring-trait outline-none focus:ring-2 focus:ring-ruban";

/** Traduit les erreurs Supabase en français, avec la marche à suivre. */
function message(e: string): string {
  if (/Invalid login credentials/i.test(e)) return "E-mail ou mot de passe incorrect.";
  if (/Email not confirmed/i.test(e)) return "Confirme d'abord ton e-mail avec le lien reçu.";
  if (/Inscriptions fermées|Database error saving new user/i.test(e)) return "Le compte existe déjà : connecte-toi avec ton e-mail.";
  if (/at least 6|Password should/i.test(e)) return "Le mot de passe doit faire au moins 8 caractères.";
  return e;
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<"connexion" | "creation">("connexion");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(params.get("erreur") === "lien" ? "Ce lien a expiré. Connecte-toi ou recrée le compte." : null);
  const [info, setInfo] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const sb = supabaseBrowser();
    if (mode === "connexion") {
      const { error: err } = await sb.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (err) return setError(message(err.message));
      router.replace(params.get("suite") ?? "/feed");
      router.refresh();
    } else {
      if (password.length < 8) { setBusy(false); return setError("Le mot de passe doit faire au moins 8 caractères."); }
      const { data, error: err } = await sb.auth.signUp({
        email, password, options: { emailRedirectTo: `${location.origin}/auth/callback` },
      });
      setBusy(false);
      if (err) return setError(message(err.message));
      if (data.session) { router.replace("/feed"); router.refresh(); }
      else setInfo("Compte créé. Ouvre le lien reçu par e-mail pour l'activer.");
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 grid gap-3">
      <label className="grid gap-1 text-sm font-medium">
        E-mail
        <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={FIELD} />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        Mot de passe
        <input type="password" required minLength={mode === "creation" ? 8 : undefined} autoComplete={mode === "connexion" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} className={FIELD} />
      </label>
      {error ? <p role="alert" className="text-sm text-perte">{error}</p> : null}
      {info ? <p role="status" className="rounded-sm bg-toile px-3 py-2 text-sm ring-1 ring-trait">{info}</p> : null}
      <Button type="submit" disabled={busy} className="mt-1 w-full">
        {busy ? "Un instant…" : mode === "connexion" ? "Se connecter" : "Créer mon compte"}
      </Button>
      <button
        type="button"
        onClick={() => { setMode(mode === "connexion" ? "creation" : "connexion"); setError(null); }}
        className="h-11 text-sm font-medium text-fil underline decoration-trait-fort underline-offset-4 hover:text-encre"
      >
        {mode === "connexion" ? "Première fois ? Créer le compte" : "J'ai déjà un compte"}
      </button>
    </form>
  );
}
