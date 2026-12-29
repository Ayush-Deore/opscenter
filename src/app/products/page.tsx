import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getAuthContext } from "@/modules/auth/session";
import { hasPermission } from "@/modules/permissions/rbac";
import { listPriceLists } from "@/modules/pricing/pricelist.service";
import {
  listCatalogueMeta,
  listProducts,
} from "@/modules/products/product.service";
import { ProductsClient } from "./products-client";

export default async function ProductsPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!hasPermission(ctx.role, "products:read")) {
    redirect("/dashboard");
  }

  const [productsRes, meta, priceLists] = await Promise.all([
    listProducts(ctx, { page: 1, pageSize: 50 }),
    listCatalogueMeta(ctx),
    listPriceLists(ctx),
  ]);

  return (
    <AppShell ctx={ctx} activeNav="products">
      <ProductsClient
        initialProducts={productsRes.items}
        categories={meta.categories}
        units={meta.units}
        initialPriceLists={priceLists}
        canManageProducts={hasPermission(ctx.role, "products:manage")}
        canManagePricing={hasPermission(ctx.role, "pricing:manage")}
      />
    </AppShell>
  );
}
