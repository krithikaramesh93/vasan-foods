"use client";

import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { rupees } from "@/lib/format";

type Item = {
  id: string; name: string; description: string | null; priceMinor: number;
  category: string | null; emoji: string | null; imageUrl: string | null;
  available: boolean; stockLeft: number | null; position: number;
};
type Day = { id: string; date: string; published: boolean; note: string | null; items: Item[] };

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function MenuBuilderPage() {
  const { data, mutate } = useSWR<{ day: Day }>("/api/admin/menu", fetcher);
  const day = data?.day;

  const [adding, setAdding] = useState(false);

  const togglePublish = async () => {
    if (!day) return;
    await fetch("/api/admin/menu", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dayId: day.id, published: !day.published }),
    });
    await mutate();
  };

  const setNote = async (note: string) => {
    if (!day) return;
    await fetch("/api/admin/menu", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dayId: day.id, note }),
    });
    await mutate();
  };

  const cloneYesterday = async () => {
    if (!day) return;
    const yesterday = new Date(day.date); yesterday.setDate(yesterday.getDate() - 1);
    await fetch("/api/admin/menu", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dayId: day.id, cloneFromDate: yesterday.toISOString() }),
    });
    await mutate();
  };

  if (!day) return <p className="text-stone-500">Loading…</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between">
        <div>
          <h1 className="text-2xl font-bold">Today's menu</h1>
          <p className="text-sm text-stone-500">{new Date(day.date).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary text-sm" onClick={cloneYesterday}>Clone yesterday</button>
          <button className={`btn ${day.published ? "bg-emerald-600 text-white hover:bg-emerald-700" : "bg-stone-800 text-white hover:bg-stone-900"}`} onClick={togglePublish}>
            {day.published ? "✓ Published" : "Publish"}
          </button>
        </div>
      </div>

      <div className="card p-4">
        <label className="label">Note shown to customers (optional)</label>
        <NoteEditor value={day.note ?? ""} onSave={setNote} />
      </div>

      <div className="card p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-stone-50">
            <tr className="text-left text-stone-500">
              <th className="px-3 py-2">Item</th>
              <th className="px-3 py-2">Category</th>
              <th className="px-3 py-2">Price</th>
              <th className="px-3 py-2">Stock</th>
              <th className="px-3 py-2">Available</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {day.items.map((it) => <ItemRow key={it.id} item={it} onChanged={mutate} />)}
            {day.items.length === 0 && (
              <tr><td colSpan={6} className="text-center text-stone-500 py-6">No items yet. Add one below or clone yesterday's menu.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {adding ? (
        <NewItemForm dayId={day.id} onDone={async () => { setAdding(false); await mutate(); }} onCancel={() => setAdding(false)} />
      ) : (
        <button className="btn-primary" onClick={() => setAdding(true)}>+ Add item</button>
      )}
    </div>
  );
}

function NoteEditor({ value, onSave }: { value: string; onSave: (v: string) => Promise<void> }) {
  const [v, setV] = useState(value);
  const [saving, setSaving] = useState(false);
  useEffect(() => setV(value), [value]);
  return (
    <div className="flex gap-2">
      <input className="input" value={v} onChange={(e) => setV(e.target.value)} placeholder="e.g. Festive special today!" />
      <button className="btn-secondary" disabled={saving || v === value} onClick={async () => { setSaving(true); await onSave(v); setSaving(false); }}>Save</button>
    </div>
  );
}

