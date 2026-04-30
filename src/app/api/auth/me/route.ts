import { getSession } from "@/lib/session";
import { json } from "@/lib/api";

export async function GET() {
  const s = await getSession();
  return json({ user: s });
}
