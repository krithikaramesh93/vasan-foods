import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { json, requireRole, badRequest } from "@/lib/api";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireRole(["ADMIN"]);
  if (error) return error;
  const { id } = await params;
  const { driverId } = await req.json().catch(() => ({}));

  if (driverId) {
    const driver = await prisma.user.findUnique({ where: { id: driverId } });
    if (!driver || (driver.role !== "DELIVERY" && driver.role !== "ADMIN")) return badRequest("Invalid driver.");
  }

  const updated = await prisma.order.update({
    where: { id },
    data: { driverId: driverId ?? null },
  });
  return json({ order: updated });
}
