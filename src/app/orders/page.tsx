"use client";

import useSWR from "swr";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { rupees, shortTime } from "@/lib/format";
import { STATUS_LABEL, STATUS_COLOR } from "@/lib/orders";

type OrderRow = {
  id: string; shortCode: string; status: keyof typeof STATUS_LABEL; totalMinor: number;
  createdAt: string; fulfillment: "DELIVERY" | "PICKUP"; items: { id: string; nameSnapshot: string; quantity: number }[];
};

const fetcher = (url: string) => fetch(url).then(async (r) => {
  if (r.status === 401) return { unauth: true };
  return r.json();
});

export default function MyOrdersPage() {
  const { data, isLoading } = useSWR<{ orders: OrderRow[]; unauth?: boolean }>("/api/orders", fetcher);

  return (
    <main className="min-h-dvh pb-12">
      <SiteHeader />
      <div className="mx-auto max-w-3xl px-4 pt-4">
        <h1 className="text-2xl font-bold mb-3">My orders</h1>
        {data?.unauth && (
          <div className="card p-6 text-center">
            <p className="text-stone-600">Sign in to see your past orders.</p>
            <Link className="btn-primary mt-4" href="/login?next=/orders">Sign in</Link>
          </div>
        )}
        {isLoading && <p className="text-stone-500 text-sm">Loading…</p>}
        {data?.orders?.length === 0 && (
          <div className="card p-6 text-center text-stone-600">No orders yet. <Link className="text-brand-700 underline" href="/">Browse menu</Link></div>
        )}
        <div className="space-y-2">
          {data?.orders?.map((o) => (
            <Link key={o.id} href={`/orders/${o.id}`} className="card p-3 flex items-center gap-3">
              <div className="text-2xl">{o.fulfillment === "DELIVERY" ? "🛵" : "🏪"}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-semibold">{o.shortCode}</p>
                  <span className={`chip ${STATUS_COLOR[o.status]}`}>{STATUS_LABEL[o.status]}</span>
                </div>
                <p className="text-sm text-stone-600 truncate">{o.items.map((i) => `${i.quantity}× ${i.nameSnapshot}`).join(", ")}</p>
                <p className="text-xs text-stone-500">{shortTime(o.createdAt)} · {rupees(o.totalMinor)}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
