"use client";

import Link from "next/link";
import useSWR from "swr";
import { useCart, cartCount } from "@/store/cart";

const brand = process.env.NEXT_PUBLIC_RESTAURANT_NAME ?? "Family Kitchen";

type MeResp = { user: { userId: string; phone: string; name: string | null; role: "CUSTOMER" | "ADMIN" } | null };
const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function SiteHeader() {
  const lines = useCart((s) => s.lines);
  const count = cartCount(lines);
  const { data } = useSWR<MeResp>("/api/auth/me", fetcher);
  const user = data?.user ?? null;

  return (
    <header className="sticky top-0 z-30 bg-orange-50/90 backdrop-blur border-b border-orange-100">
      <div className="mx-auto max-w-3xl px-4 h-14 flex items-center justify-between gap-2">
        <Link href="/" className="text-lg font-semibold text-brand-700 flex items-center gap-2 truncate">
          <span aria-hidden>🍴</span> <span className="truncate">{brand}</span>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
          {user?.role === "CUSTOMER" && (
            <Link href="/orders" className="btn-ghost text-sm">My orders</Link>
          )}

          <Link href="/cart" className="btn-secondary text-sm relative">
            Cart
            {count > 0 && (
              <span className="ml-1 inline-flex items-center justify-center rounded-full bg-brand-600 text-white text-xs h-5 min-w-5 px-1.5">
                {count}
              </span>
            )}
          </Link>

          {!user && (
            <>
              <Link href="/login" className="btn-ghost text-sm">Sign in</Link>
              <Link
                href="/login?as=admin&next=/admin"
                className="text-xs px-2.5 py-1.5 rounded-lg border border-stone-300 text-stone-600 hover:bg-stone-100 whitespace-nowrap"
              >
                Restaurant login
              </Link>
            </>
          )}

          {user?.role === "CUSTOMER" && (
            <form action="/api/auth/logout" method="post">
              <button className="btn-ghost text-sm" title={user.name ?? user.phone}>Sign out</button>
            </form>
          )}

          {user?.role === "ADMIN" && (
            <Link
              href="/admin"
              className="text-xs px-2.5 py-1.5 rounded-lg bg-stone-900 text-white hover:bg-stone-800 whitespace-nowrap"
            >
              Open kitchen →
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
