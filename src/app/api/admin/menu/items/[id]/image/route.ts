// Photo upload for a menu item.
// POST   multipart/form-data with `file` → uploads to Vercel Blob, sets MenuItem.imageUrl
// DELETE                                  → removes the image and clears the column

import { NextRequest } from "next/server";
import { put, del } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { json, requireRole, badRequest } from "@/lib/api";

const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireRole(["ADMIN"]);
  if (error) return error;
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return badRequest("Image storage isn't configured. Set BLOB_READ_WRITE_TOKEN.");
  }

  const { id } = await params;
  const formData = await req.formData().catch(() => null);
  if (!formData) return badRequest("Expected multipart form data.");
  const file = formData.get("file");
  if (!(file instanceof File)) return badRequest("No file uploaded.");
  if (!ALLOWED_TYPES.includes(file.type)) return badRequest("Image must be JPEG, PNG, or WebP.");
  if (file.size > MAX_BYTES) return badRequest("Image must be under 2 MB.");

  const item = await prisma.menuItem.findUnique({ where: { id } });
  if (!item) return badRequest("Item not found.");

  const ext = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
  const blob = await put(`menu-items/${id}.${ext}`, file, {
    access: "public",
    addRandomSuffix: true,
    contentType: file.type,
  });

  const previousUrl = item.imageUrl;
  await prisma.menuItem.update({ where: { id }, data: { imageUrl: blob.url } });
  if (previousUrl) {
    try { await del(previousUrl); } catch { /* ignore stale cleanup */ }
  }

  return json({ imageUrl: blob.url });
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireRole(["ADMIN"]);
  if (error) return error;

  const { id } = await params;
  const item = await prisma.menuItem.findUnique({ where: { id } });
  if (!item) return badRequest("Item not found.");
  if (item.imageUrl) {
    try { await del(item.imageUrl); } catch { /* ignore */ }
  }
  await prisma.menuItem.update({ where: { id }, data: { imageUrl: null } });
  return json({ ok: true });
}
