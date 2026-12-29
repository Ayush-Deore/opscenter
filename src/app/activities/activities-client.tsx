"use client";

import Link from "next/link";
import { useState } from "react";

interface ActivityRow {
  id: string;
  type: string;
  status: string;
  priority: string;
  subject: string;
  notes: string | null;
  dueAt: string | null;
  isOverdue?: boolean;
  customer: { id: string; name: string; customerCode: string };
}

export function ActivitiesClient({
  initialItems,
  customers,
  canManage,
}: {
  initialItems: ActivityRow[];
  customers: Array<{ id: string; name: string; customerCode: string }>;
  canManage: boolean;
}) {
  const [items, setItems] = useState<ActivityRow[]>(initialItems);
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [type, setType] = useState("FOLLOW_UP");
  const [priority, setPriority] = useState("MEDIUM");
  const [subject, setSubject] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch("/api/activities");
    if (res.ok) {
      const data = await res.json();
      setItems(data.items);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/activities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId,
        type,
        priority,
        subject,
        dueAt: dueAt || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to create activity");
      return;
    }
    setSubject("");
    setDueAt("");
    await refresh();
  }

  async function setStatus(id: string, status: "COMPLETED" | "CANCELLED") {
    await fetch(`/api/activities/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">
          Activities &amp; Follow-Ups
        </h2>
        <p className="text-sm text-slate-600">
          Track customer calls, visits, and upcoming follow-ups.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {canManage && customers.length > 0 && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm grid grid-cols-1 gap-3 sm:grid-cols-5"
        >
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="FOLLOW_UP">Follow-up</option>
            <option value="CALL">Call</option>
            <option value="MEETING">Meeting</option>
            <option value="VISIT">Visit</option>
            <option value="EMAIL">Email</option>
            <option value="NOTE">Note</option>
          </select>
          <input
            type="text"
            required
            placeholder="Subject *"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="date"
            value={dueAt}
            onChange={(e) => setDueAt(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
            </select>
            <button
              type="submit"
              className="flex-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white"
            >
              Log
            </button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600">
            No activities logged yet.
          </div>
        ) : (
          <ul className="divide-y divide-slate-200">
            {items.map((a) => {
              const isOverdue = Boolean(a.isOverdue);
              return (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 text-sm"
                >
                  <div>
                    <p className="font-medium text-slate-900">
                      [{a.type}] {a.subject}{" "}
                      {isOverdue && (
                        <span className="ml-2 rounded bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                          OVERDUE
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500">
                      <Link
                        href={`/customers/${a.customer.id}`}
                        className="underline"
                      >
                        {a.customer.name}
                      </Link>{" "}
                      · Priority: {a.priority} · Status: {a.status}
                      {a.dueAt
                        ? ` · Due: ${new Date(a.dueAt).toISOString().slice(0, 10)}`
                        : ""}
                    </p>
                  </div>
                  {canManage && a.status === "OPEN" && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setStatus(a.id, "COMPLETED")}
                        className="rounded border border-emerald-300 px-2.5 py-1 text-xs font-medium text-emerald-700"
                      >
                        Complete
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatus(a.id, "CANCELLED")}
                        className="rounded border border-slate-300 px-2.5 py-1 text-xs text-slate-600"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
