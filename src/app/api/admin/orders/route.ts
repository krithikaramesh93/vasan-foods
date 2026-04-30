// Admin: live list of orders for the kitchen dashboard.
import { prisma } from "@/lib/prisma";
import { json, requireRole } from "@/lib/api";

export async function GET() {
  const { error } = await requireRole(["ADMIN"]);
  if (error) return error;

  // Active orders = anything not yet delivered/picked-up/cancelled in the last 24h.
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const orders = await prisma.order.findMany({
    where: {
      OR: [
        { status: { notIn: ["DELIVERED", "PICKED_UP", "CANCELLED"] } },
        { completedAt: { gte: since } },
      ],
    },
    orderBy: { createdAt: "desc" },
    include: {
      items: true,
      address: true,
      customer: { select: { name: true, phone: true } },
      driver: { select: { id: true, name: true, phone: true } },
    },
  });

  const drivers = await prisma.user.findMany({
    where: { role: { in: ["DELIVERY", "ADMIN"] } },
    select: { id: true, name: true, phone: true, role: true },
  });

  return json({ orders, drivers });
}