function ItemRow({ item, onChanged }: { item: Item; onChanged: () => Promise<unknown> }) {
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const update = async (data: Partial<Item>) => {
    setBusy(true);
    await fetch(`/api/admin/menu/items/${item.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
    });
    await onChanged(); setBusy(false);
  };
  const remove = async () => {
    if (!confirm(`Delete ${item.name}?`)) return;
    setBusy(true);
    await fetch(`/api/admin/menu/items/${item.id}`, { method: "DELETE" });
    await onChanged(); setBusy(false);
  };
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-uploading the same file later
    if (!file) return;
    setBusy(true); setUploadError(null);
    const fd = new FormData();
    fd.append("file", file);
    const r = await fetch(`/api/admin/menu/items/${item.id}/image`, { method: "POST", body: fd });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      setUploadError(j.error ?? "Upload failed");
    }
    await onChanged(); setBusy(false);
  };
  const removePhoto = async () => {
    if (!confirm("Remove the photo?")) return;
    setBusy(true);
    await fetch(`/api/admin/menu/items/${item.id}/image`, { method: "DELETE" });
    await onChanged(); setBusy(false);
  };

  return (
    <tr className="border-t border-stone-100">
      <td className="px-3 py-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
            title={item.imageUrl ? "Replace photo" : "Upload photo"}
            className="relative w-12 h-12 rounded-xl bg-orange-50 ring-1 ring-stone-200 flex items-center justify-center overflow-hidden hover:ring-brand-400 transition shrink-0"
          >
            {item.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
            ) : (
              <span className="text-xl">{item.emoji ?? "📷"}</span>
            )}
            <span className="absolute inset-0 bg-black/0 hover:bg-black/40 text-white text-xs flex items-center justify-center transition opacity-0 hover:opacity-100">
              {item.imageUrl ? "Change" : "Add"}
            </span>
          </button>
          <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={onFile} />
          <div className="min-w-0">
            <p className="font-medium">{item.name}</p>
            {item.description && <p className="text-xs text-stone-500 truncate max-w-xs">{item.description}</p>}
            {item.imageUrl && (
              <button onClick={removePhoto} disabled={busy} className="text-[11px] text-red-700 hover:underline">Remove photo</button>
            )}
            {uploadError && <p className="text-[11px] text-red-700">{uploadError}</p>}
          </div>
        </div>
      </td>
      <td className="px-3 py-2 text-stone-600">{item.category ?? "—"}</td>
      <td className="px-3 py-2 font-medium">{rupees(item.priceMinor)}</td>
      <td className="px-3 py-2">
        <input type="number" className="input py-1 w-20 text-sm" placeholder="∞" defaultValue={item.stockLeft ?? ""}
          onBlur={(e) => {
            const v = e.target.value === "" ? null : Number(e.target.value);
            if (v !== item.stockLeft) update({ stockLeft: v });
          }} />
      </td>
      <td className="px-3 py-2">
        <button onClick={() => update({ available: !item.available })} disabled={busy}
          className={`relative h-6 w-11 rounded-full transition ${item.available ? "bg-emerald-500" : "bg-stone-300"}`}>
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${item.available ? "left-5" : "left-0.5"}`} />
        </button>
      </td>
      <td className="px-3 py-2 text-right">
        <button className="btn-ghost text-xs text-red-700" onClick={remove} disabled={busy}>Delete</button>
      </td>
    </tr>
  );
}

function NewItemForm({ dayId, onDone, onCancel }: { dayId: string; onDone: () => void; onCancel: () => void }) {
  const [form, setForm] = useState({ name: "", description: "", priceRupees: "", category: "", emoji: "", stockLeft: "" });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    await fetch("/api/admin/menu/items", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        menuDayId: dayId,
        name: form.name,
        description: form.description,
        priceMinor: Math.round(Number(form.priceRupees || "0") * 100),
        category: form.category,
        emoji: form.emoji,
        stockLeft: form.stockLeft === "" ? null : Number(form.stockLeft),
      }),
    });
    setBusy(false); onDone();
  };
  return (
    <div className="card p-4 grid md:grid-cols-2 gap-2">
      <input className="input" placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      <input className="input" placeholder="Category (Mains, Sides, Drinks…)" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
      <input className="input md:col-span-2" placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      <input className="input" placeholder="Price (₹)" inputMode="decimal" value={form.priceRupees} onChange={(e) => setForm({ ...form, priceRupees: e.target.value })} />
      <input className="input" placeholder="Emoji (optional)" value={form.emoji} onChange={(e) => setForm({ ...form, emoji: e.target.value })} />
      <input className="input" placeholder="Stock left (blank = unlimited)" inputMode="numeric" value={form.stockLeft} onChange={(e) => setForm({ ...form, stockLeft: e.target.value })} />
      <div className="md:col-span-2 flex gap-2">
        <button className="btn-primary flex-1" disabled={busy || !form.name.trim() || !form.priceRupees} onClick={save}>Save item</button>
        <button className="btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
