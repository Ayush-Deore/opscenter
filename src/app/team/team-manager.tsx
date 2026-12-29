"use client";

import { useState } from "react";
import { TENANT_ROLE_VALUES } from "@/modules/memberships/team.schemas";

interface MemberItem {
  id: string;
  role: string;
  isActive: boolean;
  user: {
    id: string;
    name: string;
    email: string;
    isActive: boolean;
  };
}

interface InviteItem {
  id: string;
  email: string;
  name: string;
  role: string;
  expiresAt: string;
}

export function TeamManager({
  initialMembers,
  initialInvites,
  canManage,
  currentUserId,
}: {
  initialMembers: MemberItem[];
  initialInvites: InviteItem[];
  canManage: boolean;
  currentUserId: string;
}) {
  const [members, setMembers] = useState<MemberItem[]>(initialMembers);
  const [invites, setInvites] = useState<InviteItem[]>(initialInvites);
  const [mode, setMode] = useState<"invite" | "direct">("invite");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<string>("SALES_EXECUTIVE");
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    setInviteLink(null);

    try {
      const payload =
        mode === "invite"
          ? { mode: "invite", name, email, role }
          : { mode: "direct", name, email, role, temporaryPassword };

      const res = await fetch("/api/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setMessage({ type: "err", text: data.error || "Failed to add member" });
        return;
      }

      if (mode === "invite") {
        setInvites((prev) => [data.invitation, ...prev]);
        setInviteLink(`${window.location.origin}${data.invitePath}`);
        setMessage({
          type: "ok",
          text: "Invitation created. Share the one-time link below with the employee.",
        });
      } else {
        setMembers((prev) => [...prev, data.member]);
        setMessage({ type: "ok", text: "Employee account created." });
      }
      setName("");
      setEmail("");
      setTemporaryPassword("");
    } catch {
      setMessage({ type: "err", text: "Network error." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMemberUpdate(
    memberId: string,
    patch: { role?: string; isActive?: boolean }
  ) {
    setMessage(null);
    const res = await fetch(`/api/team/${memberId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok) {
      setMessage({ type: "err", text: data.error || "Update failed" });
      return;
    }
    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? data.member : m))
    );
    setMessage({ type: "ok", text: "Team member updated." });
  }

  return (
    <div className="space-y-6">
      {message && (
        <div
          role="alert"
          className={`rounded-lg border px-4 py-2.5 text-sm ${
            message.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {message.text}
        </div>
      )}

      {inviteLink && (
        <div className="rounded-lg border border-slate-300 bg-slate-50 p-4 text-sm">
          <p className="font-medium text-slate-900">One-time invite link:</p>
          <code className="mt-1 block break-all rounded bg-white px-3 py-2 text-xs text-slate-800 border border-slate-200">
            {inviteLink}
          </code>
        </div>
      )}

      {canManage && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Add team member
            </h2>
            <div className="flex rounded-lg border border-slate-200 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMode("invite")}
                className={`rounded-md px-3 py-1 font-medium ${
                  mode === "invite"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600"
                }`}
              >
                Invite link
              </button>
              <button
                type="button"
                onClick={() => setMode("direct")}
                className={`rounded-md px-3 py-1 font-medium ${
                  mode === "direct"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600"
                }`}
              >
                Direct create
              </button>
            </div>
          </div>

          <form
            onSubmit={handleAdd}
            className="grid grid-cols-1 gap-4 sm:grid-cols-4"
          >
            <input
              type="text"
              required
              placeholder="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="email"
              required
              placeholder="employee@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {TENANT_ROLE_VALUES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            {mode === "direct" ? (
              <input
                type="password"
                required
                minLength={8}
                placeholder="Temp password (min 8)"
                value={temporaryPassword}
                onChange={(e) => setTemporaryPassword(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            ) : null}
            <div className={mode === "direct" ? "sm:col-span-4 flex justify-end" : ""}>
              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {submitting
                  ? "Saving..."
                  : mode === "invite"
                    ? "Generate invite link"
                    : "Create employee"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Team members ({members.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-6 py-3">Name</th>
                <th className="px-6 py-3">Email</th>
                <th className="px-6 py-3">Role</th>
                <th className="px-6 py-3">Status</th>
                {canManage && <th className="px-6 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {members.map((m) => (
                <tr key={m.id}>
                  <td className="px-6 py-3 font-medium text-slate-900">
                    {m.user.name}
                  </td>
                  <td className="px-6 py-3 text-slate-600">{m.user.email}</td>
                  <td className="px-6 py-3">
                    {canManage && m.user.id !== currentUserId ? (
                      <select
                        value={m.role}
                        onChange={(e) =>
                          handleMemberUpdate(m.id, { role: e.target.value })
                        }
                        className="rounded border border-slate-300 px-2 py-1 text-xs"
                      >
                        {TENANT_ROLE_VALUES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {m.role}
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-3">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        m.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {m.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  {canManage && (
                    <td className="px-6 py-3 text-right">
                      {m.user.id !== currentUserId && (
                        <button
                          type="button"
                          onClick={() =>
                            handleMemberUpdate(m.id, { isActive: !m.isActive })
                          }
                          className="text-xs font-medium text-slate-700 underline"
                        >
                          {m.isActive ? "Deactivate" : "Activate"}
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {invites.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              Pending invitations ({invites.length})
            </h2>
          </div>
          <ul className="divide-y divide-slate-200 text-sm">
            {invites.map((inv) => (
              <li
                key={inv.id}
                className="flex items-center justify-between px-6 py-3"
              >
                <div>
                  <p className="font-medium text-slate-900">{inv.name}</p>
                  <p className="text-xs text-slate-500">{inv.email}</p>
                </div>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                  {inv.role}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
