import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import type { Session } from "@/lib/auth";

export async function getLeadershipSession(): Promise<Session | null> {
  const session = await getSession();
  if (!session) return null;

  const user = db.prepare("SELECT role FROM users WHERE id = ?").get(session.userId) as
    | { role: string }
    | undefined;

  return user?.role === "LEADER" ? { ...session, role: "LEADER" } : null;
}
