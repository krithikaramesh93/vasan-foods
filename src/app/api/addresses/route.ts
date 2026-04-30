import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { json, requireSession, badRequest } from "@/lib/api";

export async function GET() {
  const { error, session } = await requireSession();
  if (error) return error;
  const addresses = await prisma.address.findMany({
    where: { userId: session.userId },
    orderBy: [{ isDefault: "desc" }, { id: "desc" }],
  });
  return json({ addresses });
}

export async function POST(req: NextRequest) {
  const { error, session } = await requireSession();
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  const { label, line1, line2, landmark, pincode, city, isDefault } = body;
  if (!line1?.trim()) return badRequest("Address line 1 is required.");

  const a = await prisma.$transaction(async (tx) => {
    if (isDefault) {
      await tx.address.updateMany({ where: { userId: session.userId }, data: { isDefault: false } });
    }
    return tx.address.create({
      data: {
        userId: session.userId,
        label: label?.trim() || null,
        line1: line1.trim(),
        line2: line2?.trim() || null,
        landmark: landmark?.trim() || null,
        pincode: pincode?.trim() || null,
        city: city?.trim() || null,
        isDefault: !!isDefault,
      },
    });
  });
  return json({ address: a });
}
