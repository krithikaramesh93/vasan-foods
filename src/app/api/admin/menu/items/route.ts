import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { json, requireRole, badRequest } from "@/lib/api";

export async function POST(req: NextRequest) {
  const { error } = await requireRole(["ADMIN"]);
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  const { menuDayId, name, description, priceMinor, category, emoji, stockLeft, position } = body;
  if (!menuDayId) return badRequest("menuDayId required.");
  if (!name?.trim()) return badRequest("Name required.");
  if (typeof priceMinor !== "number" || priceMinor < 0) return badRequest("Valid priceMinor required.");

  const item = await prisma.menuItem.create({
    data: {
      menuDayId,
      name: name.trim(),
      description: description?.trim() || null,
      priceMinor,
      category: category?.trim() || null,
      emoji: emoji?.trim() || null,
      stockLeft: stockLeft ?? null,
      position: position ?? 0,
    },
  });
  return json({ item });
}
