// Domain enum-like types. Stored as strings in SQLite, validated at API boundaries.

export type Role = "CUSTOMER" | "ADMIN" | "DELIVERY";

export type Fulfillment = "DELIVERY" | "PICKUP";
export type SlotKind = "ASAP" | "SCHEDULED";

export type PaymentMethod = "COD" | "RAZORPAY";
export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";

export type OrderStatus =
  | "PLACED"
  | "ACCEPTED"
  | "PREPARING"
  | "READY"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "PICKED_UP"
  | "CANCELLED";

export const ROLES: Role[] = ["CUSTOMER", "ADMIN", "DELIVERY"];
export const FULFILLMENTS: Fulfillment[] = ["DELIVERY", "PICKUP"];
export const SLOT_KINDS: SlotKind[] = ["ASAP", "SCHEDULED"];
export const PAYMENT_METHODS: PaymentMethod[] = ["COD", "RAZORPAY"];
export const PAYMENT_STATUSES: PaymentStatus[] = ["PENDING", "PAID", "FAILED", "REFUNDED"];
export const ORDER_STATUSES: OrderStatus[] = [
  "PLACED", "ACCEPTED", "PREPARING", "READY",
  "OUT_FOR_DELIVERY", "DELIVERED", "PICKED_UP", "CANCELLED",
];
