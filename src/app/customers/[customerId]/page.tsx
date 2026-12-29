import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getAuthContext } from "@/modules/auth/session";
import {
  CustomerError,
  getCustomer360,
} from "@/modules/customers/customer.service";
import { ForbiddenError, hasPermission } from "@/modules/permissions/rbac";
import { CustomerProfileClient } from "./customer-profile-client";

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ customerId: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");

  const { customerId } = await params;

  let customer;
  try {
    customer = await getCustomer360(ctx, customerId);
  } catch (error) {
    if (error instanceof CustomerError && error.statusCode === 404) {
      notFound();
    }
    if (error instanceof ForbiddenError) {
      redirect("/customers");
    }
    throw error;
  }

  return (
    <AppShell ctx={ctx} activeNav="customers">
      <CustomerProfileClient
        initialCustomer={customer}
        canEdit={hasPermission(ctx.role, "customers:update")}
      />
    </AppShell>
  );
}
