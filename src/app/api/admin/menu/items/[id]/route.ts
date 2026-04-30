import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { json, requireRole } from "@/lib/api";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireRole(["ADMIN"]);
  if (error) return error;
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const data: Record<string, unknown> = {};
  for (const k of ["name", "description", "category", "emoji"] as const) {
    if (typeof body[k] === "string") data[k] = body[k].trim() || null;
  }
  if (typeof body.priceMinor === "number") data.priceMinor = body.priceMinor;
  if (typeof body.available === "boolean") data.available = body.available;
  if (typeof body.position === "number") data.position = body.position;
  if (body.stockLeft === null || typeof body.stockLeft === "number") data.stockLeft = body.stockLeft;
  const item = await prisma.menuItem.update({ where: { id }, data });
  return json({ item });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireRole(["ADMIN"]);
  if (error) return error;
  const { id } = await params;
  await prisma.menuItem.delete({ where: { id } });
  return json({ ok: true });
}
