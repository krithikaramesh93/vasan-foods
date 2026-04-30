import { prisma } from "@/lib/prisma";
import { json } from "@/lib/api";

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export async function GET() {
  const today = startOfToday();
  const setting = await prisma.setting.findUnique({ where: { key: "singleton" } });

  const day = await prisma.menuDay.findUnique({
    where: { date: today },
    include: {
      items: {
        orderBy: [{ position: "asc" }, { name: "asc" }],
      },
    },
  });

  return json({
    accepting: setting?.acceptingOrders ?? true,
    minOrderMinor: setting?.minOrderMinor ?? 0,
    deliveryFeeMinor: setting?.deliveryFeeMinor ?? 0,
    asapPrepMinutes: setting?.asapPrepMinutes ?? 30,
    slotWindows: (setting?.slotWindows ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    slotCutoffMinutes: setting?.slotCutoffMinutes ?? 60,
    contactPhone: setting?.contactPhone ?? null,
    day: day && day.published
      ? { id: day.id, date: day.date, note: day.note, items: day.items }
      : null,
  });
}
