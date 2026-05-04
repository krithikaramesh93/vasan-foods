"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, Tooltip, CartesianGrid,
} from "recharts";
import { rupees, shortTime } from "@/lib/format";
import { STATUS_COLOR, STATUS_LABEL } from "@/lib/orders";
import type { OrderStatus } from "@/lib/types";

type Resp = {
  range: { from: string; to: string };
  kpis: {
    revenueMinor: number;
    orders: number;
    avgOrderValueMinor: number;
    cancellationRate: number;
    cancelled: number;
    uniqueCustomers: number;
    repeatCustomers: number;
  };
  daily: { date: string; revenueMinor: number; orders: number }[];
  hourly: { hour: number; orders: number; revenueMinor: number }[];
  weekday: { dow: number; orders: number; revenueMinor: number }[];
  topItems: { name: string; quantity: number; revenueMinor: number }[];
  categories: { category: string; quantity: number; revenueMinor: number }[];
  recentOrders: {
    id: string; shortCode: string; createdAt: string; status: OrderStatus;
    totalMinor: number; itemCount: number;
    customer: { name: string | null; phone: string };
  }[];
};

const fetcher = (url: string) => fetch(url).then((r) => r.json());

type Preset = "today" | "7d" | "30d" | "month" | "year" | "all" | "custom";

function presetRange(preset: Preset): { from: Date; to: Date } {
  const now = new Date();
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  const end = new Date(now); end.setHours(23, 59, 59, 999);
  switch (preset) {
    case "today":  return { from: start, to: end };
    case "7d":     return { from: new Date(start.getTime() - 6 * 86400000), to: end };
    case "30d":    return { from: new Date(start.getTime() - 29 * 86400000), to: end };
    case "month":  return { from: new Date(start.getFullYear(), start.getMonth(), 1), to: end };
    case "year":   return { from: new Date(start.getFullYear(), 0, 1), to: end };
    case "all":    return { from: new Date(2020, 0, 1), to: end };
    default:       return { from: new Date(start.getTime() - 29 * 86400000), to: end };
  }
}

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function AnalyticsPage() {
  const [preset, setPreset] = useState<Preset>("30d");
  const [customFrom, setCustomFrom] = useState(isoDate(new Date(Date.now() - 29 * 86400000)));
  const [customTo, setCustomTo] = useState(isoDate(new Date()));

  const { from, to } = useMemo(() => {
    if (preset === "custom") {
      const f = new Date(customFrom); f.setHours(0, 0, 0, 0);
      const t = new Date(customTo); t.setHours(23, 59, 59, 999);
      return { from: f, to: t };
    }
    return presetRange(preset);
  }, [preset, customFrom, customTo]);

  const url = `/api/admin/analytics?from=${from.toISOString()}&to=${to.toISOString()}`;
  const { data, isLoading } = useSWR<Resp>(url, fetcher, { refreshInterval: 60000 });

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Sales analytics</h1>
          <p className="text-sm text-stone-500">
            {from.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
            {" — "}
            {to.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
          </p>
        </div>
      </div>

      <RangePicker
        preset={preset}
        onPreset={setPreset}
        customFrom={customFrom}
        customTo={customTo}
        onCustom={(f, t) => { setCustomFrom(f); setCustomTo(t); }}
      />

      {isLoading && !data ? (
        <p className="text-sm text-stone-500">Loading…</p>
      ) : data ? (
        <>
          <KpiGrid kpis={data.kpis} />

          <div className="grid lg:grid-cols-3 gap-3">
            <Card title="Revenue over time" subtitle="Daily totals" className="lg:col-span-3">
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={data.daily}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#ea580c" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="#ea580c" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="date" fontSize={11} tickFormatter={(d: string) => d.slice(5)} stroke="#94a3b8" />
                  <YAxis fontSize={11} tickFormatter={(v: number) => `₹${(v / 100).toFixed(0)}`} stroke="#94a3b8" width={60} />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 8 }}
                    formatter={(v) => rupees(Number(v))}
                    labelFormatter={(l) => new Date(String(l)).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
                  />
                  <Area type="monotone" dataKey="revenueMinor" name="Revenue" stroke="#ea580c" strokeWidth={2} fill="url(#revGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </Card>

            <Card title="Orders by hour" subtitle="When customers order" className="lg:col-span-2">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={data.hourly}>
                  <CartesianGrid stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="hour" fontSize={11} tickFormatter={(h: number) => `${h}h`} stroke="#94a3b8" />
                  <YAxis fontSize={11} stroke="#94a3b8" width={30} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 8 }}
                    labelFormatter={(h) => { const hour = Number(h); return `${hour}:00 – ${hour + 1}:00`; }}
                  />
                  <Bar dataKey="orders" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Card>

            <Card title="By day of week" subtitle="Busiest days">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={data.weekday}>
                  <CartesianGrid stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="dow" fontSize={11} tickFormatter={(d: number) => WEEKDAYS[d]} stroke="#94a3b8" />
                  <YAxis fontSize={11} stroke="#94a3b8" width={30} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 8 }}
                    labelFormatter={(d) => WEEKDAYS[Number(d)]}
                  />
                  <Bar dataKey="orders" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </div>

          <div className="grid lg:grid-cols-2 gap-3">
            <Card title="Top dishes" subtitle="Sorted by revenue">
              <DishTable items={data.topItems} />
            </Card>
            <Card title="By category" subtitle="Where revenue comes from">
              <CategoryList categories={data.categories} totalRevenue={data.kpis.revenueMinor} />
            </Card>
          </div>

          <Card title="Recent orders" subtitle="Last 25 in this range">
            <RecentOrdersTable rows={data.recentOrders} />
          </Card>
        </>
      ) : null}
    </div>
  );
}

