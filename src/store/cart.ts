"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type CartLine = {
  menuItemId: string;
  name: string;
  priceMinor: number;
  emoji?: string | null;
  quantity: number;
};

type State = {
  lines: CartLine[];
  add: (item: Omit<CartLine, "quantity">, qty?: number) => void;
  setQty: (menuItemId: string, qty: number) => void;
  remove: (menuItemId: string) => void;
  clear: () => void;
};

export const useCart = create<State>()(
  persist(
    (set, get) => ({
      lines: [],
      add: (item, qty = 1) => {
        const existing = get().lines.find((l) => l.menuItemId === item.menuItemId);
        if (existing) {
          set({
            lines: get().lines.map((l) =>
              l.menuItemId === item.menuItemId ? { ...l, quantity: l.quantity + qty } : l,
            ),
          });
        } else {
          set({ lines: [...get().lines, { ...item, quantity: qty }] });
        }
      },
      setQty: (menuItemId, qty) => {
        if (qty <= 0) {
          set({ lines: get().lines.filter((l) => l.menuItemId !== menuItemId) });
        } else {
          set({
            lines: get().lines.map((l) =>
              l.menuItemId === menuItemId ? { ...l, quantity: qty } : l,
            ),
          });
        }
      },
      remove: (menuItemId) =>
        set({ lines: get().lines.filter((l) => l.menuItemId !== menuItemId) }),
      clear: () => set({ lines: [] }),
    }),
    { name: "fk_cart_v1" },
  ),
);

export function cartTotalMinor(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + l.priceMinor * l.quantity, 0);
}

export function cartCount(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + l.quantity, 0);
}
