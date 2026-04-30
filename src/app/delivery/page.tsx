"use client";

import useSWR from "swr";
import Link from "next/link";
import { useState } from "react";
import { rupees } from "@/lib/format";
import { STATUS_LABEL, STATUS_COLOR } from "@/lib/orders";
import type { OrderStatus } from "@/lib/types";

type Order = {
  id: string; shortCode: string; status: OrderStatus; totalMinor: number;
  paymentMethod: "COD" | "RAZORPAY"; paymentStatus: "PENDING" | "PAID" | "FAILED" | "REFUNDED";
  notes: string | null;
  customer: { name: string | null; phone: string };
  address: { line1: string; line2: string | null; landmark: string | null; city: string | null; pincode: string | null } | null;
  items: { id: string; nameSnapshot: string; quantity: number }[];
};

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function DeliveryPage() {
  const { data, mutate } = useSWR<{ orders: Order[] }>("/api/delivery/orders", fetcher, { refreshInterval: 6000 });
  const orders = data?.orders ?? [];

  return (
    <div className="min-h-dvh bg-stone-50">
      <header className="bg-violet-700 text-white">
        <div className="px-4 h-14 flex items-center justify-between max-w-2xl mx-auto">
          <h1 className="font-semibold">🛵 Deliveries</h1>
          <form action="/api/auth/logout" method="post">
            <button className="text-sm opacity-90">Sign out</button>
          </form>
        </div>
      </header>

      <main className="max-w-2xl mx-auto p-4 space-y-3">
        {orders.length === 0 && (
          <div className="card p-8 text-center text-stone-600">
            <div className="text-4xl mb-2">✨</div>
            <p>No active deliveries assigned.</p>
            <p className="text-xs text-stone-500 mt-1">New ones will show up automatically.</p>
            <Link href="/" className="btn-secondary mt-4 text-sm">Back to home</Link>
          </div>
        )}
        {orders.map((o) => <DeliveryCard key={o.id} order={o} onChanged={() => mutate()} />)}
      </main>
    </div>
  );
}

function DeliveryCard({ order, onChanged }: { order: Order; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const advance = async (to: OrderStatus) => {
    setBusy(true);
    await fetch(`/api/admin/orders/${order.id}/status`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to }),
    });
    onChanged(); setBusy(false);
  };
  const addr = order.address;
  const mapsUrl = addr
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([addr.line1, addr.line2, addr.landmark, addr.city, addr.pincode].filter(Boolean).join(", "))}`
    : null;

  return (
    <div className="card p-4 space-y-3">
      <div className="flex items-baseline justify-between">
        <p className="font-bold text-lg">{order.shortCode}</p>
        <span className={`chip ${STATUS_COLOR[order.status]}`}>{STATUS_LABEL[order.status]}</span>
      </div>

      <div>
        <p className="font-medium">{order.customer.name ?? "Customer"}</p>
        {addr && (
          <>
            <p className="text-sm text-stone-700 mt-1">📍 {addr.line1}{addr.line2 ? `, ${addr.line2}` : ""}</p>
            <p className="text-xs text-stone-500">{[addr.landmark, addr.city, addr.pincode].filter(Boolean).join(" · ")}</p>
          </>
        )}
      </div>

      <div className="text-sm border-t border-stone-100 pt-2">
        {order.items.map((i) => <p key={i.id}>{i.quantity} × {i.nameSnapshot}</p>)}
      </div>

      <div className={`rounded-xl p-3 ${order.paymentStatus === "PAID" ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}>
        <p className="text-sm font-semibold">
          {order.paymentStatus === "PAID"
            ? `✓ Already paid (${order.paymentMethod === "RAZORPAY" ? "online" : "cash"})`
            : `Collect ${rupees(order.totalMinor)} cash`}
        </p>
      </div>

      {order.notes && <p className="text-xs italic bg-amber-50 text-amber-900 p-2 rounded-lg">"{order.notes}"</p>}

      <div className="grid grid-cols-2 gap-2">
        <a href={`tel:${order.customer.phone}`} className="btn-secondary text-sm">📞 Call</a>
        {mapsUrl && <a href={mapsUrl} target="_blank" rel="noreferrer" className="btn-secondary text-sm">🗺️ Open map</a>}
      </div>

      <div className="grid grid-cols-1 gap-2">
        {order.status === "READY" && (
          <button disabled={busy} onClick={() => advance("OUT_FOR_DELIVERY")} className="btn-primary">Picked up — On my way</button>
        )}
        {order.status === "OUT_FOR_DELIVERY" && (
          <button disabled={busy} onClick={() => advance("DELIVERED")} className="btn-primary bg-emerald-600 hover:bg-emerald-700">✓ Delivered</button>
        )}
      </div>
    </div>
  );
}
