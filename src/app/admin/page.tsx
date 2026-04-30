"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { rupees, shortTime, relativeMinutes } from "@/lib/format";
import { STATUS_LABEL, STATUS_COLOR, nextStatuses } from "@/lib/orders";
import type { OrderStatus, Fulfillment } from "@/lib/types";

type Order = {
  id: string; shortCode: string; status: OrderStatus; fulfillment: Fulfillment;
  slotKind: "ASAP" | "SCHEDULED"; scheduledFor: string | null;
  paymentMethod: "COD" | "RAZORPAY"; paymentStatus: "PENDING" | "PAID" | "FAILED" | "REFUNDED";
  totalMinor: number; subtotalMinor: number; deliveryFeeMinor: number; notes: string | null;
  createdAt: string;
  items: { id: string; nameSnapshot: string; quantity: number; priceMinor: number }[];
  customer: { name: string | null; phone: string };
  address: { line1: string; line2: string | null; landmark: string | null; city: string | null; pincode: string | null } | null;
  driver: { id: string; name: string | null; phone: string } | null;
};
type Driver = { id: string; name: string | null; phone: string; role: "ADMIN" | "DELIVERY" };
type Resp = { orders: Order[]; drivers: Driver[] };

const fetcher = (url: string) => fetch(url).then((r) => r.json());

const COLUMNS: { key: OrderStatus[]; title: string }[] = [
  { key: ["PLACED"], title: "New" },
  { key: ["ACCEPTED", "PREPARING"], title: "Cooking" },
  { key: ["READY", "OUT_FOR_DELIVERY"], title: "Ready / Out" },
  { key: ["DELIVERED", "PICKED_UP"], title: "Done (24h)" },
];

