import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { json, requireSession, badRequest } from "@/lib/api";
import { verifyPayment, paymentsAreFake } from "@/lib/payments";

export async function POST(req: NextRequest) {
  const { error, session } = await requireSession();
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  const { orderId, rzpOrderId, rzpPaymentId, rzpSignature } = body;
  if (!orderId) return badRequest("Missing orderId.");

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) return badRequest("Order not found.");
  if (order.customerId !== session.userId) return badRequest("Not your order.");
  if (order.paymentMethod !== "RAZORPAY") return badRequest("Not a Razorpay order.");

  const ok = paymentsAreFake()
    ? true
    : verifyPayment({ rzpOrderId, rzpPaymentId, rzpSignature });

  if (!ok) {
    await prisma.order.update({ where: { id: order.id }, data: { paymentStatus: "FAILED" } });
    return badRequest("Payment verification failed.");
  }

  const updated = await prisma.order.update({
    where: { id: order.id },
    data: { paymentStatus: "PAID", rzpPaymentId: rzpPaymentId ?? `fake_pay_${Date.now()}` },
  });
  return json({ ok: true, order: updated });
}
