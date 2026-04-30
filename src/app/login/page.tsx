"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/";
  const as = params.get("as");

  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [stage, setStage] = useState<"phone" | "code">("phone");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendOtp = async () => {
    setError(null); setBusy(true);
    try {
      const r = await fetch("/api/auth/otp/request", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Failed to send OTP");
      setStage("code");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to send OTP");
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setError(null); setBusy(true);
    try {
      const r = await fetch("/api/auth/otp/verify", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code, name }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Failed to verify");
      router.push(next);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to verify");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-dvh flex items-center justify-center px-4">
      <div className="card w-full max-w-md p-6">
        <div className="text-3xl mb-2">🍴</div>
        <h1 className="text-xl font-bold">
          {as === "admin" ? "Sign in as owner" : as === "delivery" ? "Sign in as delivery" : "Sign in"}
        </h1>
        <p className="text-sm text-stone-600 mt-1">
          We'll send a one-time code to your mobile number.
        </p>

        {stage === "phone" ? (
          <div className="mt-5 space-y-3">
            <div>
              <label className="label">Mobile number</label>
              <div className="flex">
                <span className="inline-flex items-center px-3 rounded-l-xl border border-r-0 border-stone-200 bg-stone-50 text-stone-600">+91</span>
                <input
                  className="input rounded-l-none"
                  inputMode="numeric"
                  autoFocus
                  placeholder="10-digit number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D+/g, "").slice(0, 10))}
                />
              </div>
            </div>
            <div>
              <label className="label">Your name <span className="text-stone-400 font-normal">(optional)</span></label>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="So we know who to greet" />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button className="btn-primary w-full" disabled={busy || phone.length !== 10} onClick={sendOtp}>
              {busy ? "Sending…" : "Send code"}
            </button>
            <p className="text-xs text-stone-500 text-center">
              Dev tip: any 6-digit code works (try <span className="font-mono">123456</span>).
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            <div>
              <label className="label">Enter the 6-digit code sent to +91 {phone}</label>
              <input
                className="input text-center text-2xl tracking-[0.5em] font-mono"
                inputMode="numeric"
                autoFocus
                placeholder="••••••"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D+/g, "").slice(0, 6))}
              />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button className="btn-primary w-full" disabled={busy || code.length !== 6} onClick={verify}>
              {busy ? "Verifying…" : "Verify & continue"}
            </button>
            <button className="btn-ghost w-full text-sm" onClick={() => setStage("phone")}>Use a different number</button>
          </div>
        )}
      </div>
    </main>
  );
}
