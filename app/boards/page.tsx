import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import BoardApp from "./board-app";
import SessionGuard from "./session-guard";

export const metadata = { title: "My Finds · Mused Finds" };

export default async function BoardsPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/sign-in");

  const userId = data.claims.sub;
  const { data: profile } = await supabase
    .from("profiles")
    .select("name")
    .eq("id", userId)
    .maybeSingle();

  const email = typeof data.claims.email === "string" ? data.claims.email : "";
  const name = profile?.name || email.split("@")[0] || "You";

  return (
    <>
      <SessionGuard />
      <BoardApp userId={userId} name={name} email={email} />
    </>
  );
}
