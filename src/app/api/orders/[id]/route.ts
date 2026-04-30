import { prisma } from "@/lib/prisma";
import { json, requireSession, forbidden } from "@/lib/api";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error, session } = await requireSession();
  if (error) return error;
  const { id } = await params;
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: true,
      address: true,
      driver: { select: { name: true, phone: true } },
      customer: { select: { name: true, phone: true } },
    },
  });
  if (!order) return json({ error: "Not found" }, { status: 404 });
  // Customers can only see their own orders. Admin/delivery can see all.
  if (session.role === "CUSTOMER" && order.customerId !== session.userId) return forbidden();
  return json({ order });
}
