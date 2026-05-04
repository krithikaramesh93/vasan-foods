// Pure helpers around order pricing & state.

import type { OrderStatus } from "./types";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  PLACED: "Order Placed",
  PREPARING: "Preparing",
  OUT_FOR_DELIVERY: "Delivery in Progress",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export const STATUS_COLOR: Record<OrderStatus, string> = {
  PLACED: "bg-amber-100 text-amber-800",
  PREPARING: "bg-indigo-100 text-indigo-800",
  OUT_FOR_DELIVERY: "bg-violet-100 text-violet-800",
  DELIVERED: "bg-stone-200 text-stone-700",
  CANCELLED: "bg-red-100 text-red-700",
};

export function isTerminal(s: OrderStatus): boolean {
  return s === "DELIVERED" || s === "CANCELLED";
}

// Status is item-driven now: derive from how many items are packed.
export function deriveStatusFromPacks(args: {
  total: number;
  packed: number;
  current: OrderStatus;
}): OrderStatus {
  // Don't override terminal states.
  if (args.current === "DELIVERED" || args.current === "CANCELLED") return args.current;
  if (args.packed === 0) return "PLACED";
  if (args.packed < args.total) return "PREPARING";
  return "OUT_FOR_DELIVERY";
}
