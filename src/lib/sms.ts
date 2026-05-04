// SMS provider abstraction.
//
// Provider precedence:
//   1. MSG91 (target production for India) — when MSG91_AUTH_KEY + MSG91_TEMPLATE_ID set.
//   2. Twilio (bridge / international / pre-DLT) — when TWILIO_ACCOUNT_SID + AUTH_TOKEN + FROM_NUMBER set.
//   3. Dev fake — prints the code to the server console; the verifier also accepts 123456.
//
// We deliberately keep generation + storage of the OTP code in our own DB
// (see lib/otp.ts). The provider's only job is to deliver a string.

const BRAND = process.env.NEXT_PUBLIC_RESTAURANT_NAME ?? "Family Kitchen";
const DEV_BYPASS_CODE = "123456";

export type ProviderName = "msg91" | "twilio" | "dev";

export function activeProvider(): ProviderName {
  if (process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID) return "msg91";
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER) {
    return "twilio";
  }
  return "dev";
}

export function devBypassCode(): string {
  return DEV_BYPASS_CODE;
}

export async function sendOtp(phone: string, code: string): Promise<void> {
  const provider = activeProvider();
  if (provider === "msg91") return sendViaMsg91(phone, code);
  if (provider === "twilio") return sendViaTwilio(phone, code);
  return sendViaDev(phone, code);
}

// ─────────────── Dev (no provider) ───────────────

async function sendViaDev(phone: string, code: string): Promise<void> {
  // eslint-disable-next-line no-console
  console.log(`\n  ──── DEV OTP ────`);
  // eslint-disable-next-line no-console
  console.log(`  phone: ${phone}`);
  // eslint-disable-next-line no-console
  console.log(`  code:  ${code}   (or use ${DEV_BYPASS_CODE} as a bypass)\n`);
}

// ─────────────── Twilio (Programmable Messaging REST) ───────────────
// Sends a plain SMS containing the code we generated. No SDK required.

async function sendViaTwilio(phone: string, code: string): Promise<void> {
  const sid = process.env.TWILIO_ACCOUNT_SID!;
  const token = process.env.TWILIO_AUTH_TOKEN!;
  const from = process.env.TWILIO_FROM_NUMBER!;
  // If TWILIO_FROM_NUMBER starts with "whatsapp:", route via WhatsApp;
  // otherwise it's a regular Twilio phone number sending SMS.
  const isWhatsApp = from.startsWith("whatsapp:");
  const to = isWhatsApp ? `whatsapp:+91${phone}` : `+91${phone}`;
  const body = `${code} is your ${BRAND} one-time code. Valid for 5 minutes. Do not share.`;

  const auth = Buffer.from(`${sid}:${token}`).toString("base64");
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ From: from, To: to, Body: body }).toString(),
  });

  if (!r.ok) {
    const detail = await r.text().catch(() => "");
    throw new Error(`Twilio SMS failed (${r.status}): ${detail.slice(0, 300)}`);
  }
}

// ─────────────── MSG91 (Send SMS API, DLT-compliant) ───────────────
// MSG91's OTP API generates its own code; we want to use ours so verification
// stays inside our DB. Use the generic "send SMS" endpoint with our DLT-approved
// template that has an {{otp}} variable.

async function sendViaMsg91(phone: string, code: string): Promise<void> {
  const authKey = process.env.MSG91_AUTH_KEY!;
  const templateId = process.env.MSG91_TEMPLATE_ID!;
  const senderId = process.env.MSG91_SENDER_ID; // optional; required only if not baked into the template
  const to = `91${phone}`;

  const r = await fetch("https://control.msg91.com/api/v5/flow/", {
    method: "POST",
    headers: {
      authkey: authKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      template_id: templateId,
      ...(senderId ? { sender: senderId } : {}),
      recipients: [{ mobiles: to, otp: code }],
    }),
  });

  if (!r.ok) {
    const detail = await r.text().catch(() => "");
    throw new Error(`MSG91 SMS failed (${r.status}): ${detail.slice(0, 300)}`);
  }
}
