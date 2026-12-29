"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { OrderStatus } from "@prisma/client";
import { getNextOrderStatuses } from "@/modules/orders/order.schemas";

interface OrderDetailData {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  source: string;
  currency: string;
  taxMode: string;
  subtotal: string;
  totalLineDiscounts: string;
  documentDiscountAmount: string;
  totalTax: string;
  grandTotal: string;
  cancellationReason: string | null;
  customer: { id: string; name: string; customerCode: string };
  sourceQuotation: { id: string; quotationNumber: string } | null;
  items: Array<{
    id: string;
    lineNumber: number;
    skuSnapshot: string;
    productNameSnapshot: string;
    unitSymbolSnapshot: string;
    quantity: string;
    unitPrice: string;
    discountAmount: string;
    taxRate: string;
    lineTotal: string;
  }>;
  statusHistory: Array<{
    id: string;
    fromStatus: string | null;
    toStatus: string;
    reason: string | null;
    createdAt: string;
  }>;
}

export function OrderDetailClient({ order }: { order: OrderDetailData }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const nextStatuses = getNextOrderStatuses(order.status);

  async function handleTransition(toStatus: OrderStatus) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${order.id}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toStatus,
          reason: toStatus === "CANCELLED" ? cancelReason : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to update order status");
        return;
      }
      setCancelReason("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDuplicate() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${order.id}/duplicate`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to duplicate order");
        return;
      }
      router.push(`/orders/${data.order.id}`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-slate-500">
              {order.orderNumber} · {order.status} · {order.source}
              {order.sourceQuotation ? (
                <>
                  {" "}
                  (from{" "}
                  <Link
                    href={`/quotations/${order.sourceQuotation.id}`}
                    className="underline"
                  >
                    {order.sourceQuotation.quotationNumber}
                  </Link>
                  )
                </>
              ) : null}
            </p>
            <h2 className="mt-1 text-xl font-semibold text-slate-900">
              {order.customer.name}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/api/orders/${order.id}/pdf`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Order Summary PDF
            </a>
            <button
              type="button"
              disabled={busy}
              onClick={handleDuplicate}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Duplicate Order
            </button>
            {nextStatuses
              .filter((s) => s !== "CANCELLED")
              .map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={busy}
                  onClick={() => handleTransition(s)}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                >
                  Mark {s.replaceAll("_", " ")}
                </button>
              ))}
          </div>
        </div>

        {nextStatuses.includes("CANCELLED") && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-red-200 bg-red-50/50 p-3">
            <input
              type="text"
              placeholder={
                order.status === "CONFIRMED"
                  ? "Cancellation reason (required for confirmed orders)..."
                  : "Cancellation reason (optional)..."
              }
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="flex-1 min-w-[240px] rounded border border-red-200 bg-white px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => handleTransition("CANCELLED")}
              className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              Cancel Order
            </button>
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">Item</th>
                <th className="px-4 py-2 text-right">Qty</th>
                <th className="px-4 py-2 text-right">Unit Price</th>
                <th className="px-4 py-2 text-right">Discount</th>
                <th className="px-4 py-2 text-right">Tax %</th>
                <th className="px-4 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-2">
                    <div className="font-medium text-slate-900">
                      {item.productNameSnapshot}
                    </div>
                    <div className="text-xs text-slate-500">
                      {item.skuSnapshot} · {item.unitSymbolSnapshot}
                    </div>
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-xs">
                    {item.quantity}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-xs">
                    {item.unitPrice}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-xs">
                    {item.discountAmount}
                  </td>
                  <td className="px-4 py-2 text-right text-xs">
                    {item.taxRate}%
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-xs font-medium">
                    {item.lineTotal}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6 ml-auto max-w-xs space-y-1 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span>{order.subtotal}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Total Tax</span>
            <span>{order.totalTax}</span>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
            <span>Grand Total</span>
            <span>
              {order.currency} {order.grandTotal}
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-900">
          Status history
        </h3>
        <ul className="mt-3 space-y-2 text-xs text-slate-600">
          {order.statusHistory.map((h) => (
            <li key={h.id} className="flex items-center justify-between">
              <span>
                {h.fromStatus ? `${h.fromStatus} → ` : ""}
                <strong className="text-slate-900">{h.toStatus}</strong>
                {h.reason ? ` — ${h.reason}` : ""}
              </span>
              <span className="text-slate-400">
                {new Date(h.createdAt).toLocaleString()}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
