// Domain enum-like types. Stored as strings in SQLite, validated at API boundaries.

export type Role = "CUSTOMER" | "ADMIN";

export type Fulfillment = "DELIVERY";
export type SlotKind = "ASAP" | "SCHEDULED";

export type PaymentMethod = "COD";
export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";

// Streamlined status flow:
// PLACED  → restaurant sees the order
// PREPARING → restaurant has ticked the first item
// OUT_FOR_DELIVERY → all items ticked ("Delivery in Progress")
// DELIVERED → restaurant has confirmed handoff (COD also marks Paid here)
// CANCELLED → restaurant cancelled before delivery
export type OrderStatus =
  | "PLACED"
  | "PREPARING"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED";

export const ROLES: Role[] = ["CUSTOMER", "ADMIN"];
export const FULFILLMENTS: Fulfillment[] = ["DELIVERY"];
export const SLOT_KINDS: SlotKind[] = ["ASAP", "SCHEDULED"];
export const PAYMENT_METHODS: PaymentMethod[] = ["COD"];
export const PAYMENT_STATUSES: PaymentStatus[] = ["PENDING", "PAID", "FAILED", "REFUNDED"];
export const ORDER_STATUSES: OrderStatus[] = [
  "PLACED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED",
];
