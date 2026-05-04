// Admin: live list of orders for the kitchen dashboard.
import { prisma } from "@/lib/prisma";
import { json, requireRole } from "@/lib/api";

export async function GET() {
  const { error } = await requireRole(["ADMIN"]);
  if (error) return error;

  // Active = anything not delivered/cancelled, plus the last 24h of completed.
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const orders = await prisma.order.findMany({
    where: {
      OR: [
        { status: { notIn: ["DELIVERED", "CANCELLED"] } },
        { completedAt: { gte: since } },
      ],
    },
    orderBy: { createdAt: "desc" },
    include: {
      items: true,
      address: true,
      customer: { select: { name: true, phone: true } },
    },
  });

  return json({ orders });
}
