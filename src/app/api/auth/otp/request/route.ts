import { NextRequest } from "next/server";
import { requestOtp } from "@/lib/otp";
import { badRequest, json } from "@/lib/api";

export async function POST(req: NextRequest) {
  const { phone } = await req.json().catch(() => ({}));
  if (!phone) return badRequest("Phone is required.");
  try {
    const result = await requestOtp(phone);
    return json({ ok: true, phone: result.phone });
  } catch (e) {
    return badRequest(e instanceof Error ? e.message : "Failed to send OTP.");
  }
}