export default function AdminDashboard() {
  const { data } = useSWR<Resp>("/api/admin/orders", fetcher, { refreshInterval: 4000 });
  const orders = data?.orders ?? [];
  const drivers = data?.drivers ?? [];

  // Sound on new order: track previously seen new-order ids and beep when a new one appears.
  const seenRef = useRef<Set<string>>(new Set());
  const [muted, setMuted] = useState(false);
  useEffect(() => {
    const newOnes = orders.filter((o) => o.status === "PLACED").map((o) => o.id);
    const fresh = newOnes.filter((id) => !seenRef.current.has(id));
    if (fresh.length > 0 && seenRef.current.size > 0 && !muted) {
      void beep();
    }
    seenRef.current = new Set(newOnes);
  }, [orders, muted]);

  const grouped = useMemo(() => {
    return COLUMNS.map((col) => ({
      ...col,
      orders: orders.filter((o) => col.key.includes(o.status)),
    }));
  }, [orders]);

  const newCount = orders.filter((o) => o.status === "PLACED").length;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold">Orders</h1>
          <p className="text-sm text-stone-500">
            {newCount > 0 ? <span className="text-brand-700 font-medium">{newCount} new</span> : "All caught up"} · auto-refreshes every 4s
          </p>
        </div>
        <button className="btn-secondary text-sm" onClick={() => setMuted((m) => !m)}>
          {muted ? "🔇 Sound off" : "🔔 Sound on"}
        </button>
      </div>

      <div className="grid lg:grid-cols-4 md:grid-cols-2 gap-4">
        {grouped.map((col) => (
          <div key={col.title} className="bg-stone-100 rounded-2xl p-3 min-h-40">
            <h2 className="font-semibold text-stone-700 px-1 mb-2 flex items-center justify-between">
              <span>{col.title}</span>
              <span className="text-xs text-stone-500">{col.orders.length}</span>
            </h2>
            <div className="space-y-2">
              {col.orders.length === 0 && <p className="text-xs text-stone-400 px-1 py-4 text-center">—</p>}
              {col.orders.map((o) => (
                <OrderCard key={o.id} order={o} drivers={drivers} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function OrderCard({ order, drivers }: { order: Order; drivers: Driver[] }) {
  const [busy, setBusy] = useState(false);
  const advance = async (to: OrderStatus) => {
    setBusy(true);
    await fetch(`/api/admin/orders/${order.id}/status`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to }),
    });
    setBusy(false);
  };
  const cancel = async () => {
    if (!confirm("Cancel this order?")) return;
    setBusy(true);
    await fetch(`/api/admin/orders/${order.id}/status`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to: "CANCELLED", reason: "Cancelled by kitchen" }),
    });
    setBusy(false);
  };
  const assign = async (driverId: string) => {
    setBusy(true);
    await fetch(`/api/admin/orders/${order.id}/assign`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ driverId }),
    });
    setBusy(false);
  };

  const allowed = nextStatuses(order.status, order.fulfillment);
  const isNew = order.status === "PLACED";

  return (
    <div className={`bg-white rounded-xl p-3 shadow-sm ${isNew ? "ring-2 ring-brand-400 animate-pulse-ring" : ""}`}>
      <div className="flex items-baseline justify-between">
        <div>
          <p className="font-bold">{order.shortCode}</p>
          <p className="text-xs text-stone-500">{shortTime(order.createdAt)} · {relativeMinutes(order.createdAt)}</p>
        </div>
        <span className={`chip ${STATUS_COLOR[order.status]}`}>{STATUS_LABEL[order.status]}</span>
      </div>

      <div className="mt-2 text-sm">
        <p className="font-medium">{order.customer.name ?? "Guest"} · <a className="text-brand-700" href={`tel:${order.customer.phone}`}>{order.customer.phone}</a></p>
        <p className="text-xs text-stone-600">
          {order.fulfillment === "DELIVERY" ? "🛵 Delivery" : "🏪 Pickup"} ·{" "}
          {order.slotKind === "ASAP" ? "ASAP" : `Slot ${shortTime(order.scheduledFor!)}`}
        </p>
        {order.address && (
          <p className="text-xs text-stone-600 mt-0.5 truncate">📍 {order.address.line1}{order.address.line2 ? `, ${order.address.line2}` : ""}</p>
        )}
      </div>

      <ul className="mt-2 text-sm border-t border-stone-100 pt-2 space-y-0.5">
        {order.items.map((i) => (
          <li key={i.id} className="flex justify-between">
            <span><span className="font-semibold">{i.quantity}×</span> {i.nameSnapshot}</span>
            <span className="text-stone-500">{rupees(i.priceMinor * i.quantity)}</span>
          </li>
        ))}
      </ul>
      {order.notes && <p className="mt-2 text-xs italic text-amber-800 bg-amber-50 p-2 rounded-lg">"{order.notes}"</p>}

      <div className="mt-2 text-xs flex items-center justify-between">
        <span className="text-stone-600">{order.paymentMethod === "COD" ? "💵 Cash" : "📲 Online"} · <span className={order.paymentStatus === "PAID" ? "text-emerald-700 font-medium" : "text-amber-700"}>{order.paymentStatus}</span></span>
        <span className="font-semibold">{rupees(order.totalMinor)}</span>
      </div>

      {/* Driver assignment for delivery orders past PLACED */}
      {order.fulfillment === "DELIVERY" && !["DELIVERED", "CANCELLED"].includes(order.status) && (
        <div className="mt-2">
          <label className="text-xs text-stone-500">Assign driver</label>
          <select
            className="input py-1.5 text-sm"
            value={order.driver?.id ?? ""}
            onChange={(e) => assign(e.target.value)}
            disabled={busy}
          >
            <option value="">— Unassigned —</option>
            {drivers.map((d) => <option key={d.id} value={d.id}>{d.name ?? d.phone} {d.role === "ADMIN" ? "(self)" : ""}</option>)}
          </select>
        </div>
      )}

      <div className="mt-3 flex gap-2 flex-wrap">
        {allowed.filter((a) => a !== "CANCELLED").map((next) => (
          <button key={next} disabled={busy} className="btn-primary text-sm flex-1" onClick={() => advance(next)}>
            → {STATUS_LABEL[next]}
          </button>
        ))}
        {allowed.includes("CANCELLED") && (
          <button disabled={busy} className="btn-ghost text-xs text-red-700" onClick={cancel}>Cancel</button>
        )}
      </div>
    </div>
  );
}

// Tiny WebAudio beep so we don't ship an MP3.
let audioCtx: AudioContext | null = null;
async function beep() {
  try {
    audioCtx ||= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.connect(g); g.connect(audioCtx.destination);
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.2, audioCtx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.4);
    o.start(); o.stop(audioCtx.currentTime + 0.4);
  } catch { /* ignore */ }
}
