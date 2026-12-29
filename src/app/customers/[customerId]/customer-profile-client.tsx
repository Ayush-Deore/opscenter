"use client";

import { useState } from "react";

interface Contact {
  id: string;
  name: string;
  designation: string | null;
  phone: string | null;
  email: string | null;
  isPrimary: boolean;
}

interface Address {
  id: string;
  label: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  pinCode: string | null;
  country: string;
  isDefaultBilling: boolean;
  isDefaultShipping: boolean;
}

interface Customer360 {
  id: string;
  customerCode: string;
  name: string;
  customerType: string;
  status: string;
  gstin: string | null;
  pan: string | null;
  primaryContactName: string | null;
  phone: string | null;
  email: string | null;
  paymentTerms: string | null;
  creditLimit: string | null;
  notes: string | null;
  leadSource: string | null;
  tags: string[];
  assignedSalesperson: { id: string; name: string; email: string } | null;
  contacts: Contact[];
  addresses: Address[];
}

export function CustomerProfileClient({
  initialCustomer,
  canEdit,
}: {
  initialCustomer: Customer360;
  canEdit: boolean;
}) {
  const [customer, setCustomer] = useState<Customer360>(initialCustomer);
  const [tab, setTab] = useState<"overview" | "contacts" | "quotations" | "orders" | "notes">(
    "overview"
  );

  // Add contact state
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactDesignation, setContactDesignation] = useState("");

  // Add address state
  const [addrLabel, setAddrLabel] = useState("");
  const [addrLine1, setAddrLine1] = useState("");
  const [addrCity, setAddrCity] = useState("");
  const [addrState, setAddrState] = useState("");
  const [addrPin, setAddrPin] = useState("");
  const [isDefaultBilling, setIsDefaultBilling] = useState(false);
  const [isDefaultShipping, setIsDefaultShipping] = useState(false);

  const [msg, setMsg] = useState<string | null>(null);

  async function handleAddContact(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch(`/api/customers/${customer.id}/contacts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: contactName,
        phone: contactPhone,
        email: contactEmail,
        designation: contactDesignation,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Unable to add contact");
      return;
    }
    setCustomer((prev) => ({
      ...prev,
      contacts: [...prev.contacts, data.contact],
    }));
    setContactName("");
    setContactPhone("");
    setContactEmail("");
    setContactDesignation("");
  }

  async function handleAddAddress(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch(`/api/customers/${customer.id}/addresses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: addrLabel,
        addressLine1: addrLine1,
        city: addrCity,
        state: addrState,
        pinCode: addrPin,
        isDefaultBilling,
        isDefaultShipping,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Unable to add address");
      return;
    }
    setCustomer((prev) => ({
      ...prev,
      addresses: [...prev.addresses, data.address],
    }));
    setAddrLabel("");
    setAddrLine1("");
    setAddrCity("");
    setAddrState("");
    setAddrPin("");
    setIsDefaultBilling(false);
    setIsDefaultShipping(false);
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-slate-500">
              {customer.customerCode} · {customer.customerType}
            </p>
            <h2 className="mt-1 text-xl font-semibold text-slate-900">
              {customer.name}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {customer.phone || "No phone"} · {customer.email || "No email"}
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
            {customer.status}
          </span>
        </div>

        <div className="mt-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {(
            [
              ["overview", "Overview"],
              ["contacts", "Contacts & Addresses"],
              ["quotations", "Quotations"],
              ["orders", "Orders"],
              ["notes", "Notes"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                tab === key
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {msg && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {msg}
          </div>
        )}

        {tab === "overview" && (
          <dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3 text-sm">
            <div>
              <dt className="text-xs text-slate-500">GSTIN</dt>
              <dd className="font-medium text-slate-900">
                {customer.gstin || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">PAN</dt>
              <dd className="font-medium text-slate-900">
                {customer.pan || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Assigned salesperson</dt>
              <dd className="font-medium text-slate-900">
                {customer.assignedSalesperson?.name || "Unassigned"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Payment terms (info)</dt>
              <dd className="font-medium text-slate-900">
                {customer.paymentTerms || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Credit limit (info)</dt>
              <dd className="font-medium text-slate-900">
                {customer.creditLimit || "—"}
              </dd>
            </div>
          </dl>
        )}

        {tab === "contacts" && (
          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Contacts ({customer.contacts.length})
              </h3>
              <ul className="mt-3 space-y-2 text-sm">
                {customer.contacts.map((c) => (
                  <li
                    key={c.id}
                    className="rounded-lg border border-slate-200 p-3"
                  >
                    <p className="font-medium text-slate-900">
                      {c.name}{" "}
                      {c.designation && (
                        <span className="text-xs text-slate-500">
                          · {c.designation}
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-600">
                      {c.phone || "—"} · {c.email || "—"}
                    </p>
                  </li>
                ))}
              </ul>
              {canEdit && (
                <form onSubmit={handleAddContact} className="mt-4 space-y-2">
                  <input
                    type="text"
                    required
                    placeholder="Contact name *"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Phone"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                    <input
                      type="email"
                      placeholder="Email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Designation"
                    value={contactDesignation}
                    onChange={(e) => setContactDesignation(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
                  >
                    Add contact
                  </button>
                </form>
              )}
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Addresses ({customer.addresses.length})
              </h3>
              <ul className="mt-3 space-y-2 text-sm">
                {customer.addresses.map((a) => (
                  <li
                    key={a.id}
                    className="rounded-lg border border-slate-200 p-3"
                  >
                    <p className="font-medium text-slate-900">
                      {a.label || "Address"}{" "}
                      {a.isDefaultBilling && (
                        <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px]">
                          Billing
                        </span>
                      )}
                      {a.isDefaultShipping && (
                        <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px]">
                          Shipping
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-600">
                      {a.addressLine1}, {a.city}, {a.state}{" "}
                      {a.pinCode || ""}
                    </p>
                  </li>
                ))}
              </ul>
              {canEdit && (
                <form onSubmit={handleAddAddress} className="mt-4 space-y-2">
                  <input
                    type="text"
                    placeholder="Label (e.g. Main Warehouse)"
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Address line 1 *"
                    value={addrLine1}
                    onChange={(e) => setAddrLine1(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="City *"
                      value={addrCity}
                      onChange={(e) => setAddrCity(e.target.value)}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                    <input
                      type="text"
                      required
                      placeholder="State *"
                      value={addrState}
                      onChange={(e) => setAddrState(e.target.value)}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="PIN code"
                      value={addrPin}
                      onChange={(e) => setAddrPin(e.target.value)}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div className="flex gap-4 text-xs text-slate-700">
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={isDefaultBilling}
                        onChange={(e) => setIsDefaultBilling(e.target.checked)}
                      />
                      Default billing
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={isDefaultShipping}
                        onChange={(e) => setIsDefaultShipping(e.target.checked)}
                      />
                      Default shipping
                    </label>
                  </div>
                  <button
                    type="submit"
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
                  >
                    Add address
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {tab === "quotations" && (
          <p className="mt-6 text-sm text-slate-600">
            Customer quotations will appear here once Quotations (Slice 7) is
            implemented.
          </p>
        )}

        {tab === "orders" && (
          <p className="mt-6 text-sm text-slate-600">
            Customer orders will appear here once Orders (Slice 8) is
            implemented.
          </p>
        )}

        {tab === "notes" && (
          <p className="mt-6 text-sm text-slate-700 whitespace-pre-wrap">
            {customer.notes || "No notes recorded yet."}
          </p>
        )}
      </div>
    </div>
  );
}
