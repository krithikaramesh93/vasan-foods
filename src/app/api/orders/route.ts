// POST /api/orders — create an order (transactional with stock decrement).
// GET  /api/orders — list current user's orders.

import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { json, requireSession, badRequest } from "@/lib/api";
import { generateShortCode } from "@/lib/format";
import { createPayment } from "@/lib/payments";
import type { Fulfillment, PaymentMethod, SlotKind } from "@/lib/types";

type Line = { menuItemId: string; quantity: number };

export async function GET() {
  const { error, session } = await requireSession();
  if (error) return error;
  const orders = await prisma.order.findMany({
    where: { customerId: session.userId },
    orderBy: { createdAt: "desc" },
    include: { items: true },
    take: 25,
  });
  return json({ orders });
}

export async function POST(req: NextRequest) {
  const { error, session } = await requireSession();
  if (error) return error;
  const body = await req.json().catch(() => ({}));

  const fulfillment = body.fulfillment as Fulfillment;
  const slotKind = body.slotKind as SlotKind;
  const scheduledFor = body.scheduledFor ? new Date(body.scheduledFor) : null;
  const paymentMethod = body.paymentMethod as PaymentMethod;
  const addressId = body.addressId as string | undefined;
  const notes = (body.notes as string | undefined)?.trim() || null;
  const lines = (body.lines as Line[]) ?? [];

  if (!["DELIVERY", "PICKUP"].includes(fulfillment)) return badRequest("Choose delivery or pickup.");
  if (!["ASAP", "SCHEDULED"].includes(slotKind)) return badRequest("Choose a time.");
  if (slotKind === "SCHEDULED" && !scheduledFor) return badRequest("Pick a slot.");
  if (!["COD", "RAZORPAY"].includes(paymentMethod)) return badRequest("Choose a payment method.");
  if (fulfillment === "DELIVERY" && !addressId) return badRequest("Choose a delivery address.");
  if (lines.length === 0) return badRequest("Cart is empty.");

  const setting = await prisma.setting.findUnique({ where: { key: "singleton" } });
  if (!setting?.acceptingOrders) return badRequest("We're not accepting orders right now.");

  // Verify items exist, are available, and pick prices from DB (never trust client).
  const items = await prisma.menuItem.findMany({
    where: { id: { in: lines.map((l) => l.menuItemId) } },
  });
  if (items.length !== lines.length) return badRequest("Some items are no longer available.");

  let subtotalMinor = 0;
  const itemMap = new Map(items.map((i) => [i.id, i]));
  for (const line of lines) {
    const item = itemMap.get(line.menuItemId)!;
    if (!item.available) return badRequest(`"${item.name}" is sold out.`);
    if (item.stockLeft !== null && item.stockLeft < line.quantity) {
      return badRequest(`Only ${item.stockLeft} of "${item.name}" left.`);
    }
    if (line.quantity <= 0 || line.quantity > 50) return badRequest("Invalid quantity.");
    subtotalMinor += item.priceMinor * line.quantity;
  }

  if (subtotalMinor < setting.minOrderMinor) {
    return badRequest(`Minimum order is ₹${(setting.minOrderMinor / 100).toFixed(0)}.`);
  }

  const deliveryFeeMinor = fulfillment === "DELIVERY" ? setting.deliveryFeeMinor : 0;
  const totalMinor = subtotalMinor + deliveryFeeMinor;

  // Verify the address belongs to the user.
  if (fulfillment === "DELIVERY" && addressId) {
    const a = await prisma.address.findFirst({ where: { id: addressId, userId: session.userId } });
    if (!a) return badRequest("Invalid address.");
  }

  // Transaction: create order + items + decrement stock.
  const order = await prisma.$transaction(async (tx) => {
    const o = await tx.order.create({
      data: {
        shortCode: generateShortCode(),
        customerId: session.userId,
        fulfillment,
        slotKind,
        scheduledFor,
        addressId: fulfillment === "DELIVERY" ? addressId : null,
        subtotalMinor,
        deliveryFeeMinor,
        totalMinor,
        paymentMethod,
        notes,
        items: {
          create: lines.map((l) => {
            const item = itemMap.get(l.menuItemId)!;
            return {
              menuItemId: item.id,
              nameSnapshot: item.name,
              priceMinor: item.priceMinor,
              quantity: l.quantity,
            };
          }),
        },
      },
      include: { items: true },
    });

    // Decrement stock where tracked.
    for (const l of lines) {
      const item = itemMap.get(l.menuItemId)!;
      if (item.stockLeft !== null) {
        await tx.menuItem.update({
          where: { id: item.id },
          data: { stockLeft: { decrement: l.quantity } },
        });
      }
    }
    return o;
  });

  // For Razorpay, create the gateway order so the client can launch checkout.
  let payment: { rzpOrderId: string; amountMinor: number; fake: boolean } | null = null;
  if (paymentMethod === "RAZORPAY") {
    const created = await createPayment(totalMinor, order.shortCode);
    await prisma.order.update({ where: { id: order.id }, data: { rzpOrderId: created.rzpOrderId } });
    payment = { rzpOrderId: created.rzpOrderId, amountMinor: created.amountMinor, fake: created.fake };
  }

  return json({ order, payment });
}
