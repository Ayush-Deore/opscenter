"use client";

import Link from "next/link";
import { useState } from "react";

interface DashboardMetrics {
  role: string;
  currency: string;
  range: { from: string; to: string };
  ordersCount: number;
  confirmedOrderValue: string;
  newCustomersCount: number;
  quotationsCount: number;
  acceptedOrConvertedCount: number;
  conversionRate: string | null;
  ordersByStatus: Array<{ status: string; count: number }>;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    status: string;
    customerName: string;
    grandTotal: string;
    orderDate: string;
  }>;
  topCustomers: Array<{
    customerId: string;
    customerName: string;
    orderValue: string;
  }>;
}

function formatMoney(val: string, currency: string) {
  const num = Number(val);
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
    }).format(Number.isFinite(num) ? num : 0);
  } catch {
    return `${currency} ${val}`;
  }
}

export function DashboardClient({
  initialMetrics,
}: {
  initialMetrics: DashboardMetrics;
}) {
  const [metrics, setMetrics] = useState<DashboardMetrics>(initialMetrics);
  const [preset, setPreset] = useState<"7d" | "30d" | "month" | "custom">("30d");
  const [fromDate, setFromDate] = useState(
    initialMetrics.range.from.slice(0, 10)
  );
  const [toDate, setToDate] = useState(initialMetrics.range.to.slice(0, 10));
  const [loading, setLoading] = useState(false);

  async function loadRange(from: Date, to: Date) {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/dashboard?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`
      );
      if (res.ok) {
        const data = await res.json();
        setMetrics(data.metrics);
      }
    } finally {
      setLoading(false);
    }
  }

  function applyPreset(p: "7d" | "30d" | "month") {
    setPreset(p);
    const now = new Date();
    const from =
      p === "7d"
        ? new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        : p === "30d"
          ? new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
          : new Date(now.getFullYear(), now.getMonth(), 1);
    setFromDate(from.toISOString().slice(0, 10));
    setToDate(now.toISOString().slice(0, 10));
    loadRange(from, now);
  }

  function handleCustomSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPreset("custom");
    const from = new Date(`${fromDate}T00:00:00.000Z`);
    const to = new Date(`${toDate}T23:59:59.999Z`);
    loadRange(from, to);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Sales &amp; Operations Dashboard
          </h2>
          <p className="text-xs text-slate-500">
            Role scope: {metrics.role} · All metrics calculated from persisted
            records
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ["7d", "Last 7 days"],
              ["30d", "Last 30 days"],
              ["month", "This month"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => applyPreset(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                preset === key
                  ? "bg-slate-900 text-white"
                  : "border border-slate-300 bg-white text-slate-700"
              }`}
            >
              {label}
            </button>
          ))}
          <form onSubmit={handleCustomSubmit} className="flex items-center gap-1.5">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
            />
            <span className="text-xs text-slate-500">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
            />
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Apply
            </button>
          </form>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">
            Confirmed Order Value
          </p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {formatMoney(metrics.confirmedOrderValue, metrics.currency)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Confirmed+ orders only (not recognized revenue)
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Orders Created</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {metrics.ordersCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            All statuses in selected period
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">
            Quotations &amp; Conversion
          </p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {metrics.quotationsCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {metrics.conversionRate !== null
              ? `${metrics.acceptedOrConvertedCount} accepted/converted (${metrics.conversionRate}%)`
              : "No quotations in period"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">New Customers</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {metrics.newCustomersCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Added in selected period
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900">
            Orders by Status
          </h3>
          {metrics.ordersByStatus.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              No orders in this date range yet. Create a direct order or convert
              an accepted quotation.
            </p>
          ) : (
            <ul className="mt-4 space-y-2 text-sm">
              {metrics.ordersByStatus.map((row) => (
                <li
                  key={row.status}
                  className="flex items-center justify-between border-b border-slate-100 pb-2"
                >
                  <span className="text-slate-700">{row.status}</span>
                  <span className="font-mono font-medium text-slate-900">
                    {row.count}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900">
            Recent Orders
          </h3>
          {metrics.recentOrders.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              No recent orders to display.
            </p>
          ) : (
            <ul className="mt-4 space-y-2 text-sm">
              {metrics.recentOrders.map((o) => (
                <li
                  key={o.id}
                  className="flex items-center justify-between border-b border-slate-100 pb-2"
                >
                  <div>
                    <Link
                      href={`/orders/${o.id}`}
                      className="font-mono text-xs font-medium text-slate-900 underline"
                    >
                      {o.orderNumber}
                    </Link>
                    <p className="text-xs text-slate-500">{o.customerName}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-xs font-medium text-slate-900">
                      {formatMoney(o.grandTotal, metrics.currency)}
                    </p>
                    <p className="text-[11px] text-slate-500">{o.status}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {metrics.topCustomers.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900">
            Top Customers by Confirmed Order Value
          </h3>
          <ul className="mt-4 space-y-2 text-sm">
            {metrics.topCustomers.map((c) => (
              <li
                key={c.customerId}
                className="flex items-center justify-between border-b border-slate-100 pb-2"
              >
                <Link
                  href={`/customers/${c.customerId}`}
                  className="font-medium text-slate-900 hover:underline"
                >
                  {c.customerName}
                </Link>
                <span className="font-mono text-xs font-medium text-slate-900">
                  {formatMoney(c.orderValue, metrics.currency)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
