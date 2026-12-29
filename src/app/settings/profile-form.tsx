"use client";

import { useState } from "react";

interface ProfileData {
  legalName: string | null;
  displayName: string | null;
  name: string;
  businessEmail: string | null;
  phone: string | null;
  gstin: string | null;
  billingAddress: string | null;
  state: string | null;
  pinCode: string | null;
  defaultCurrency: string;
  timezone: string;
  financialYearStartMonth: number;
  logoDataUrl: string | null;
}

export function ProfileForm({ initial }: { initial: ProfileData }) {
  const [legalName, setLegalName] = useState(initial.legalName ?? initial.name);
  const [displayName, setDisplayName] = useState(initial.displayName ?? initial.name);
  const [businessEmail, setBusinessEmail] = useState(initial.businessEmail ?? "");
  const [phone, setPhone] = useState(initial.phone ?? "");
  const [gstin, setGstin] = useState(initial.gstin ?? "");
  const [billingAddress, setBillingAddress] = useState(initial.billingAddress ?? "");
  const [state, setState] = useState(initial.state ?? "");
  const [pinCode, setPinCode] = useState(initial.pinCode ?? "");
  const [defaultCurrency, setDefaultCurrency] = useState(initial.defaultCurrency);
  const [timezone, setTimezone] = useState(initial.timezone);
  const [financialYearStartMonth, setFinancialYearStartMonth] = useState(
    initial.financialYearStartMonth
  );
  const [logoDataUrl, setLogoDataUrl] = useState(initial.logoDataUrl ?? "");
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [saving, setSaving] = useState(false);

  function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 512 * 1024) {
      setStatus({ type: "err", msg: "Logo must be smaller than 512 KB" });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setLogoDataUrl(reader.result);
        setStatus(null);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);

    try {
      const res = await fetch("/api/tenant/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          legalName,
          displayName,
          businessEmail,
          phone,
          gstin,
          billingAddress,
          state,
          pinCode,
          defaultCurrency,
          timezone,
          financialYearStartMonth,
          logoDataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: "err", msg: data.error || "Failed to update profile" });
        return;
      }
      setStatus({ type: "ok", msg: "Business profile saved." });
    } catch {
      setStatus({ type: "err", msg: "Network error while saving." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {status && (
        <div
          role="alert"
          className={`rounded-lg border px-4 py-2.5 text-sm ${
            status.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {status.msg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-slate-700">
            Legal business name *
          </label>
          <input
            type="text"
            required
            value={legalName}
            onChange={(e) => setLegalName(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">
            Display name *
          </label>
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">
            Business email
          </label>
          <input
            type="email"
            value={businessEmail}
            onChange={(e) => setBusinessEmail(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">
            Phone number
          </label>
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">
            GSTIN (optional)
          </label>
          <input
            type="text"
            value={gstin}
            onChange={(e) => setGstin(e.target.value.toUpperCase())}
            placeholder="27AABCU9603R1ZM"
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">
            State
          </label>
          <input
            type="text"
            value={state}
            onChange={(e) => setState(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">
            PIN code
          </label>
          <input
            type="text"
            value={pinCode}
            onChange={(e) => setPinCode(e.target.value)}
            placeholder="400001"
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">
            Financial year start month
          </label>
          <select
            value={financialYearStartMonth}
            onChange={(e) => setFinancialYearStartMonth(Number(e.target.value))}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value={4}>April (India default)</option>
            <option value={1}>January</option>
            <option value={7}>July</option>
            <option value={10}>October</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">
            Default currency
          </label>
          <input
            type="text"
            value={defaultCurrency}
            onChange={(e) => setDefaultCurrency(e.target.value.toUpperCase())}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">
            Time zone
          </label>
          <input
            type="text"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700">
          Billing address
        </label>
        <textarea
          rows={3}
          value={billingAddress}
          onChange={(e) => setBillingAddress(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700">
          Business logo (PNG/JPEG/WebP, max 512 KB)
        </label>
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleLogoChange}
          className="mt-1 block text-sm text-slate-600"
        />
        {logoDataUrl && (
          <div className="mt-2 flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoDataUrl}
              alt="Business logo preview"
              className="h-12 w-auto rounded border border-slate-200 bg-white p-1"
            />
            <button
              type="button"
              onClick={() => setLogoDataUrl("")}
              className="text-xs text-red-600 underline"
            >
              Remove logo
            </button>
          </div>
        )}
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save settings"}
        </button>
      </div>
    </form>
  );
}
