"use client";

import { useState } from "react";

interface PaymentRow {
  id: string;
  amount: string;
  paymentDate: string;
  method: string;
  referenceNumber: string | null;
  externalInvoiceRef: string | null;
  isReversal: boolean;
  reversalReason: string | null;
  order: {
    id: string;
    orderNumber: string;
    grandTotal: string;
    customer: { id: string; name: string };
  } | null;
}

export function PaymentsClient({
  initialItems,
  initialNetTotal,
  orders,
  canRecord,
}: {
  initialItems: PaymentRow[];
  initialNetTotal: string;
  orders: Array<{ id: string; orderNumber: string; customerName: string }>;
  canRecord: boolean;
}) {
  const [items, setItems] = useState<PaymentRow[]>(initialItems);
  const [netTotal, setNetTotal] = useState(initialNetTotal);
  const [orderId, setOrderId] = useState(orders[0]?.id ?? "");
  const [externalInvoiceRef, setExternalInvoiceRef] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [method, setMethod] = useState("BANK_TRANSFER");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch("/api/payments");
    if (res.ok) {
      const data = await res.json();
      setItems(data.items);
      setNetTotal(data.netTotal);
    }
  }

  async function handleRecord(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: orderId || null,
        externalInvoiceRef,
        amount: Number(amount),
        paymentDate,
        method,
        referenceNumber,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to record payment");
      return;
    }
    setAmount("");
    setReferenceNumber("");
    setExternalInvoiceRef("");
    await refresh();
  }

  async function handleReverse(id: string) {
    const reason = window.prompt("Enter mandatory reason for payment reversal:");
    if (!reason?.trim()) return;
    setError(null);
    const res = await fetch(`/api/payments/${id}/reverse`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Reversal failed");
      return;
    }
    await refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Recorded Payments
          </h2>
          <p className="text-xs text-slate-500">
            Lightweight payment log (append-only). Not a statutory accounting
            ledger. Net recorded total: <strong>{netTotal}</strong>
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {canRecord && (
        <form
          onSubmit={handleRecord}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          <select
            value={orderId}
            onChange={(e) => setOrderId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">No linked order (external ref)</option>
            {orders.map((o) => (
              <option key={o.id} value={o.id}>
                {o.orderNumber} — {o.customerName}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="External invoice ref (optional)"
            value={externalInvoiceRef}
            onChange={(e) => setExternalInvoiceRef(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            step="0.01"
            min="0.01"
            required
            placeholder="Amount *"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="date"
            required
            value={paymentDate}
            onChange={(e) => setPaymentDate(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="BANK_TRANSFER">Bank Transfer</option>
            <option value="UPI">UPI</option>
            <option value="CHEQUE">Cheque</option>
            <option value="CASH">Cash</option>
            <option value="CARD">Card</option>
            <option value="OTHER">Other</option>
          </select>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="UTR / Ref #"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white"
            >
              Record
            </button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600">
            No payments recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Date</th>
                  <th className="px-6 py-3">Order / Ref</th>
                  <th className="px-6 py-3">Method</th>
                  <th className="px-6 py-3 text-right">Amount</th>
                  {canRecord && <th className="px-6 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((p) => (
                  <tr key={p.id}>
                    <td className="px-6 py-3 text-xs">{p.paymentDate}</td>
                    <td className="px-6 py-3 text-xs">
                      {p.order
                        ? `${p.order.orderNumber} (${p.order.customer.name})`
                        : p.externalInvoiceRef || "—"}
                      {p.isReversal && (
                        <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">
                          REVERSAL
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-3 text-xs text-slate-600">
                      {p.method} {p.referenceNumber ? `(${p.referenceNumber})` : ""}
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-xs font-medium">
                      {p.amount}
                    </td>
                    {canRecord && (
                      <td className="px-6 py-3 text-right">
                        {!p.isReversal && (
                          <button
                            type="button"
                            onClick={() => handleReverse(p.id)}
                            className="text-xs text-red-700 underline"
                          >
                            Reverse
                          </button>
                        )}
                      </td>
                    )}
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
