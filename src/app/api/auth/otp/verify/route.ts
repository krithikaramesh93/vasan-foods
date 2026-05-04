import { NextRequest } from "next/server";
import { verifyOtp } from "@/lib/otp";
import { setSessionCookie } from "@/lib/session";
import { badRequest, json } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import type { Role } from "@/lib/types";

export async function POST(req: NextRequest) {
  const { phone, code, name } = await req.json().catch(() => ({}));
  if (!phone || !code) return badRequest("Phone and code are required.");

  const result = await verifyOtp(phone, code);
  if ("error" in result) return badRequest(result.error);

  // Find or create the user. Name is optional and only set for new users.
  const user = await prisma.user.upsert({
    where: { phone: result.phone },
    create: { phone: result.phone, name: name?.trim() || null },
    update: name?.trim() ? { name: name.trim() } : {},
  });

  await setSessionCookie({
    userId: user.id,
    phone: user.phone,
    role: user.role as Role,
    name: user.name,
  });

  return json({ ok: true, role: user.role, name: user.name });
}
