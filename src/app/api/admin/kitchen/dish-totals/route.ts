// Aggregated counts for the kitchen "Dish totals" view.
// Across all currently-active orders (PLACED + PREPARING), how many of each
// dish are still to pack vs. already packed?

import { prisma } from "@/lib/prisma";
import { json, requireRole } from "@/lib/api";

export async function GET() {
  const { error } = await requireRole(["ADMIN"]);
  if (error) return error;

  const items = await prisma.orderItem.findMany({
    where: {
      order: { status: { in: ["PLACED", "PREPARING"] } },
    },
    select: { nameSnapshot: true, quantity: true, packed: true },
  });

  const totals = new Map<string, { name: string; toPack: number; packed: number; total: number }>();
  for (const it of items) {
    const k = it.nameSnapshot;
    const row = totals.get(k) ?? { name: k, toPack: 0, packed: 0, total: 0 };
    row.total += it.quantity;
    if (it.packed) row.packed += it.quantity;
    else row.toPack += it.quantity;
    totals.set(k, row);
  }

  const dishes = Array.from(totals.values()).sort((a, b) => b.toPack - a.toPack || a.name.localeCompare(b.name));
  return json({ dishes });
}
