// Advance an order along its state machine. Admin and (limited) delivery users.

import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { json, requireRole, badRequest } from "@/lib/api";
import { nextStatuses } from "@/lib/orders";
import type { OrderStatus, Fulfillment } from "@/lib/types";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, session } = await requireRole(["ADMIN", "DELIVERY"]);
  if (error) return error;
  const { id } = await params;
  const { to, reason } = await req.json().catch(() => ({}));
  if (!to) return badRequest("Missing target status.");

  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) return badRequest("Order not found.");

  // Delivery users can only advance their assigned orders, and only between OUT_FOR_DELIVERY <-> DELIVERED.
  if (session.role === "DELIVERY") {
    if (order.driverId !== session.userId) return badRequest("Not assigned to you.");
    if (!(["OUT_FOR_DELIVERY", "DELIVERED"] as OrderStatus[]).includes(to)) {
      return badRequest("Delivery can only mark out-for-delivery / delivered.");
    }
  }

  const allowed = nextStatuses(order.status as OrderStatus, order.fulfillment as Fulfillment);
  if (!allowed.includes(to as OrderStatus)) {
    return badRequest(`Cannot move from ${order.status} to ${to}.`);
  }

  const now = new Date();
  const update: Record<string, unknown> = { status: to };
  if (to === "ACCEPTED")          update.acceptedAt = now;
  if (to === "READY")             update.readyAt = now;
  if (to === "OUT_FOR_DELIVERY")  update.dispatchedAt = now;
  if (to === "DELIVERED" || to === "PICKED_UP") {
    update.completedAt = now;
    // For COD orders, mark paid on completion.
    if (order.paymentMethod === "COD") update.paymentStatus = "PAID";
  }
  if (to === "CANCELLED") update.cancelReason = (reason as string | undefined) ?? null;

  const updated = await prisma.order.update({ where: { id }, data: update });
  return json({ order: updated });
}
