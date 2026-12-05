import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "./actions";
import SessionGuard from "./session-guard";

export const metadata = { title: "My Finds · Mused Finds" };

// Placeholder board: proves sign-in works. The real board is the next piece.
export default async function BoardsPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/sign-in");

  const { data: profile } = await supabase
    .from("profiles")
    .select("name")
    .eq("id", data.claims.sub)
    .maybeSingle();

  return (
    <main style={{ padding: "48px 40px", maxWidth: 720 }}>
      <SessionGuard />
      <h1 className="heading">All finds</h1>
      <div className="divider" />
      <p className="subline">
        Signed in{profile?.name ? ` as ${profile.name}` : ""}. The board comes next.
      </p>
      <form action={signOut} style={{ marginTop: 32 }}>
        <button type="submit" className="btn btn-secondary">Sign out</button>
      </form>
    </main>
  );
}
