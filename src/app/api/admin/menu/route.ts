// Daily menu builder: GET today's menu (or upsert), publish/unpublish, clone yesterday.

import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { json, requireRole, badRequest } from "@/lib/api";

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export async function GET(req: NextRequest) {
  const { error } = await requireRole(["ADMIN"]);
  if (error) return error;
  const dateParam = new URL(req.url).searchParams.get("date");
  const date = dateParam ? startOfDay(new Date(dateParam)) : startOfDay(new Date());

  const day = await prisma.menuDay.upsert({
    where: { date },
    create: { date, published: false },
    update: {},
    include: { items: { orderBy: [{ position: "asc" }, { name: "asc" }] } },
  });
  return json({ day });
}

export async function PATCH(req: NextRequest) {
  const { error } = await requireRole(["ADMIN"]);
  if (error) return error;
  const { dayId, published, note, cloneFromDate } = await req.json().catch(() => ({}));

  if (cloneFromDate) {
    if (!dayId) return badRequest("dayId required.");
    const src = await prisma.menuDay.findUnique({
      where: { date: startOfDay(new Date(cloneFromDate)) },
      include: { items: true },
    });
    if (!src) return badRequest("No menu found on that date to clone.");
    // Wipe target day's items, then copy from source.
    await prisma.menuItem.deleteMany({ where: { menuDayId: dayId } });
    await prisma.menuItem.createMany({
      data: src.items.map((i) => ({
        menuDayId: dayId, name: i.name, description: i.description, priceMinor: i.priceMinor,
        category: i.category, emoji: i.emoji, imageUrl: i.imageUrl, available: true,
        stockLeft: i.stockLeft, position: i.position,
      })),
    });
  }

  const updated = await prisma.menuDay.update({
    where: { id: dayId },
    data: {
      published: typeof published === "boolean" ? published : undefined,
      note: typeof note === "string" ? note : undefined,
    },
    include: { items: { orderBy: [{ position: "asc" }, { name: "asc" }] } },
  });
  return json({ day: updated });
}
