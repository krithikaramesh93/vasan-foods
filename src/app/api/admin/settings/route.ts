import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { json, requireRole } from "@/lib/api";

export async function GET() {
  const { error } = await requireRole(["ADMIN"]);
  if (error) return error;
  const setting = await prisma.setting.upsert({
    where: { key: "singleton" }, create: { key: "singleton" }, update: {},
  });
  return json({ setting });
}

export async function PATCH(req: NextRequest) {
  const { error } = await requireRole(["ADMIN"]);
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  const data: Record<string, unknown> = {};
  for (const k of ["restaurantName", "slotWindows", "contactPhone"] as const) {
    if (typeof body[k] === "string") data[k] = body[k];
  }
  for (const k of ["acceptingOrders"] as const) {
    if (typeof body[k] === "boolean") data[k] = body[k];
  }
  for (const k of ["deliveryFeeMinor", "minOrderMinor", "deliveryRadiusKm", "slotCutoffMinutes", "asapPrepMinutes"] as const) {
    if (typeof body[k] === "number") data[k] = body[k];
  }
  const setting = await prisma.setting.update({ where: { key: "singleton" }, data });
  return json({ setting });
}
