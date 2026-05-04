"use client";

import { useCart } from "@/store/cart";
import { rupees } from "@/lib/format";

type Props = {
  item: {
    id: string;
    name: string;
    description?: string | null;
    priceMinor: number;
    emoji?: string | null;
    imageUrl?: string | null;
    available: boolean;
    stockLeft?: number | null;
  };
};

export default function MenuItemCard({ item }: Props) {
  const lines = useCart((s) => s.lines);
  const add = useCart((s) => s.add);
  const setQty = useCart((s) => s.setQty);
  const line = lines.find((l) => l.menuItemId === item.id);
  const qty = line?.quantity ?? 0;

  const soldOut = !item.available || (item.stockLeft !== null && item.stockLeft !== undefined && item.stockLeft <= 0);
  const lowStock = item.stockLeft !== null && item.stockLeft !== undefined && item.stockLeft > 0 && item.stockLeft <= 5;

  return (
    <div className={`card p-4 flex gap-3 ${soldOut ? "opacity-60" : ""}`}>
      <div className="shrink-0 w-16 h-16 rounded-xl overflow-hidden bg-orange-100 flex items-center justify-center ring-1 ring-orange-100">
        {item.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" loading="lazy" />
        ) : (
          <span className="text-3xl leading-none">{item.emoji ?? "🍽️"}</span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-semibold truncate">{item.name}</h3>
          <span className="font-semibold text-stone-900 shrink-0">{rupees(item.priceMinor)}</span>
        </div>
        {item.description && (
          <p className="text-sm text-stone-600 mt-0.5 line-clamp-2">{item.description}</p>
        )}
        <div className="mt-3 flex items-center gap-2">
          {soldOut ? (
            <span className="chip bg-stone-200 text-stone-700">Sold out</span>
          ) : qty === 0 ? (
            <button
              className="btn-primary text-sm"
              onClick={() => add({ menuItemId: item.id, name: item.name, priceMinor: item.priceMinor, emoji: item.emoji })}
            >
              Add
            </button>
          ) : (
            <div className="inline-flex items-center rounded-xl border border-brand-200 bg-brand-50">
              <button className="px-3 py-1.5 text-brand-700 font-bold" onClick={() => setQty(item.id, qty - 1)} aria-label="decrease">−</button>
              <span className="px-2 min-w-8 text-center font-semibold">{qty}</span>
              <button className="px-3 py-1.5 text-brand-700 font-bold" onClick={() => setQty(item.id, qty + 1)} aria-label="increase">+</button>
            </div>
          )}
          {lowStock && !soldOut && (
            <span className="chip bg-amber-100 text-amber-800">Only {item.stockLeft} left</span>
          )}
        </div>
      </div>
    </div>
  );
}
