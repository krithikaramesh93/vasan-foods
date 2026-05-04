// Sales analytics for the admin dashboard.
// GET /api/admin/analytics?from=ISO&to=ISO
//
// Returns aggregated KPIs, time series, and top-N breakdowns. SQLite doesn't
// have rich date functions in Prisma, so we fetch the orders+items in range
// and aggregate in JS — fine for a single-kitchen footprint.

import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { json, requireRole } from "@/lib/api";

export async function GET(req: NextRequest) {
  const { error } = await requireRole(["ADMIN"]);
  if (error) return error;

  const url = new URL(req.url);
  const from = url.searchParams.get("from") ? new Date(url.searchParams.get("from")!) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const to = url.searchParams.get("to") ? new Date(url.searchParams.get("to")!) : new Date();

  const orders = await prisma.order.findMany({
    where: { createdAt: { gte: from, lte: to } },
    include: {
      items: { include: { menuItem: { select: { category: true } } } },
      customer: { select: { id: true, name: true, phone: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const completed = orders.filter((o) => o.status !== "CANCELLED");
  const cancelled = orders.filter((o) => o.status === "CANCELLED");

  // KPIs
  const revenueMinor = completed.reduce((s, o) => s + o.totalMinor, 0);
  const ordersCount = completed.length;
  const avgOrderValueMinor = ordersCount > 0 ? Math.round(revenueMinor / ordersCount) : 0;
  const cancellationRate = orders.length > 0 ? cancelled.length / orders.length : 0;

  const customerOrderCount = new Map<string, number>();
  for (const o of completed) {
    customerOrderCount.set(o.customerId, (customerOrderCount.get(o.customerId) ?? 0) + 1);
  }
  const uniqueCustomers = customerOrderCount.size;
  const repeatCustomers = Array.from(customerOrderCount.values()).filter((n) => n > 1).length;

  // Daily series (revenue + orders), buckets by local-date string YYYY-MM-DD
  const dailyMap = new Map<string, { revenueMinor: number; orders: number }>();
  for (const o of completed) {
    const k = ymd(o.createdAt);
    const cur = dailyMap.get(k) ?? { revenueMinor: 0, orders: 0 };
    cur.revenueMinor += o.totalMinor;
    cur.orders += 1;
    dailyMap.set(k, cur);
  }
  // Ensure every day in range is present (zeros for empty days)
  const daily: { date: string; revenueMinor: number; orders: number }[] = [];
  const cursor = new Date(from);
  cursor.setHours(0, 0, 0, 0);
  const end = new Date(to);
  end.setHours(0, 0, 0, 0);
  while (cursor <= end) {
    const k = ymd(cursor);
    const v = dailyMap.get(k) ?? { revenueMinor: 0, orders: 0 };
    daily.push({ date: k, ...v });
    cursor.setDate(cursor.getDate() + 1);
  }

  // Hour-of-day & day-of-week histograms
  const hourly = Array.from({ length: 24 }, (_, h) => ({ hour: h, orders: 0, revenueMinor: 0 }));
  const weekday = Array.from({ length: 7 }, (_, d) => ({ dow: d, orders: 0, revenueMinor: 0 }));
  for (const o of completed) {
    const d = new Date(o.createdAt);
    hourly[d.getHours()].orders += 1;
    hourly[d.getHours()].revenueMinor += o.totalMinor;
    weekday[d.getDay()].orders += 1;
    weekday[d.getDay()].revenueMinor += o.totalMinor;
  }

  // Top dishes & categories
  const dishMap = new Map<string, { name: string; quantity: number; revenueMinor: number }>();
  const catMap = new Map<string, { category: string; quantity: number; revenueMinor: number }>();
  for (const o of completed) {
    for (const item of o.items) {
      const dish = dishMap.get(item.nameSnapshot) ?? { name: item.nameSnapshot, quantity: 0, revenueMinor: 0 };
      dish.quantity += item.quantity;
      dish.revenueMinor += item.quantity * item.priceMinor;
      dishMap.set(item.nameSnapshot, dish);

      const c = item.menuItem?.category ?? "Other";
      const cat = catMap.get(c) ?? { category: c, quantity: 0, revenueMinor: 0 };
      cat.quantity += item.quantity;
      cat.revenueMinor += item.quantity * item.priceMinor;
      catMap.set(c, cat);
    }
  }
  const topItems = Array.from(dishMap.values()).sort((a, b) => b.revenueMinor - a.revenueMinor);
  const categories = Array.from(catMap.values()).sort((a, b) => b.revenueMinor - a.revenueMinor);

  // Recent orders (capped at 25)
  const recentOrders = orders.slice(0, 25).map((o) => ({
    id: o.id,
    shortCode: o.shortCode,
    createdAt: o.createdAt,
    status: o.status,
    totalMinor: o.totalMinor,
    itemCount: o.items.reduce((s, i) => s + i.quantity, 0),
    customer: { name: o.customer.name, phone: o.customer.phone },
  }));

  return json({
    range: { from: from.toISOString(), to: to.toISOString() },
    kpis: { revenueMinor, orders: ordersCount, avgOrderValueMinor, cancellationRate, cancelled: cancelled.length, uniqueCustomers, repeatCustomers },
    daily,
    hourly,
    weekday,
    topItems,
    categories,
    recentOrders,
  });
}

function ymd(d: Date | string): string {
  const dd = typeof d === "string" ? new Date(d) : d;
  const y = dd.getFullYear();
  const m = String(dd.getMonth() + 1).padStart(2, "0");
  const day = String(dd.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
