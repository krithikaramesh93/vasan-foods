"use client";

import useSWR from "swr";
import SiteHeader from "@/components/SiteHeader";
import MenuItemCard from "@/components/MenuItemCard";
import CartFooter from "@/components/CartFooter";

type MenuItem = {
  id: string; name: string; description: string | null; priceMinor: number;
  emoji: string | null; imageUrl: string | null;
  category: string | null; available: boolean; stockLeft: number | null;
};
type MenuResponse = {
  accepting: boolean;
  minOrderMinor: number;
  asapPrepMinutes: number;
  contactPhone: string | null;
  day: { id: string; date: string; note: string | null; items: MenuItem[] } | null;
};

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function HomePage() {
  const { data, error, isLoading } = useSWR<MenuResponse>("/api/menu/today", fetcher, {
    refreshInterval: 30_000, // refresh menu in case of sold-out updates
  });

  return (
    <main className="min-h-dvh pb-28">
      <SiteHeader />
      <div className="mx-auto max-w-3xl px-4 pt-4">
        {error && (
          <div className="card p-4 text-red-700 bg-red-50 border-red-100">
            Couldn't load the menu. Please refresh.
          </div>
        )}
        {isLoading && <SkeletonMenu />}
        {data && !data.accepting && (
          <div className="card p-4 mb-4 bg-amber-50 border-amber-100 text-amber-900">
            We're not accepting orders right now. Please check back later.
          </div>
        )}
        {data && !data.day && (
          <div className="card p-6 mb-4 text-center">
            <div className="text-4xl mb-2">🌙</div>
            <h2 className="font-semibold text-lg">Today's menu isn't published yet</h2>
            <p className="text-stone-600 text-sm mt-1">Please check back in a little while.</p>
            {data.contactPhone && (
              <a className="btn-secondary mt-4 text-sm" href={`tel:${data.contactPhone}`}>Call us: {data.contactPhone}</a>
            )}
          </div>
        )}
        {data?.day && (
          <>
            <div className="mb-3">
              <h1 className="text-2xl font-bold">Today's menu</h1>
              <p className="text-sm text-stone-600">
                {new Date(data.day.date).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
                {" · "}ASAP orders ready in ~{data.asapPrepMinutes} min
              </p>
              {data.day.note && (
                <p className="mt-2 text-sm text-brand-700 bg-brand-50 border border-brand-100 rounded-xl px-3 py-2">{data.day.note}</p>
              )}
            </div>
            <Categorized items={data.day.items} />
          </>
        )}
      </div>
      <CartFooter />
    </main>
  );
}

function Categorized({ items }: { items: MenuItem[] }) {
  const groups = items.reduce<Record<string, MenuItem[]>>((acc, item) => {
    const key = item.category ?? "Menu";
    (acc[key] ||= []).push(item);
    return acc;
  }, {});
  const order = Object.keys(groups);
  return (
    <div className="space-y-6">
      {order.map((cat) => (
        <section key={cat}>
          <h2 className="text-xs uppercase tracking-wider font-semibold text-stone-500 mb-2">{cat}</h2>
          <div className="grid gap-2">
            {groups[cat].map((item) => <MenuItemCard key={item.id} item={item} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

function SkeletonMenu() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="card p-4 flex gap-3">
          <div className="w-12 h-12 rounded-xl bg-stone-100 animate-pulse" />
          <div className="flex-1 space-y-2">
            <div className="h-4 bg-stone-100 rounded animate-pulse w-2/3" />
            <div className="h-3 bg-stone-100 rounded animate-pulse w-full" />
            <div className="h-3 bg-stone-100 rounded animate-pulse w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}
