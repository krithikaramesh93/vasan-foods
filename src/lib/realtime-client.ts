"use client";

// Browser-side Pusher subscription.
// Components call useRealtime("kitchen", ["order-created", "order-updated"], () => mutate()).
// When NEXT_PUBLIC_PUSHER_KEY/CLUSTER aren't set, the hook is a no-op and SWR
// polling continues to drive updates.

import Pusher from "pusher-js";
import { useEffect, useRef } from "react";

let singleton: Pusher | null = null;

function getClient(): Pusher | null {
  if (typeof window === "undefined") return null;
  const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
  const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
  if (!key || !cluster) return null;
  if (!singleton) singleton = new Pusher(key, { cluster });
  return singleton;
}

export function realtimeAvailable(): boolean {
  return !!(process.env.NEXT_PUBLIC_PUSHER_KEY && process.env.NEXT_PUBLIC_PUSHER_CLUSTER);
}

export function useRealtime(channel: string, events: string[], onEvent: () => void): void {
  // Keep the latest callback in a ref so we don't resubscribe on every render.
  const cbRef = useRef(onEvent);
  cbRef.current = onEvent;

  useEffect(() => {
    const client = getClient();
    if (!client) return;
    const ch = client.subscribe(channel);
    const handler = () => cbRef.current();
    events.forEach((e) => ch.bind(e, handler));
    return () => {
      events.forEach((e) => ch.unbind(e, handler));
      client.unsubscribe(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channel, events.join("|")]);
}
