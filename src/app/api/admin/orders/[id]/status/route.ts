// Admin manual status transitions: cancel and mark-delivered.
// Routine PLACED → PREPARING → OUT_FOR_DELIVERY happens automatically via item ticks.

import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { json, requireRole, badRequest } from "@/lib/api";
import { notifyKitchen, notifyOrder } from "@/lib/realtime";
import type { OrderStatus } from "@/lib/types";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireRole(["ADMIN"]);
  if (error) return error;
  const { id } = await params;
  const { to, reason } = await req.json().catch(() => ({}));
  if (!to) return badRequest("Missing target status.");

  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) return badRequest("Order not found.");

  const target = to as OrderStatus;
  if (!["CANCELLED", "DELIVERED"].includes(target)) return badRequest("Invalid target status.");
  if (target === "CANCELLED" && (order.status === "DELIVERED" || order.status === "CANCELLED")) {
    return badRequest(`Cannot cancel a ${order.status.toLowerCase()} order.`);
  }
  if (target === "DELIVERED" && order.status !== "OUT_FOR_DELIVERY") {
    return badRequest("Order must be out for delivery before it can be marked delivered.");
  }

  const now = new Date();
  const update: Record<string, unknown> = { status: target };
  if (target === "DELIVERED") {
    update.completedAt = now;
    if (order.paymentMethod === "COD") update.paymentStatus = "PAID";
  }
  if (target === "CANCELLED") update.cancelReason = (reason as string | undefined) ?? null;

  const updated = await prisma.order.update({ where: { id }, data: update });

  await Promise.all([
    notifyKitchen("order-updated", { orderId: id }),
    notifyOrder(id, "status-changed", { orderId: id, status: updated.status }),
  ]);

  return json({ order: updated });
}
