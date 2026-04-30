"use client";

import Link from "next/link";
import { useCart, cartCount } from "@/store/cart";

const brand = process.env.NEXT_PUBLIC_RESTAURANT_NAME ?? "Family Kitchen";

export default function SiteHeader() {
  const lines = useCart((s) => s.lines);
  const count = cartCount(lines);

  return (
    <header className="sticky top-0 z-30 bg-orange-50/90 backdrop-blur border-b border-orange-100">
      <div className="mx-auto max-w-3xl px-4 h-14 flex items-center justify-between">
        <Link href="/" className="text-lg font-semibold text-brand-700">
          🍴 {brand}
        </Link>
        <nav className="flex items-center gap-2">
          <Link href="/orders" className="btn-ghost text-sm">My orders</Link>
          <Link href="/cart" className="btn-secondary text-sm relative">
            Cart
            {count > 0 && (
              <span className="ml-1 inline-flex items-center justify-center rounded-full bg-brand-600 text-white text-xs h-5 min-w-5 px-1.5">
                {count}
              </span>
            )}
          </Link>
        </nav>
      </div>
    </header>
  );
}
