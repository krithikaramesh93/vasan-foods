// Tiny helpers for API routes.
import { NextResponse } from "next/server";
import { getSession } from "./session";
import type { Role } from "./types";

export function json(data: unknown, init?: ResponseInit): NextResponse {
  return NextResponse.json(data, init);
}

export function badRequest(message: string): NextResponse {
  return NextResponse.json({ error: message }, { status: 400 });
}

export function unauthorized(): NextResponse {
  return NextResponse.json({ error: "Not signed in." }, { status: 401 });
}

export function forbidden(): NextResponse {
  return NextResponse.json({ error: "Not allowed." }, { status: 403 });
}

export async function requireSession() {
  const s = await getSession();
  if (!s) return { error: unauthorized() as NextResponse, session: null as never };
  return { error: null, session: s };
}

export async function requireRole(roles: Role[]) {
  const s = await getSession();
  if (!s) return { error: unauthorized() as NextResponse, session: null as never };
  if (!roles.includes(s.role)) return { error: forbidden() as NextResponse, session: null as never };
  return { error: null, session: s };
}
