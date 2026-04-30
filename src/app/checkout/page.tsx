"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import SiteHeader from "@/components/SiteHeader";
import { useCart, cartTotalMinor } from "@/store/cart";
import { rupees } from "@/lib/format";

type Address = {
  id: string; label: string | null; line1: string; line2: string | null;
  landmark: string | null; pincode: string | null; city: string | null; isDefault: boolean;
};
type SettingsLike = {
  deliveryFeeMinor: number; minOrderMinor: number; asapPrepMinutes: number;
  slotWindows: string[]; slotCutoffMinutes: number;
};
type MeResp = { user: { userId: string; phone: string; name: string | null } | null };

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function CheckoutPage() {
  const router = useRouter();
  const { lines, clear } = useCart();
  const subtotal = useMemo(() => cartTotalMinor(lines), [lines]);

  const { data: me } = useSWR<MeResp>("/api/auth/me", fetcher);
  const { data: addrResp, mutate: refetchAddrs } = useSWR<{ addresses: Address[] }>(
    me?.user ? "/api/addresses" : null, fetcher,
  );
  const { data: menu } = useSWR<{ deliveryFeeMinor: number; minOrderMinor: number; asapPrepMinutes: number; slotWindows: string[]; slotCutoffMinutes: number; }>(
    "/api/menu/today", fetcher,
  );

  const [fulfillment, setFulfillment] = useState<"DELIVERY" | "PICKUP">("DELIVERY");
  const [slotKind, setSlotKind] = useState<"ASAP" | "SCHEDULED">("ASAP");
  const [slotChoice, setSlotChoice] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "RAZORPAY">("COD");
  const [addressId, setAddressId] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Default to the user's default address
  useEffect(() => {
    if (!addressId && addrResp?.addresses.length) {
      const def = addrResp.addresses.find((a) => a.isDefault) ?? addrResp.addresses[0];
      setAddressId(def.id);
    }
  }, [addrResp, addressId]);

  // If not signed in, push to /login with redirect back
  useEffect(() => {
    if (me && me.user === null) router.push("/login?next=/checkout");
  }, [me, router]);

  const fee = fulfillment === "DELIVERY" ? (menu?.deliveryFeeMinor ?? 0) : 0;
  const total = subtotal + fee;
  const minOrder = menu?.minOrderMinor ?? 0;
  const belowMin = subtotal < minOrder;

  const placeOrder = async () => {
    setBusy(true); setError(null);
    try {
      const r = await fetch("/api/orders", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fulfillment,
          slotKind,
          scheduledFor: slotKind === "SCHEDULED" ? slotToDate(slotChoice) : null,
          paymentMethod,
          addressId: fulfillment === "DELIVERY" ? addressId : undefined,
          notes,
          lines: lines.map((l) => ({ menuItemId: l.menuItemId, quantity: l.quantity })),
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Failed to place order");

      if (paymentMethod === "RAZORPAY") {
        if (j.payment?.fake) {
          // Dev mode: skip real checkout, mark paid directly.
          await fetch("/api/payments/razorpay/verify", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId: j.order.id }),
          });
        } else {
          await launchRazorpay(j.order, j.payment, me?.user);
        }
      }
      clear();
      router.push(`/orders/${j.order.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  if (lines.length === 0) {
    return (
      <main className="min-h-dvh">
        <SiteHeader />
        <div className="mx-auto max-w-3xl px-4 pt-10 text-center">
          <p className="text-stone-600">Your cart is empty.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-dvh pb-32">
      <SiteHeader />
      <div className="mx-auto max-w-3xl px-4 pt-4 space-y-4">
        <h1 className="text-2xl font-bold">Checkout</h1>

        {/* Fulfillment */}
        <section className="card p-4">
          <h2 className="font-semibold mb-2">How would you like it?</h2>
          <div className="grid grid-cols-2 gap-2">
            <Choice active={fulfillment === "DELIVERY"} onClick={() => setFulfillment("DELIVERY")} icon="🛵" label="Delivery" sub={`+ ${rupees(menu?.deliveryFeeMinor ?? 0)}`} />
            <Choice active={fulfillment === "PICKUP"} onClick={() => setFulfillment("PICKUP")} icon="🏪" label="Pickup" sub="No fee" />
          </div>
        </section>

        {/* Address (only for delivery) */}
        {fulfillment === "DELIVERY" && (
          <section className="card p-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-semibold">Delivery address</h2>
              <button className="btn-ghost text-sm" onClick={() => setShowAddrForm((v) => !v)}>
                {showAddrForm ? "Cancel" : addrResp?.addresses.length ? "+ Add new" : "+ Add address"}
              </button>
            </div>
            <div className="space-y-2">
              {addrResp?.addresses.map((a) => (
                <label key={a.id} className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer ${addressId === a.id ? "border-brand-500 bg-brand-50" : "border-stone-200"}`}>
                  <input type="radio" className="mt-1" checked={addressId === a.id} onChange={() => setAddressId(a.id)} />
                  <div>
                    {a.label && <p className="font-medium">{a.label}</p>}
                    <p className="text-sm text-stone-700">{a.line1}{a.line2 ? `, ${a.line2}` : ""}</p>
                    <p className="text-xs text-stone-500">{[a.landmark, a.city, a.pincode].filter(Boolean).join(" · ")}</p>
                  </div>
                </label>
              ))}
              {showAddrForm || addrResp?.addresses.length === 0 ? (
                <AddressForm onSaved={async () => { await refetchAddrs(); setShowAddrForm(false); }} />
              ) : null}
            </div>
          </section>
        )}

        {/* Time */}
        <section className="card p-4">
          <h2 className="font-semibold mb-2">When?</h2>
          <div className="grid grid-cols-2 gap-2">
            <Choice active={slotKind === "ASAP"} onClick={() => setSlotKind("ASAP")} icon="⚡" label="ASAP" sub={`Ready in ~${menu?.asapPrepMinutes ?? 30} min`} />
            <Choice active={slotKind === "SCHEDULED"} onClick={() => setSlotKind("SCHEDULED")} icon="🗓️" label="Schedule" sub="Pick a time" />
          </div>
          {slotKind === "SCHEDULED" && (
            <div className="mt-3">
              <label className="label">Slot</label>
              <select className="input" value={slotChoice} onChange={(e) => setSlotChoice(e.target.value)}>
                <option value="">Pick a slot…</option>
                {(menu?.slotWindows ?? []).map((w) => (
                  <option key={w} value={w}>Today, {w}</option>
                ))}
              </select>
            </div>
          )}
        </section>

        {/* Payment */}
        <section className="card p-4">
          <h2 className="font-semibold mb-2">Payment</h2>
          <div className="grid grid-cols-2 gap-2">
            <Choice active={paymentMethod === "COD"} onClick={() => setPaymentMethod("COD")} icon="💵" label={fulfillment === "DELIVERY" ? "Cash on delivery" : "Pay on pickup"} sub="Pay in person" />
            <Choice active={paymentMethod === "RAZORPAY"} onClick={() => setPaymentMethod("RAZORPAY")} icon="📲" label="UPI / Card" sub="Razorpay" />
          </div>
        </section>

        {/* Notes */}
        <section className="card p-4">
          <label className="label">Notes for the kitchen <span className="text-stone-400 font-normal">(optional)</span></label>
          <textarea className="input" rows={2} placeholder="e.g. less spicy, extra chutney" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </section>

        {/* Summary */}
        <section className="card p-4">
          <h2 className="font-semibold mb-2">Order summary</h2>
          <ul className="text-sm divide-y divide-stone-100">
            {lines.map((l) => (
              <li key={l.menuItemId} className="flex justify-between py-1.5">
                <span>{l.quantity} × {l.name}</span>
                <span>{rupees(l.priceMinor * l.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-2 pt-2 border-t border-stone-200 text-sm space-y-1">
            <Row label="Subtotal" value={rupees(subtotal)} />
            <Row label={fulfillment === "DELIVERY" ? "Delivery fee" : "Pickup"} value={rupees(fee)} />
            <Row label="Total" value={rupees(total)} bold />
          </div>
          {belowMin && (
            <p className="text-sm text-amber-700 mt-2">Minimum order is {rupees(minOrder)}. Add {rupees(minOrder - subtotal)} more.</p>
          )}
        </section>

        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>

      <div className="fixed bottom-0 inset-x-0 px-4 pb-4 bg-gradient-to-t from-orange-50 via-orange-50/90 pt-3">
        <div className="mx-auto max-w-3xl">
          <button
            className="btn-primary w-full text-base"
            disabled={busy || belowMin || (fulfillment === "DELIVERY" && !addressId) || (slotKind === "SCHEDULED" && !slotChoice)}
            onClick={placeOrder}
          >
            {busy ? "Placing…" : `Place order · ${rupees(total)}`}
          </button>
        </div>
      </div>
    </main>
  );
}

function slotToDate(slot: string): string {
  // "12:00-13:00" -> today's date with start time set.
  const [start] = slot.split("-");
  const [h, m] = start.split(":").map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

function Choice({ active, onClick, icon, label, sub }: { active: boolean; onClick: () => void; icon: string; label: string; sub: string }) {
  return (
    <button onClick={onClick} className={`p-3 rounded-xl border text-left ${active ? "border-brand-500 bg-brand-50" : "border-stone-200 bg-white"}`}>
      <div className="text-xl">{icon}</div>
      <div className="font-medium">{label}</div>
      <div className="text-xs text-stone-600">{sub}</div>
    </button>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between ${bold ? "font-semibold text-base" : ""}`}>
      <span>{label}</span><span>{value}</span>
    </div>
  );
}

function AddressForm({ onSaved }: { onSaved: () => void }) {
  const [form, setForm] = useState({ label: "", line1: "", line2: "", landmark: "", pincode: "", city: "", isDefault: true });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true); setError(null);
    try {
      const r = await fetch("/api/addresses", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Failed to save");
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally { setBusy(false); }
  };

  return (
    <div className="border border-dashed border-stone-300 rounded-xl p-3 space-y-2">
      <input className="input" placeholder="Label (Home / Office)" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
      <input className="input" placeholder="House / flat / building *" value={form.line1} onChange={(e) => setForm({ ...form, line1: e.target.value })} />
      <input className="input" placeholder="Street, area" value={form.line2} onChange={(e) => setForm({ ...form, line2: e.target.value })} />
      <input className="input" placeholder="Landmark" value={form.landmark} onChange={(e) => setForm({ ...form, landmark: e.target.value })} />
      <div className="grid grid-cols-2 gap-2">
        <input className="input" placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
        <input className="input" placeholder="Pincode" inputMode="numeric" value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} />
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button className="btn-primary w-full text-sm" disabled={busy || !form.line1.trim()} onClick={save}>
        {busy ? "Saving…" : "Save address"}
      </button>
    </div>
  );
}

// Razorpay Checkout launcher (real mode).
async function launchRazorpay(order: { id: string; totalMinor: number }, payment: { rzpOrderId: string; amountMinor: number }, user: { name: string | null; phone: string } | null | undefined) {
  await loadScript("https://checkout.razorpay.com/v1/checkout.js");
  const w = window as unknown as { Razorpay: new (opts: Record<string, unknown>) => { open: () => void } };
  return new Promise<void>((resolve, reject) => {
    const rzp = new w.Razorpay({
      key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      amount: payment.amountMinor,
      currency: "INR",
      name: process.env.NEXT_PUBLIC_RESTAURANT_NAME ?? "Family Kitchen",
      order_id: payment.rzpOrderId,
      prefill: { contact: user?.phone, name: user?.name ?? undefined },
      handler: async (resp: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => {
        const r = await fetch("/api/payments/razorpay/verify", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId: order.id,
            rzpOrderId: resp.razorpay_order_id,
            rzpPaymentId: resp.razorpay_payment_id,
            rzpSignature: resp.razorpay_signature,
          }),
        });
        if (!r.ok) reject(new Error("Verification failed"));
        else resolve();
      },
      modal: { ondismiss: () => reject(new Error("Payment cancelled")) },
    });
    rzp.open();
  });
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement("script");
    s.src = src; s.onload = () => resolve(); s.onerror = () => reject(new Error("Script load failed"));
    document.body.appendChild(s);
  });
}
