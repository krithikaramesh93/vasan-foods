// PATCH /api/admin/orders/:id/items/:itemId  — toggle the packed flag on a single
// order line. The order's status is recomputed atomically so the kitchen UI stays
// in sync without a second round-trip:
//
//   no items packed       → PLACED
//   some items packed     → PREPARING
//   all items packed      → OUT_FOR_DELIVERY  ("Delivery in Progress")

import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { json, requireRole, badRequest } from "@/lib/api";
import { deriveStatusFromPacks } from "@/lib/orders";
import { notifyKitchen, notifyOrder } from "@/lib/realtime";
import type { OrderStatus } from "@/lib/types";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; itemId: string }> },
) {
  const { error } = await requireRole(["ADMIN"]);
  if (error) return error;

  const { id, itemId } = await params;
  const body = await req.json().catch(() => ({}));
  if (typeof body.packed !== "boolean") return badRequest("Missing 'packed' boolean.");

  const updated = await prisma.$transaction(async (tx) => {
    const item = await tx.orderItem.findUnique({
      where: { id: itemId },
      include: { order: { include: { items: true } } },
    });
    if (!item || item.orderId !== id) throw new Error("Item not found");
    if (["DELIVERED", "CANCELLED"].includes(item.order.status)) {
      throw new Error("Order is already closed");
    }

    await tx.orderItem.update({ where: { id: itemId }, data: { packed: body.packed } });

    const items = item.order.items.map((i) =>
      i.id === itemId ? { ...i, packed: body.packed } : i,
    );
    const total = items.length;
    const packed = items.filter((i) => i.packed).length;
    const next = deriveStatusFromPacks({
      total,
      packed,
      current: item.order.status as OrderStatus,
    });

    const orderUpdate: Record<string, unknown> = { status: next };
    if (next === "PREPARING" && !item.order.acceptedAt) orderUpdate.acceptedAt = new Date();
    if (next === "OUT_FOR_DELIVERY" && !item.order.dispatchedAt) orderUpdate.dispatchedAt = new Date();

    const order = await tx.order.update({
      where: { id },
      data: orderUpdate,
      include: { items: true },
    });
    return order;
  }).catch((e: Error) => ({ error: e.message }));

  if ("error" in updated) return badRequest(updated.error);

  await Promise.all([
    notifyKitchen("order-updated", { orderId: id }),
    notifyOrder(id, "status-changed", { orderId: id, status: updated.status }),
  ]);

  return json({ order: updated });
}
