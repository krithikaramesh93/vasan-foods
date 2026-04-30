// OTP request + verification.
// Provider abstraction: dev uses console-only logging (and accepts any 6-digit code, with 123456 as a convenience).
// Production: implement sendViaMsg91 / sendViaTwilio and switch via env.

import { prisma } from "./prisma";
import { createHash, randomInt } from "node:crypto";

const OTP_TTL_MINUTES = 5;
const MAX_ATTEMPTS = 5;
const DEV_BYPASS_CODE = "123456";

function isDevProvider(): boolean {
  return !process.env.MSG91_AUTH_KEY;
}

function hashCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

function generateCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

function normalizePhone(input: string): string {
  // Keep digits only. India format is 10 digits; this isn't a strict validator.
  return input.replace(/\D+/g, "").slice(-10);
}

export function isValidPhone(input: string): boolean {
  const p = normalizePhone(input);
  return /^[6-9]\d{9}$/.test(p);
}

async function sendSms(phone: string, code: string): Promise<void> {
  if (isDevProvider()) {
    // Loud log in dev so the family member testing can grab it from the console.
    // eslint-disable-next-line no-console
    console.log(`\n  ──── DEV OTP ────`);
    // eslint-disable-next-line no-console
    console.log(`  phone: ${phone}`);
    // eslint-disable-next-line no-console
    console.log(`  code:  ${code}   (or use ${DEV_BYPASS_CODE} as a bypass)\n`);
    return;
  }
  // TODO: implement MSG91 / Twilio call here.
  throw new Error("Production OTP provider not configured. Set MSG91_AUTH_KEY or implement another provider in src/lib/otp.ts.");
}

export async function requestOtp(rawPhone: string): Promise<{ phone: string }> {
  const phone = normalizePhone(rawPhone);
  if (!isValidPhone(phone)) throw new Error("Please enter a valid 10-digit mobile number.");

  // Throttle: at most 3 active requests per phone in the last 10 minutes.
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
  await sendSms(phone, code);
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

  const valid = isDevProvider()
    ? code === DEV_BYPASS_CODE || latest.codeHash === hashCode(code)
    : latest.codeHash === hashCode(code);

  if (!valid) {
    await prisma.otpRequest.update({ where: { id: latest.id }, data: { attempts: { increment: 1 } } });
    return { error: "Incorrect code. Please try again." };
  }

  await prisma.otpRequest.update({ where: { id: latest.id }, data: { consumed: true } });
  return { phone };
}
