"use client";

import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export function SignOut() {
  const router = useRouter();

  return (
    <button
      type="button"
      className="btn secondary"
      onClick={async () => {
        await createClient().auth.signOut();
        router.push("/");
        router.refresh();
      }}
    >
      <LogOut className="h-4 w-4 text-[#a13d32]" />
      <span>Sign out</span>
    </button>
  );
}
