"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface QuotationRow {
  id: string;
  quotationNumber: string;
  status: string;
  currency: string;
  grandTotal: string;
  customer: { id: string; name: string; customerCode: string };
}

interface CustomerOption {
  id: string;
  name: string;
  customerCode: string;
}

interface ProductOption {
  id: string;
  sku: string;
  name: string;
  baseSellingPrice: string;
  taxRate: string;
}

export function QuotationsClient({
  initialItems,
  customers,
  products,
  canCreate,
}: {
  initialItems: QuotationRow[];
  customers: CustomerOption[];
  products: ProductOption[];
  canCreate: boolean;
}) {
  const router = useRouter();
  const [items] = useState<QuotationRow[]>(initialItems);
  const [showCreate, setShowCreate] = useState(false);
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [lines, setLines] = useState<
    Array<{ productId: string; quantity: number; discountPercent: number }>
  >([{ productId: products[0]?.id ?? "", quantity: 1, discountPercent: 0 }]);
  const [docDiscountPercent, setDocDiscountPercent] = useState(0);
  const [customerNotes, setCustomerNotes] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function addLine() {
    setLines((prev) => [
      ...prev,
      { productId: products[0]?.id ?? "", quantity: 1, discountPercent: 0 },
    ]);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/quotations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId,
          documentDiscount:
            docDiscountPercent > 0
              ? { type: "PERCENT", value: docDiscountPercent }
              : { type: "NONE", value: 0 },
          customerNotes,
          internalNotes,
          lines: lines.map((l) => ({
            productId: l.productId,
            quantity: l.quantity,
            discount:
              l.discountPercent > 0
                ? { type: "PERCENT", value: l.discountPercent }
                : { type: "NONE", value: 0 },
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to create quotation");
        return;
      }
      router.push(`/quotations/${data.quotation.id}`);
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Quotations ({items.length})
          </h2>
          <p className="text-sm text-slate-600">
            Create, issue, and export branded customer quotations.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            {showCreate ? "Close form" : "New quotation"}
          </button>
        )}
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
        >
          <h3 className="text-base font-semibold text-slate-900">
            New draft quotation
          </h3>
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Customer *
              </label>
              <select
                required
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.customerCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Document discount (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={docDiscountPercent}
                onChange={(e) => setDocDiscountPercent(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-slate-500">
                Line items
              </span>
              <button
                type="button"
                onClick={addLine}
                className="text-xs font-medium text-slate-900 underline"
              >
                + Add line
              </button>
            </div>
            {lines.map((line, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 gap-2 sm:grid-cols-4"
              >
                <select
                  required
                  value={line.productId}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, productId: e.target.value } : item
                      )
                    )
                  }
                  className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku}) — {p.baseSellingPrice}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  placeholder="Qty"
                  value={line.quantity}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((item, i) =>
                        i === idx
                          ? { ...item, quantity: Number(e.target.value) }
                          : item
                      )
                    )
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  placeholder="Disc %"
                  value={line.discountPercent}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((item, i) =>
                        i === idx
                          ? { ...item, discountPercent: Number(e.target.value) }
                          : item
                      )
                    )
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <textarea
              rows={2}
              placeholder="Customer-visible notes"
              value={customerNotes}
              onChange={(e) => setCustomerNotes(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              rows={2}
              placeholder="Internal notes (never shown on PDF)"
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving || !customerId || products.length === 0}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {saving ? "Creating..." : "Save draft quotation"}
            </button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600">
            No quotations created yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Number</th>
                  <th className="px-6 py-3">Customer</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Grand total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50">
                    <td className="px-6 py-3 font-mono text-xs font-medium text-slate-900">
                      <Link href={`/quotations/${q.id}`} className="underline">
                        {q.quotationNumber}
                      </Link>
                    </td>
                    <td className="px-6 py-3 text-slate-700">
                      {q.customer.name}
                    </td>
                    <td className="px-6 py-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {q.status}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-xs font-medium">
                      {q.currency} {q.grandTotal}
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
