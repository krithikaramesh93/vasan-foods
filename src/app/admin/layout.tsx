import Link from "next/link";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 bg-stone-900 text-white">
        <div className="mx-auto max-w-6xl px-4 h-14 flex items-center justify-between">
          <Link href="/admin" className="font-semibold">🍴 Kitchen</Link>
          <nav className="flex items-center gap-1 text-sm">
            <Link href="/admin" className="px-3 py-1.5 rounded-lg hover:bg-white/10">Orders</Link>
            <Link href="/admin/menu" className="px-3 py-1.5 rounded-lg hover:bg-white/10">Today's menu</Link>
            <Link href="/admin/settings" className="px-3 py-1.5 rounded-lg hover:bg-white/10">Settings</Link>
            <form action="/api/auth/logout" method="post" className="ml-2">
              <button className="px-3 py-1.5 rounded-lg hover:bg-white/10" type="submit" formMethod="post">Sign out</button>
            </form>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-4">{children}</main>
    </div>
  );
}
