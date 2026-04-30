// Payments gateway interface.
// In dev (no RAZORPAY_KEY_ID), the fake provider auto-marks payments as PAID
// so you can run the full order flow without keys.

import { createHmac } from "node:crypto";

export type CreatedPayment = {
  rzpOrderId: string;
  amountMinor: number;
  currency: "INR";
  // When using the fake provider, the client just calls /verify directly.
  fake: boolean;
};

export type VerifyInput = {
  rzpOrderId: string;
  rzpPaymentId: string;
  rzpSignature: string;
};

function isFake(): boolean {
  return !process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET;
}

export async function createPayment(amountMinor: number, receipt: string): Promise<CreatedPayment> {
  if (isFake()) {
    return {
      rzpOrderId: `fake_order_${receipt}_${Date.now()}`,
      amountMinor,
      currency: "INR",
      fake: true,
    };
  }
  // Lazy import so dev installs don't need the SDK to load.
  const Razorpay = (await import("razorpay")).default;
  const rzp = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID!,
    key_secret: process.env.RAZORPAY_KEY_SECRET!,
  });
  const order = await rzp.orders.create({
    amount: amountMinor,
    currency: "INR",
    receipt,
  });
  return {
    rzpOrderId: order.id,
    amountMinor,
    currency: "INR",
    fake: false,
  };
}

export function verifyPayment(input: VerifyInput): boolean {
  if (isFake()) return true; // Dev: trust the client.
  const expected = createHmac("sha256", process.env.RAZORPAY_KEY_SECRET!)
    .update(`${input.rzpOrderId}|${input.rzpPaymentId}`)
    .digest("hex");
  return expected === input.rzpSignature;
}

export const paymentsAreFake = isFake;