// ─────────────── Sub-components ───────────────

function RangePicker({
  preset, onPreset, customFrom, customTo, onCustom,
}: {
  preset: Preset; onPreset: (p: Preset) => void;
  customFrom: string; customTo: string; onCustom: (f: string, t: string) => void;
}) {
  const PRESETS: { k: Preset; label: string }[] = [
    { k: "today", label: "Today" },
    { k: "7d", label: "Last 7 days" },
    { k: "30d", label: "Last 30 days" },
    { k: "month", label: "This month" },
    { k: "year", label: "This year" },
    { k: "all", label: "All time" },
  ];
  return (
    <div className="card p-3 flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap gap-1">
        {PRESETS.map((p) => (
          <button
            key={p.k}
            onClick={() => onPreset(p.k)}
            className={`text-xs px-3 py-1.5 rounded-lg ${preset === p.k ? "bg-stone-900 text-white" : "bg-stone-100 text-stone-700 hover:bg-stone-200"}`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2 ml-auto">
        <input
          type="date"
          className="input py-1 text-sm w-[140px]"
          value={customFrom}
          max={customTo}
          onChange={(e) => { onPreset("custom"); onCustom(e.target.value, customTo); }}
        />
        <span className="text-stone-400 text-sm">→</span>
        <input
          type="date"
          className="input py-1 text-sm w-[140px]"
          value={customTo}
          min={customFrom}
          onChange={(e) => { onPreset("custom"); onCustom(customFrom, e.target.value); }}
        />
      </div>
    </div>
  );
}

function KpiGrid({ kpis }: { kpis: Resp["kpis"] }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
      <Kpi label="Revenue" value={rupees(kpis.revenueMinor)} accent="emerald" />
      <Kpi label="Orders" value={kpis.orders.toLocaleString("en-IN")} />
      <Kpi label="Avg order" value={rupees(kpis.avgOrderValueMinor)} />
      <Kpi label="Cancelled" value={`${kpis.cancelled} (${(kpis.cancellationRate * 100).toFixed(1)}%)`} accent={kpis.cancellationRate > 0.05 ? "red" : "stone"} />
      <Kpi label="Customers" value={kpis.uniqueCustomers.toLocaleString("en-IN")} />
      <Kpi label="Repeat" value={kpis.repeatCustomers.toLocaleString("en-IN")} accent="violet" />
    </div>
  );
}

function Kpi({ label, value, accent = "stone" }: { label: string; value: string; accent?: "stone" | "emerald" | "violet" | "red" }) {
  const ring: Record<string, string> = {
    stone: "ring-stone-200",
    emerald: "ring-emerald-200 bg-emerald-50",
    violet: "ring-violet-200 bg-violet-50",
    red: "ring-red-200 bg-red-50",
  };
  return (
    <div className={`card p-3 ring-1 ${ring[accent]}`}>
      <p className="text-xs uppercase tracking-wider text-stone-500">{label}</p>
      <p className="text-xl font-bold mt-1 tabular-nums truncate">{value}</p>
    </div>
  );
}

function Card({ title, subtitle, children, className = "" }: { title: string; subtitle?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`card p-4 ${className}`}>
      <div className="mb-3">
        <h2 className="font-semibold">{title}</h2>
        {subtitle && <p className="text-xs text-stone-500">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

function DishTable({ items }: { items: Resp["topItems"] }) {
  if (items.length === 0) return <p className="text-sm text-stone-500 py-6 text-center">No sales yet in this range.</p>;
  const max = Math.max(...items.map((i) => i.revenueMinor));
  return (
    <ul className="divide-y divide-stone-100 text-sm">
      {items.slice(0, 12).map((it) => (
        <li key={it.name} className="py-2 grid grid-cols-[1fr_auto_auto] items-center gap-2">
          <div className="min-w-0">
            <p className="font-medium truncate">{it.name}</p>
            <div className="h-1.5 bg-stone-100 rounded mt-1 overflow-hidden">
              <div className="h-full bg-orange-400 rounded" style={{ width: `${(it.revenueMinor / max) * 100}%` }} />
            </div>
          </div>
          <span className="text-stone-500 tabular-nums">{it.quantity}×</span>
          <span className="font-semibold tabular-nums">{rupees(it.revenueMinor)}</span>
        </li>
      ))}
    </ul>
  );
}

function CategoryList({ categories, totalRevenue }: { categories: Resp["categories"]; totalRevenue: number }) {
  if (categories.length === 0) return <p className="text-sm text-stone-500 py-6 text-center">No sales yet.</p>;
  const colors = ["bg-orange-500", "bg-indigo-500", "bg-emerald-500", "bg-amber-500", "bg-violet-500", "bg-sky-500"];
  return (
    <ul className="space-y-2 text-sm">
      {categories.map((c, i) => {
        const pct = totalRevenue > 0 ? (c.revenueMinor / totalRevenue) * 100 : 0;
        return (
          <li key={c.category}>
            <div className="flex justify-between text-xs text-stone-600">
              <span className="font-medium text-stone-900">{c.category}</span>
              <span className="tabular-nums">{rupees(c.revenueMinor)} · {pct.toFixed(1)}%</span>
            </div>
            <div className="h-2 bg-stone-100 rounded mt-1 overflow-hidden">
              <div className={`h-full ${colors[i % colors.length]} rounded`} style={{ width: `${pct}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function RecentOrdersTable({ rows }: { rows: Resp["recentOrders"] }) {
  if (rows.length === 0) return <p className="text-sm text-stone-500 py-6 text-center">No orders.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-xs uppercase tracking-wider text-stone-500">
          <tr><th className="pb-2 font-medium">Code</th><th className="pb-2 font-medium">Time</th><th className="pb-2 font-medium">Customer</th><th className="pb-2 font-medium">Items</th><th className="pb-2 font-medium">Status</th><th className="pb-2 font-medium text-right">Total</th></tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="py-2"><Link href={`/orders/${r.id}`} className="text-brand-700 hover:underline font-medium">{r.shortCode}</Link></td>
              <td className="py-2 text-stone-600 whitespace-nowrap">
                {new Date(r.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} {shortTime(r.createdAt)}
              </td>
              <td className="py-2">{r.customer.name ?? r.customer.phone}</td>
              <td className="py-2 text-stone-600">{r.itemCount}</td>
              <td className="py-2"><span className={`chip ${STATUS_COLOR[r.status]}`}>{STATUS_LABEL[r.status]}</span></td>
              <td className="py-2 font-semibold text-right tabular-nums">{rupees(r.totalMinor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
