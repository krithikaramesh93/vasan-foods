"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS: { href: string; label: string; emoji: string }[] = [
  { href: "/admin",             label: "Orders",       emoji: "📋" },
  { href: "/admin/dish-totals", label: "Dish totals",  emoji: "🍲" },
  { href: "/admin/menu",        label: "Today's menu", emoji: "🗒️" },
  { href: "/admin/analytics",   label: "Analytics",    emoji: "📊" },
  { href: "/admin/settings",    label: "Settings",     emoji: "⚙️" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 bg-stone-900 text-white">
        <div className="mx-auto max-w-6xl px-4 h-14 flex items-center justify-between">
          <Link href="/admin" className="font-semibold flex items-center gap-2">
            <span aria-hidden>🍴</span> Kitchen
          </Link>
          <nav className="flex items-center gap-1 text-sm overflow-x-auto">
            {TABS.map((t) => {
              const active = t.href === "/admin" ? pathname === "/admin" : pathname?.startsWith(t.href);
              return (
                <Link
                  key={t.href}
                  href={t.href}
                  className={`px-3 py-1.5 rounded-lg whitespace-nowrap ${active ? "bg-white/15 text-white" : "text-white/80 hover:bg-white/10"}`}
                >
                  <span className="mr-1" aria-hidden>{t.emoji}</span>
                  {t.label}
                </Link>
              );
            })}
            <form action="/api/auth/logout" method="post" className="ml-2">
              <button className="px-3 py-1.5 rounded-lg hover:bg-white/10" type="submit">Sign out</button>
            </form>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-4">{children}</main>
    </div>
  );
}
