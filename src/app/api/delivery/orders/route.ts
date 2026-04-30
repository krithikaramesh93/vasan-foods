import { prisma } from "@/lib/prisma";
import { json, requireRole } from "@/lib/api";

export async function GET() {
  const { error, session } = await requireRole(["DELIVERY", "ADMIN"]);
  if (error) return error;

  const orders = await prisma.order.findMany({
    where: {
      driverId: session.userId,
      status: { in: ["READY", "OUT_FOR_DELIVERY"] },
    },
    orderBy: [{ status: "asc" }, { createdAt: "asc" }],
    include: {
      address: true,
      customer: { select: { name: true, phone: true } },
      items: true,
    },
  });
  return json({ orders });
}
