"use client";

import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { useCart, cartTotalMinor } from "@/store/cart";
import { rupees } from "@/lib/format";

export default function CartPage() {
  const lines = useCart((s) => s.lines);
  const setQty = useCart((s) => s.setQty);
  const total = cartTotalMinor(lines);

  return (
    <main className="min-h-dvh pb-28">
      <SiteHeader />
      <div className="mx-auto max-w-3xl px-4 pt-4">
        <h1 className="text-2xl font-bold mb-3">Your cart</h1>

        {lines.length === 0 ? (
          <div className="card p-6 text-center">
            <div className="text-4xl mb-2">🛒</div>
            <p className="text-stone-600">Your cart is empty.</p>
            <Link href="/" className="btn-primary mt-4">Browse menu</Link>
          </div>
        ) : (
          <div className="space-y-2">
            {lines.map((l) => (
              <div key={l.menuItemId} className="card p-3 flex items-center gap-3">
                <div className="text-2xl w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center">{l.emoji ?? "🍽️"}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between gap-2">
                    <p className="font-medium truncate">{l.name}</p>
                    <p className="font-semibold">{rupees(l.priceMinor * l.quantity)}</p>
                  </div>
                  <p className="text-xs text-stone-500">{rupees(l.priceMinor)} each</p>
                </div>
                <div className="inline-flex items-center rounded-xl border border-stone-200">
                  <button className="px-3 py-1.5 text-stone-700 font-bold" onClick={() => setQty(l.menuItemId, l.quantity - 1)} aria-label="decrease">−</button>
                  <span className="px-2 min-w-8 text-center font-semibold">{l.quantity}</span>
                  <button className="px-3 py-1.5 text-stone-700 font-bold" onClick={() => setQty(l.menuItemId, l.quantity + 1)} aria-label="increase">+</button>
                </div>
              </div>
            ))}

            <div className="card p-4 mt-4 flex items-center justify-between">
              <span className="text-stone-700">Subtotal</span>
              <span className="text-lg font-semibold">{rupees(total)}</span>
            </div>

            <Link href="/checkout" className="btn-primary w-full mt-3">Continue to checkout →</Link>
          </div>
        )}
      </div>
    </main>
  );
}
