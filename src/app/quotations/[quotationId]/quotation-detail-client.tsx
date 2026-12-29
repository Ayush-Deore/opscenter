"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface QuotationDetailData {
  id: string;
  quotationNumber: string;
  status: string;
  currency: string;
  taxMode: string;
  subtotal: string;
  totalLineDiscounts: string;
  documentDiscountAmount: string;
  taxableTotal: string;
  cgstTotal: string;
  sgstTotal: string;
  igstTotal: string;
  totalTax: string;
  grandTotal: string;
  customerNotes: string | null;
  internalNotes: string | null;
  customer: { id: string; name: string; customerCode: string };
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
}

export function QuotationDetailClient({
  quotation,
}: {
  quotation: QuotationDetailData;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function transition(toStatus: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/quotations/${quotation.id}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Status update failed");
        return;
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDuplicate() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/quotations/${quotation.id}/duplicate`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Duplicate failed");
        return;
      }
      router.push(`/quotations/${data.quotation.id}`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleConvertToOrder() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/quotations/${quotation.id}/convert`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Conversion failed");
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
              {quotation.quotationNumber} · {quotation.status}
            </p>
            <h2 className="mt-1 text-xl font-semibold text-slate-900">
              {quotation.customer.name}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={`/api/quotations/${quotation.id}/pdf`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Download PDF
            </a>
            <button
              type="button"
              disabled={busy}
              onClick={handleDuplicate}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Duplicate as Draft
            </button>
            {quotation.status === "DRAFT" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => transition("SENT")}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
              >
                Issue (Mark Sent)
              </button>
            )}
            {quotation.status === "ACCEPTED" && (
              <button
                type="button"
                disabled={busy}
                onClick={handleConvertToOrder}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
              >
                Convert to Order
              </button>
            )}
            {quotation.status === "SENT" && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => transition("ACCEPTED")}
                  className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white"
                >
                  Mark Accepted
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => transition("REJECTED")}
                  className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-medium text-red-700"
                >
                  Mark Rejected
                </button>
              </>
            )}
          </div>
        </div>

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
              {quotation.items.map((item) => (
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
            <span>{quotation.subtotal}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Line discounts</span>
            <span>-{quotation.totalLineDiscounts}</span>
          </div>
          {Number(quotation.documentDiscountAmount) > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>Document discount</span>
              <span>-{quotation.documentDiscountAmount}</span>
            </div>
          )}
          <div className="flex justify-between text-slate-600">
            <span>Tax ({quotation.taxMode})</span>
            <span>{quotation.totalTax}</span>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
            <span>Grand Total</span>
            <span>
              {quotation.currency} {quotation.grandTotal}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
