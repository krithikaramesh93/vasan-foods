// Server-side real-time fan-out via Pusher Channels.
//
// When PUSHER_APP_ID + PUSHER_SECRET + NEXT_PUBLIC_PUSHER_KEY + NEXT_PUBLIC_PUSHER_CLUSTER
// are all set, mutations broadcast events. Otherwise these helpers no-op and
// SWR polling on the client picks up changes within a few seconds (acceptable
// fallback — the app stays correct, just less snappy).
//
// Channels:
//   "kitchen"      — every order create/update/cancel
//   `order-${id}`  — status changes for a specific customer's order
//
// For a small business we use public channels. Order IDs are random cuids so
// not enumerable, but for hardening you can move to private channels with the
// /api/pusher/auth pattern (see Pusher docs).

import type Pusher from "pusher";

let client: Pusher | null = null;
let attempted = false;

async function getClient(): Promise<Pusher | null> {
  if (attempted) return client;
  attempted = true;

  const appId = process.env.PUSHER_APP_ID;
  const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
  const secret = process.env.PUSHER_SECRET;
  const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
  if (!appId || !key || !secret || !cluster) return null;

  const { default: PusherCtor } = await import("pusher");
  client = new PusherCtor({ appId, key, secret, cluster, useTLS: true });
  return client;
}

export async function notifyKitchen(event: "order-created" | "order-updated", payload: unknown): Promise<void> {
  try {
    const c = await getClient();
    if (!c) return;
    await c.trigger("kitchen", event, payload);
  } catch (e) {
    // Don't fail the request if Pusher is briefly unavailable. Polling will catch up.
    console.error("Pusher kitchen broadcast failed:", e);
  }
}

export async function notifyOrder(orderId: string, event: "status-changed", payload: unknown): Promise<void> {
  try {
    const c = await getClient();
    if (!c) return;
    await c.trigger(`order-${orderId}`, event, payload);
  } catch (e) {
    console.error(`Pusher order-${orderId} broadcast failed:`, e);
  }
}

export function realtimeConfigured(): boolean {
  return !!(
    process.env.PUSHER_APP_ID &&
    process.env.PUSHER_SECRET &&
    process.env.NEXT_PUBLIC_PUSHER_KEY &&
    process.env.NEXT_PUBLIC_PUSHER_CLUSTER
  );
}
