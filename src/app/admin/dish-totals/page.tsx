"use client";

import useSWR from "swr";
import { realtimeAvailable, useRealtime } from "@/lib/realtime-client";

type Dish = { name: string; toPack: number; packed: number; total: number };
type Resp = { dishes: Dish[] };

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function DishTotalsPage() {
  const { data, mutate } = useSWR<Resp>("/api/admin/kitchen/dish-totals", fetcher, {
    refreshInterval: realtimeAvailable() ? 30000 : 4000,
  });
  useRealtime("kitchen", ["order-created", "order-updated"], () => mutate());
  const dishes = data?.dishes ?? [];
  const remaining = dishes.reduce((sum, d) => sum + d.toPack, 0);

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-2xl font-bold">Dish totals</h1>
        <p className="text-sm text-stone-500">
          {remaining > 0
            ? <>Across all open orders: <span className="text-brand-700 font-semibold">{remaining}</span> portions still to pack.</>
            : "Nothing to pack right now."}
        </p>
      </div>

      {dishes.length === 0 ? (
        <div className="card p-8 text-center text-stone-500">
          <div className="text-4xl mb-2">🍽️</div>
          <p>No active orders.</p>
        </div>
      ) : (
        <ul className="grid md:grid-cols-2 gap-3">
          {dishes.map((d) => {
            const done = d.toPack === 0;
            const pct = d.total > 0 ? Math.round((d.packed / d.total) * 100) : 0;
            return (
              <li key={d.name} className={`card p-4 ${done ? "opacity-60" : ""}`}>
                <div className="flex items-baseline justify-between">
                  <p className="font-semibold">{d.name}</p>
                  {done && <span className="chip bg-emerald-100 text-emerald-800">All packed</span>}
                </div>
                <div className="mt-2 flex items-baseline gap-3">
                  <p className="text-3xl font-bold tabular-nums">
                    {d.toPack}
                    <span className="text-base font-normal text-stone-500"> / {d.total}</span>
                  </p>
                  <p className="text-xs text-stone-500">{d.packed} packed</p>
                </div>
                <div className="mt-2 h-2 bg-stone-100 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
