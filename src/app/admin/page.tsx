"use client";

import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { rupees, shortTime, relativeMinutes } from "@/lib/format";
import { STATUS_LABEL, STATUS_COLOR } from "@/lib/orders";
import { realtimeAvailable, useRealtime } from "@/lib/realtime-client";
import type { OrderStatus } from "@/lib/types";

type Item = { id: string; nameSnapshot: string; quantity: number; priceMinor: number; packed: boolean };
type Order = {
  id: string; shortCode: string; status: OrderStatus;
  slotKind: "ASAP" | "SCHEDULED"; scheduledFor: string | null;
  totalMinor: number; subtotalMinor: number; deliveryFeeMinor: number; notes: string | null;
  createdAt: string;
  items: Item[];
  customer: { name: string | null; phone: string };
  address: { line1: string; line2: string | null; landmark: string | null; city: string | null; pincode: string | null } | null;
};
type Resp = { orders: Order[] };

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function AdminDashboard() {
  const { data, mutate } = useSWR<Resp>("/api/admin/orders", fetcher, {
    refreshInterval: realtimeAvailable() ? 30000 : 4000,
  });
  useRealtime("kitchen", ["order-created", "order-updated"], () => mutate());
  const orders = data?.orders ?? [];

  const seenRef = useRef<Set<string>>(new Set());
  const [muted, setMuted] = useState(false);
  useEffect(() => {
    const newOnes = orders.filter((o) => o.status === "PLACED").map((o) => o.id);
    const fresh = newOnes.filter((id) => !seenRef.current.has(id));
    if (fresh.length > 0 && seenRef.current.size > 0 && !muted) void beep();
    seenRef.current = new Set(newOnes);
  }, [orders, muted]);

  const active = orders.filter((o) => !["DELIVERED", "CANCELLED"].includes(o.status));
  const finished = orders.filter((o) => ["DELIVERED", "CANCELLED"].includes(o.status));
  const newCount = active.filter((o) => o.status === "PLACED").length;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold">Orders by customer</h1>
          <p className="text-sm text-stone-500">
            {newCount > 0 ? <span className="text-brand-700 font-medium">{newCount} new</span> : "All caught up"}
            {" · "}auto-refreshes every 4s
          </p>
        </div>
        <button className="btn-secondary text-sm" onClick={() => setMuted((m) => !m)}>
          {muted ? "🔇 Sound off" : "🔔 Sound on"}
        </button>
      </div>

      {active.length === 0 && (
        <div className="card p-8 text-center text-stone-500">
          <div className="text-4xl mb-2">✨</div>
          <p>No active orders. New ones will show up here automatically.</p>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-3">
        {active.map((o) => <OrderCard key={o.id} order={o} onChanged={() => mutate()} />)}
      </div>

      {finished.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-sm font-semibold text-stone-600 hover:text-stone-900">
            Recent (last 24h) · {finished.length}
          </summary>
          <div className="grid lg:grid-cols-3 md:grid-cols-2 gap-2 mt-3">
            {finished.map((o) => (
              <div key={o.id} className="card p-3 opacity-70">
                <div className="flex items-baseline justify-between">
                  <p className="font-bold">{o.shortCode}</p>
                  <span className={`chip ${STATUS_COLOR[o.status]}`}>{STATUS_LABEL[o.status]}</span>
                </div>
                <p className="text-sm">{o.customer.name ?? "Guest"}</p>
                <p className="text-xs text-stone-500">{shortTime(o.createdAt)} · {rupees(o.totalMinor)}</p>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function OrderCard({ order, onChanged }: { order: Order; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);

  const togglePack = async (item: Item) => {
    setBusy(true);
    await fetch(`/api/admin/orders/${order.id}/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ packed: !item.packed }),
    });
    onChanged();
    setBusy(false);
  };

  const markDelivered = async () => {
    setBusy(true);
    await fetch(`/api/admin/orders/${order.id}/status`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to: "DELIVERED" }),
    });
    onChanged();
    setBusy(false);
  };

  const cancel = async () => {
    if (!confirm("Cancel this order?")) return;
    setBusy(true);
    await fetch(`/api/admin/orders/${order.id}/status`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to: "CANCELLED", reason: "Cancelled by restaurant" }),
    });
    onChanged();
    setBusy(false);
  };

  const isNew = order.status === "PLACED";
  const packedCount = order.items.filter((i) => i.packed).length;
  const allPacked = packedCount === order.items.length;

  return (
    <div className={`card p-3 ${isNew ? "ring-2 ring-brand-400 animate-pulse-ring" : ""}`}>
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <p className="font-bold">{order.shortCode}</p>
          <p className="text-xs text-stone-500">{shortTime(order.createdAt)} · {relativeMinutes(order.createdAt)}</p>
        </div>
        <span className={`chip ${STATUS_COLOR[order.status]}`}>{STATUS_LABEL[order.status]}</span>
      </div>

      <div className="mt-2 text-sm">
        <p className="font-medium">
          {order.customer.name ?? "Customer"}
          {" · "}
          <a className="text-brand-700" href={`tel:${order.customer.phone}`}>{order.customer.phone}</a>
        </p>
        <p className="text-xs text-stone-600">
          {order.slotKind === "ASAP" ? "ASAP" : `Slot ${shortTime(order.scheduledFor!)}`}
        </p>
        {order.address && (
          <p className="text-xs text-stone-600 mt-0.5 truncate">📍 {order.address.line1}{order.address.line2 ? `, ${order.address.line2}` : ""}</p>
        )}
      </div>

      <div className="mt-3 border-t border-stone-100 pt-2">
        <div className="flex items-center justify-between mb-1">
          <p className="text-xs font-semibold text-stone-600 uppercase tracking-wider">Pack list</p>
          <p className="text-xs text-stone-500">{packedCount}/{order.items.length} packed</p>
        </div>
        <ul className="space-y-1">
          {order.items.map((i) => (
            <li key={i.id}>
              <label className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer select-none ${i.packed ? "bg-emerald-50" : "bg-stone-50 hover:bg-stone-100"}`}>
                <input
                  type="checkbox"
                  className="w-5 h-5 accent-emerald-600"
                  checked={i.packed}
                  disabled={busy || ["DELIVERED", "CANCELLED"].includes(order.status)}
                  onChange={() => togglePack(i)}
                />
                <span className={`flex-1 text-sm ${i.packed ? "line-through text-stone-500" : ""}`}>
                  <span className="font-semibold">{i.quantity}×</span> {i.nameSnapshot}
                </span>
                <span className="text-xs text-stone-500">{rupees(i.priceMinor * i.quantity)}</span>
              </label>
            </li>
          ))}
        </ul>
      </div>

      {order.notes && <p className="mt-2 text-xs italic text-amber-800 bg-amber-50 p-2 rounded-lg">"{order.notes}"</p>}

      <div className="mt-2 text-xs flex items-center justify-between">
        <span className="text-stone-600">💵 Cash · <span className={order.status === "DELIVERED" ? "text-emerald-700 font-medium" : "text-amber-700"}>{order.status === "DELIVERED" ? "Paid" : "On delivery"}</span></span>
        <span className="font-semibold">{rupees(order.totalMinor)}</span>
      </div>

      {allPacked && order.status === "OUT_FOR_DELIVERY" && (
        <button disabled={busy} onClick={markDelivered} className="btn-primary w-full mt-3 bg-emerald-600 hover:bg-emerald-700">
          ✓ Mark delivered
        </button>
      )}

      <div className="mt-3">
        <button disabled={busy} className="btn-ghost text-xs text-red-700" onClick={cancel}>
          Cancel order
        </button>
      </div>
    </div>
  );
}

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
