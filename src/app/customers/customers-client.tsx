"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CUSTOMER_STATUS_VALUES,
  CUSTOMER_TYPE_VALUES,
} from "@/modules/customers/customer.schemas";

interface CustomerRow {
  id: string;
  customerCode: string;
  name: string;
  customerType: string;
  status: string;
  phone: string | null;
  email: string | null;
  gstin: string | null;
  assignedSalesperson: { id: string; name: string } | null;
}

interface DuplicateCandidate {
  id: string;
  customerCode: string;
  name: string;
  gstin: string | null;
  phone: string | null;
}

export function CustomersClient({
  initialItems,
  initialTotal,
  canCreate,
}: {
  initialItems: CustomerRow[];
  initialTotal: number;
  canCreate: boolean;
}) {
  const [items, setItems] = useState<CustomerRow[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  // Create form state
  const [name, setName] = useState("");
  const [customerCode, setCustomerCode] = useState("");
  const [customerType, setCustomerType] = useState("RETAILER");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [gstin, setGstin] = useState("");
  const [pan, setPan] = useState("");
  const [primaryContactName, setPrimaryContactName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [duplicates, setDuplicates] = useState<DuplicateCandidate[]>([]);
  const [saving, setSaving] = useState(false);

  async function fetchCustomers(q = search, t = typeFilter, s = statusFilter) {
    const params = new URLSearchParams();
    if (q) params.set("search", q);
    if (t) params.set("type", t);
    if (s) params.set("status", s);
    const res = await fetch(`/api/customers?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setItems(data.items);
      setTotal(data.total);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setDuplicates([]);
    setSaving(true);

    try {
      const res = await fetch("/api/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          customerCode,
          customerType,
          phone,
          email,
          gstin,
          pan,
          primaryContactName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to create customer");
        return;
      }

      if (data.duplicateWarnings?.length > 0) {
        setDuplicates(data.duplicateWarnings);
      }

      setName("");
      setCustomerCode("");
      setPhone("");
      setEmail("");
      setGstin("");
      setPan("");
      setPrimaryContactName("");
      setShowCreate(false);
      await fetchCustomers();
    } catch {
      setError("Network error while creating customer.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Customers ({total})
          </h2>
          <p className="text-sm text-slate-600">
            Manage wholesale accounts, contacts, and addresses.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/customers/export?format=csv"
            download="customers-export.csv"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Export CSV
          </a>
          <a
            href="/api/customers/export?format=xlsx"
            download="customers-export.xlsx"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Export XLSX
          </a>
          <Link
            href="/customers/import"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Import
          </Link>
          {canCreate && (
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              {showCreate ? "Close form" : "Add customer"}
            </button>
          )}
        </div>
      </div>

      {duplicates.length > 0 && (
        <div
          role="alert"
          className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <p className="font-medium">
            Customer saved, but possible duplicate(s) were detected:
          </p>
          <ul className="mt-1 list-disc pl-5 text-xs">
            {duplicates.map((d) => (
              <li key={d.id}>
                <Link href={`/customers/${d.id}`} className="underline">
                  {d.name} ({d.customerCode})
                </Link>
                {d.gstin ? ` — GSTIN: ${d.gstin}` : ""}
                {d.phone ? ` — Phone: ${d.phone}` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
        >
          <h3 className="text-base font-semibold text-slate-900">
            New customer
          </h3>
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <input
              type="text"
              required
              placeholder="Business / Customer name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Code (auto if blank)"
              value={customerCode}
              onChange={(e) => setCustomerCode(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={customerType}
              onChange={(e) => setCustomerType(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {CUSTOMER_TYPE_VALUES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Primary contact person"
              value={primaryContactName}
              onChange={(e) => setPrimaryContactName(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Phone number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="GSTIN (optional)"
              value={gstin}
              onChange={(e) => setGstin(e.target.value.toUpperCase())}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
            />
            <input
              type="text"
              placeholder="PAN (optional)"
              value={pan}
              onChange={(e) => setPan(e.target.value.toUpperCase())}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save customer"}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <input
          type="search"
          placeholder="Search name, code, phone, email, GSTIN..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            fetchCustomers(e.target.value, typeFilter, statusFilter);
          }}
          className="flex-1 min-w-[220px] rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
        />
        <select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            fetchCustomers(search, e.target.value, statusFilter);
          }}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
        >
          <option value="">All types</option>
          {CUSTOMER_TYPE_VALUES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            fetchCustomers(search, typeFilter, e.target.value);
          }}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
        >
          <option value="">All statuses</option>
          {CUSTOMER_STATUS_VALUES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600">
            No customers found. Add your first wholesale customer to get started.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Code</th>
                  <th className="px-6 py-3">Business</th>
                  <th className="px-6 py-3">Type</th>
                  <th className="px-6 py-3">Phone / Email</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-6 py-3 font-mono text-xs text-slate-700">
                      {c.customerCode}
                    </td>
                    <td className="px-6 py-3 font-medium text-slate-900">
                      <Link
                        href={`/customers/${c.id}`}
                        className="hover:underline"
                      >
                        {c.name}
                      </Link>
                    </td>
                    <td className="px-6 py-3 text-xs text-slate-600">
                      {c.customerType}
                    </td>
                    <td className="px-6 py-3 text-xs text-slate-600">
                      <div>{c.phone || "—"}</div>
                      <div className="text-slate-400">{c.email || ""}</div>
                    </td>
                    <td className="px-6 py-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {c.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
