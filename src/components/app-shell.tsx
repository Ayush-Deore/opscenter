import Link from "next/link";
import type { AuthContext } from "@/modules/auth/session";
import { hasPermission } from "@/modules/permissions/rbac";
import { SignOutButton } from "@/app/dashboard/sign-out-button";

interface AppShellProps {
  ctx: AuthContext;
  activeNav:
    | "dashboard"
    | "customers"
    | "products"
    | "quotations"
    | "orders"
    | "activities"
    | "payments"
    | "team"
    | "settings";
  children: React.ReactNode;
}

export function AppShell({ ctx, activeNav, children }: AppShellProps) {
  const navItems: Array<{
    key: AppShellProps["activeNav"];
    label: string;
    href: string;
    visible: boolean;
  }> = [
    { key: "dashboard", label: "Dashboard", href: "/dashboard", visible: true },
    {
      key: "customers",
      label: "Customers",
      href: "/customers",
      visible: hasPermission(ctx.role, "customers:read"),
    },
    {
      key: "products",
      label: "Products",
      href: "/products",
      visible: hasPermission(ctx.role, "products:read"),
    },
    {
      key: "quotations",
      label: "Quotations",
      href: "/quotations",
      visible: hasPermission(ctx.role, "quotations:read"),
    },
    {
      key: "orders",
      label: "Orders",
      href: "/orders",
      visible: hasPermission(ctx.role, "orders:read"),
    },
    {
      key: "activities",
      label: "Activities",
      href: "/activities",
      visible: hasPermission(ctx.role, "activities:read"),
    },
    {
      key: "payments",
      label: "Payments",
      href: "/payments",
      visible: hasPermission(ctx.role, "payments:read"),
    },
    {
      key: "team",
      label: "Team",
      href: "/team",
      visible: hasPermission(ctx.role, "team:read"),
    },
    {
      key: "settings",
      label: "Settings",
      href: "/settings",
      visible: hasPermission(ctx.role, "tenant:update"),
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-6">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Wholesale CRM
              </p>
              <h1 className="text-base font-semibold text-slate-900">
                {ctx.tenantName}
              </h1>
            </div>
            <nav aria-label="Primary" className="hidden sm:flex items-center gap-1">
              {navItems
                .filter((item) => item.visible)
                .map((item) => (
                  <Link
                    key={item.key}
                    href={item.href}
                    className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                      activeNav === item.key
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    {item.label}
                  </Link>
                ))}
            </nav>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right text-sm">
              <p className="font-medium text-slate-900">{ctx.name}</p>
              <p className="text-xs text-slate-500">{ctx.role}</p>
            </div>
            <SignOutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}
