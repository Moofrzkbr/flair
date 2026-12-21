"use client";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Button } from "@/components/ui";

export function SignOut() {
  const router = useRouter();
  return (
    <Button variant="secondaire" onClick={async () => { await supabaseBrowser().auth.signOut(); router.replace("/connexion"); router.refresh(); }}>
      Se déconnecter
    </Button>
  );
}
