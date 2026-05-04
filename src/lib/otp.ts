// OTP request + verification.
// We always generate, hash, and verify the 6-digit code ourselves; the SMS
// provider (see lib/sms.ts) is only responsible for delivering the message.

import { prisma } from "./prisma";
import { createHash, randomInt } from "node:crypto";
import { devBypassCode, sendOtp } from "./sms";

const OTP_TTL_MINUTES = 5;
const MAX_ATTEMPTS = 5;

function hashCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

function generateCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

function normalizePhone(input: string): string {
  return input.replace(/\D+/g, "").slice(-10);
}

export function isValidPhone(input: string): boolean {
  const p = normalizePhone(input);
  return /^[6-9]\d{9}$/.test(p);
}

export async function requestOtp(rawPhone: string): Promise<{ phone: string }> {
  const phone = normalizePhone(rawPhone);
  if (!isValidPhone(phone)) throw new Error("Please enter a valid 10-digit mobile number.");

  const recent = await prisma.otpRequest.count({
    where: { phone, createdAt: { gt: new Date(Date.now() - 10 * 60 * 1000) }, consumed: false },
  });
  if (recent >= 3) throw new Error("Too many OTP requests. Please wait a few minutes.");

  const code = generateCode();
  await prisma.otpRequest.create({
    data: {
      phone,
      codeHash: hashCode(code),
      expiresAt: new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000),
    },
  });
  await sendOtp(phone, code);
  return { phone };
}

export async function verifyOtp(rawPhone: string, code: string): Promise<{ phone: string } | { error: string }> {
  const phone = normalizePhone(rawPhone);
  if (!/^\d{6}$/.test(code)) return { error: "Enter the 6-digit code." };

  const latest = await prisma.otpRequest.findFirst({
    where: { phone, consumed: false },
    orderBy: { createdAt: "desc" },
  });
  if (!latest) return { error: "No OTP request found. Tap 'Send code' first." };
  if (latest.expiresAt < new Date()) return { error: "OTP expired. Please request a new code." };
  if (latest.attempts >= MAX_ATTEMPTS) return { error: "Too many attempts. Please request a new code." };

  // Dev bypass: in `npm run dev` we always accept the convenience code so the
  // seeded admin phone (which is a placeholder, not a real number) can sign in.
  // The bypass is hard-disabled in production builds.
  const allowBypass = process.env.NODE_ENV !== "production";
  const valid = allowBypass
    ? code === devBypassCode() || latest.codeHash === hashCode(code)
    : latest.codeHash === hashCode(code);

  if (!valid) {
    await prisma.otpRequest.update({ where: { id: latest.id }, data: { attempts: { increment: 1 } } });
    return { error: "Incorrect code. Please try again." };
  }

  await prisma.otpRequest.update({ where: { id: latest.id }, data: { consumed: true } });
  return { phone };
}
