// Pure helpers around order pricing & state.

import type { OrderStatus, Fulfillment } from "./types";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  PLACED: "Placed",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  READY: "Ready",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  PICKED_UP: "Picked up",
  CANCELLED: "Cancelled",
};

export const STATUS_COLOR: Record<OrderStatus, string> = {
  PLACED: "bg-amber-100 text-amber-800",
  ACCEPTED: "bg-blue-100 text-blue-800",
  PREPARING: "bg-indigo-100 text-indigo-800",
  READY: "bg-emerald-100 text-emerald-800",
  OUT_FOR_DELIVERY: "bg-violet-100 text-violet-800",
  DELIVERED: "bg-stone-200 text-stone-700",
  PICKED_UP: "bg-stone-200 text-stone-700",
  CANCELLED: "bg-red-100 text-red-700",
};

// Allowed transitions. Keeps state machine clean and auditable.
export function nextStatuses(current: OrderStatus, fulfillment: Fulfillment): OrderStatus[] {
  switch (current) {
    case "PLACED":    return ["ACCEPTED", "CANCELLED"];
    case "ACCEPTED":  return ["PREPARING", "CANCELLED"];
    case "PREPARING": return ["READY", "CANCELLED"];
    case "READY":
      return fulfillment === "DELIVERY" ? ["OUT_FOR_DELIVERY"] : ["PICKED_UP"];
    case "OUT_FOR_DELIVERY": return ["DELIVERED"];
    case "DELIVERED":
    case "PICKED_UP":
    case "CANCELLED":
      return [];
  }
}

export function isTerminal(s: OrderStatus): boolean {
  return s === "DELIVERED" || s === "PICKED_UP" || s === "CANCELLED";
}
