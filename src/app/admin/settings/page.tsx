"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";

type Setting = {
  restaurantName: string; acceptingOrders: boolean;
  deliveryFeeMinor: number; minOrderMinor: number; deliveryRadiusKm: number;
  slotWindows: string; slotCutoffMinutes: number; asapPrepMinutes: number; contactPhone: string | null;
};

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function AdminSettingsPage() {
  const { data, mutate } = useSWR<{ setting: Setting }>("/api/admin/settings", fetcher);
  const [draft, setDraft] = useState<Setting | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (data?.setting && !draft) setDraft(data.setting);
  }, [data, draft]);

  if (!draft) return <p className="text-stone-500">Loading…</p>;

  const set = <K extends keyof Setting>(key: K, value: Setting[K]) => setDraft({ ...draft, [key]: value });

  const save = async () => {
    setSaving(true);
    const r = await fetch("/api/admin/settings", {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draft),
    });
    if (r.ok) { setSaved(true); setTimeout(() => setSaved(false), 2000); await mutate(); }
    setSaving(false);
  };

  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">Settings</h1>

      <div className="card p-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-semibold">Accepting orders</h2>
            <p className="text-sm text-stone-600">Toggle off when you're closed or full.</p>
          </div>
          <button onClick={() => set("acceptingOrders", !draft.acceptingOrders)}
            className={`relative h-7 w-12 rounded-full transition ${draft.acceptingOrders ? "bg-emerald-500" : "bg-stone-300"}`}>
            <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white transition ${draft.acceptingOrders ? "left-5" : "left-0.5"}`} />
          </button>
        </div>
      </div>

      <div className="card p-4 grid sm:grid-cols-2 gap-3">
        <Field label="Restaurant name">
          <input className="input" value={draft.restaurantName} onChange={(e) => set("restaurantName", e.target.value)} />
        </Field>
        <Field label="Contact phone (shown to customers)">
          <input className="input" value={draft.contactPhone ?? ""} onChange={(e) => set("contactPhone", e.target.value)} />
        </Field>
        <Field label="Delivery fee (₹)">
          <input className="input" inputMode="numeric" value={draft.deliveryFeeMinor / 100}
            onChange={(e) => set("deliveryFeeMinor", Math.round(Number(e.target.value || "0") * 100))} />
        </Field>
        <Field label="Minimum order (₹)">
          <input className="input" inputMode="numeric" value={draft.minOrderMinor / 100}
            onChange={(e) => set("minOrderMinor", Math.round(Number(e.target.value || "0") * 100))} />
        </Field>
        <Field label="ASAP prep time (minutes)">
          <input className="input" inputMode="numeric" value={draft.asapPrepMinutes}
            onChange={(e) => set("asapPrepMinutes", Number(e.target.value || "0"))} />
        </Field>
        <Field label="Slot order cutoff (minutes before slot)">
          <input className="input" inputMode="numeric" value={draft.slotCutoffMinutes}
            onChange={(e) => set("slotCutoffMinutes", Number(e.target.value || "0"))} />
        </Field>
        <Field label="Delivery radius (km)">
          <input className="input" inputMode="numeric" value={draft.deliveryRadiusKm}
            onChange={(e) => set("deliveryRadiusKm", Number(e.target.value || "0"))} />
        </Field>
        <Field label="Slot windows (comma-separated, e.g. 12:00-13:00,19:00-20:00)" full>
          <input className="input" value={draft.slotWindows} onChange={(e) => set("slotWindows", e.target.value)} />
        </Field>
      </div>

      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={saving} onClick={save}>{saving ? "Saving…" : "Save changes"}</button>
        {saved && <span className="text-sm text-emerald-700">Saved ✓</span>}
      </div>
    </div>
  );
}

function Field({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <div className={full ? "sm:col-span-2" : ""}>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}
