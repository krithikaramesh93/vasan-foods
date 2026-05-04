"use client";

import useSWR from "swr";
import { use } from "react";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { rupees, shortTime } from "@/lib/format";
import { STATUS_LABEL, isTerminal } from "@/lib/orders";
import { realtimeAvailable, useRealtime } from "@/lib/realtime-client";
import type { OrderStatus } from "@/lib/types";

type Order = {
  id: string; shortCode: string; status: OrderStatus;
  slotKind: "ASAP" | "SCHEDULED"; scheduledFor: string | null;
  paymentStatus: "PENDING" | "PAID" | "FAILED" | "REFUNDED";
  subtotalMinor: number; deliveryFeeMinor: number; totalMinor: number;
  notes: string | null; createdAt: string;
  acceptedAt: string | null; dispatchedAt: string | null; completedAt: string | null;
  items: { id: string; nameSnapshot: string; priceMinor: number; quantity: number }[];
  address: { line1: string; line2: string | null; landmark: string | null; city: string | null; pincode: string | null } | null;
};

const fetcher = (url: string) => fetch(url).then((r) => r.json());

const STEPS: OrderStatus[] = ["PLACED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"];

export default function OrderTrackingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, error, mutate } = useSWR<{ order: Order }>(`/api/orders/${id}`, fetcher, {
    refreshInterval: (latest) => {
      if (latest?.order && isTerminal(latest.order.status)) return 0;
      return realtimeAvailable() ? 60000 : 8000;
    },
  });
  useRealtime(`order-${id}`, ["status-changed"], () => mutate());

  if (error) return <Shell><p className="text-red-700">Failed to load order.</p></Shell>;
  if (!data) return <Shell><p className="text-stone-500">Loading…</p></Shell>;

  const o = data.order;
  const currentIndex = o.status === "CANCELLED" ? -1 : STEPS.indexOf(o.status);

  return (
    <Shell>
      <div className="space-y-4">
        <div className="card p-4">
          <div className="flex items-baseline justify-between">
            <div>
              <p className="text-xs text-stone-500">Order</p>
              <h1 className="text-2xl font-bold">{o.shortCode}</h1>
            </div>
            <p className="text-sm text-stone-500">{shortTime(o.createdAt)}</p>
          </div>
          <p className="text-stone-700 mt-1">
            🛵 Delivery
            {" · "}
            {o.slotKind === "ASAP" ? "ASAP" : `Scheduled for ${shortTime(o.scheduledFor!)}`}
          </p>
        </div>

        {o.status === "CANCELLED" ? (
          <div className="card p-4 bg-red-50 border-red-100 text-red-800">
            This order was cancelled.
          </div>
        ) : (
          <div className="card p-4">
            <h2 className="font-semibold mb-3">Status</h2>
            <ol className="space-y-3">
              {STEPS.map((s, i) => {
                const done = i <= currentIndex;
                const active = i === currentIndex && !isTerminal(o.status);
                return (
                  <li key={s} className="flex items-center gap-3">
                    <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${done ? "bg-brand-600 text-white" : "bg-stone-100 text-stone-400"} ${active ? "animate-pulse-ring" : ""}`}>
                      {done ? "✓" : i + 1}
                    </span>
                    <span className={done ? "font-medium" : "text-stone-500"}>{STATUS_LABEL[s]}</span>
                    {timestampFor(o, s) && (
                      <span className="ml-auto text-xs text-stone-500">{shortTime(timestampFor(o, s)!)}</span>
                    )}
                  </li>
                );
              })}
            </ol>
            {o.status === "OUT_FOR_DELIVERY" && (
              <div className="mt-4 p-3 rounded-xl bg-violet-50 border border-violet-100">
                <p className="text-sm text-violet-900 font-medium">Your order is on its way 🛵</p>
              </div>
            )}
          </div>
        )}

        <div className="card p-4">
          <h2 className="font-semibold mb-2">Items</h2>
          <ul className="text-sm divide-y divide-stone-100">
            {o.items.map((i) => (
              <li key={i.id} className="flex justify-between py-1.5">
                <span>{i.quantity} × {i.nameSnapshot}</span>
                <span>{rupees(i.priceMinor * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="border-t border-stone-200 mt-2 pt-2 text-sm space-y-1">
            <Row label="Subtotal" value={rupees(o.subtotalMinor)} />
            <Row label="Delivery fee" value={rupees(o.deliveryFeeMinor)} />
            <Row label="Total" value={rupees(o.totalMinor)} bold />
          </div>
          {o.notes && <p className="text-xs text-stone-600 mt-2 italic">"{o.notes}"</p>}
        </div>

        {o.address && (
          <div className="card p-4">
            <h2 className="font-semibold mb-1">Delivering to</h2>
            <p className="text-sm text-stone-700">
              {o.address.line1}{o.address.line2 ? `, ${o.address.line2}` : ""}
            </p>
            <p className="text-xs text-stone-500">{[o.address.landmark, o.address.city, o.address.pincode].filter(Boolean).join(" · ")}</p>
          </div>
        )}

        <div className="card p-4">
          <h2 className="font-semibold mb-1">Payment</h2>
          <p className="text-sm">
            💵 Cash on delivery
            {" · "}
            <span className={o.paymentStatus === "PAID" ? "text-emerald-700 font-medium" : "text-amber-700"}>
              {o.paymentStatus === "PAID" ? "Paid" : "Pay on delivery"}
            </span>
          </p>
        </div>

        <Link href="/" className="btn-secondary w-full">← Back to menu</Link>
      </div>
    </Shell>
  );
}

function timestampFor(o: Order, s: OrderStatus): string | null {
  switch (s) {
    case "PLACED": return o.createdAt;
    case "PREPARING": return o.acceptedAt;
    case "OUT_FOR_DELIVERY": return o.dispatchedAt;
    case "DELIVERED": return o.completedAt;
    default: return null;
  }
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (<div className={`flex justify-between ${bold ? "font-semibold text-base" : ""}`}><span>{label}</span><span>{value}</span></div>);
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-dvh pb-8">
      <SiteHeader />
      <div className="mx-auto max-w-3xl px-4 pt-4">{children}</div>
    </main>
  );
}
