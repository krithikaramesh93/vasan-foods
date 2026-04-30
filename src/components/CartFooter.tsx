"use client";

import Link from "next/link";
import { useCart, cartCount, cartTotalMinor } from "@/store/cart";
import { rupees } from "@/lib/format";

export default function CartFooter() {
  const lines = useCart((s) => s.lines);
  const count = cartCount(lines);
  if (count === 0) return null;
  const total = cartTotalMinor(lines);

  return (
    <div className="fixed bottom-0 inset-x-0 z-30 px-4 pb-4 pointer-events-none">
      <div className="mx-auto max-w-3xl pointer-events-auto">
        <Link
          href="/cart"
          className="flex items-center justify-between gap-3 rounded-2xl bg-brand-600 text-white px-4 py-3.5 shadow-lg shadow-orange-500/30"
        >
          <span className="inline-flex items-center justify-center rounded-full bg-white/20 h-7 min-w-7 px-2 text-sm font-semibold">
            {count}
          </span>
          <span className="font-semibold">View cart · {rupees(total)}</span>
          <span aria-hidden>→</span>
        </Link>
      </div>
    </div>
  );
}
