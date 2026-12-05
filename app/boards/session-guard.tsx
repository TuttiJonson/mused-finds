"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// If the user unticked "Keep me signed in", end the session once the browser has been closed.
export default function SessionGuard() {
  const router = useRouter();

  useEffect(() => {
    const notRemembered = localStorage.getItem("mf-remember") === "0";
    const sameBrowserSession = sessionStorage.getItem("mf-active") === "1";
    if (notRemembered && !sameBrowserSession) {
      createClient().auth.signOut().then(() => router.replace("/sign-in"));
    }
  }, [router]);

  return null;
}
