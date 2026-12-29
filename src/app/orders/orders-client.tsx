"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ORDER_STATUS_VALUES } from "@/modules/orders/order.schemas";

interface OrderRow {
  id: string;
  orderNumber: string;
  status: string;
  source: string;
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
}

export function OrdersClient({
  initialItems,
  customers,
  products,
  canCreate,
}: {
  initialItems: OrderRow[];
  customers: CustomerOption[];
  products: ProductOption[];
  canCreate: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState<OrderRow[]>(initialItems);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [submitImmediately, setSubmitImmediately] = useState(false);
  const [lines, setLines] = useState([
    { productId: products[0]?.id ?? "", quantity: 1, discountPercent: 0 },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function refreshOrders(q = search, s = statusFilter) {
    const params = new URLSearchParams();
    if (q) params.set("search", q);
    if (s) params.set("status", s);
    const res = await fetch(`/api/orders?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setItems(data.items);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId,
          submitImmediately,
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
        setError(data.error || "Unable to create order");
        return;
      }
      router.push(`/orders/${data.order.id}`);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Orders ({items.length})
          </h2>
          <p className="text-sm text-slate-600">
            Track direct and quotation-converted orders through fulfilment.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            {showCreate ? "Close form" : "New direct order"}
          </button>
        )}
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
        >
          <h3 className="text-base font-semibold text-slate-900">
            New direct order
          </h3>
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <select
              required
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.customerCode})
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={submitImmediately}
                onChange={(e) => setSubmitImmediately(e.target.checked)}
              />
              Submit immediately (skip Draft)
            </label>
          </div>
          {lines.map((l, idx) => (
            <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <select
                required
                value={l.productId}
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
                value={l.quantity}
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
            </div>
          ))}
          <div className="flex justify-between">
            <button
              type="button"
              onClick={() =>
                setLines((prev) => [
                  ...prev,
                  { productId: products[0]?.id ?? "", quantity: 1, discountPercent: 0 },
                ])
              }
              className="text-xs font-medium text-slate-900 underline"
            >
              + Add line
            </button>
            <button
              type="submit"
              disabled={saving || !customerId || products.length === 0}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {saving ? "Creating..." : "Create order"}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <input
          type="search"
          placeholder="Search order number or customer..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            refreshOrders(e.target.value, statusFilter);
          }}
          className="flex-1 min-w-[220px] rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
        />
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            refreshOrders(search, e.target.value);
          }}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
        >
          <option value="">All statuses</option>
          {ORDER_STATUS_VALUES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600">
            No orders found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Order #</th>
                  <th className="px-6 py-3">Customer</th>
                  <th className="px-6 py-3">Source</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Grand total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="px-6 py-3 font-mono text-xs font-medium text-slate-900">
                      <Link href={`/orders/${o.id}`} className="underline">
                        {o.orderNumber}
                      </Link>
                    </td>
                    <td className="px-6 py-3 text-slate-700">
                      {o.customer.name}
                    </td>
                    <td className="px-6 py-3 text-xs text-slate-500">
                      {o.source}
                    </td>
                    <td className="px-6 py-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {o.status}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-xs font-medium">
                      {o.currency} {o.grandTotal}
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
