import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/modules/auth/session";

export default async function HomePage() {
  const ctx = await getAuthContext();
  if (ctx) {
    redirect("/dashboard");
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-8 shadow-sm text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Wholesale CRM &amp; Order Management
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-slate-900">
          Manage customers, quotations, and orders in one workspace
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Multi-tenant B2B sales and order operations for wholesalers and
          distributors.
        </p>
        <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/onboarding"
            className="w-full sm:w-auto rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
          >
            Create workspace
          </Link>
          <Link
            href="/login"
            className="w-full sm:w-auto rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
