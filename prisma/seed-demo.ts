import "dotenv/config";
import { db } from "@/lib/db";
import { registerWorkspaceAndOwner } from "@/modules/auth/auth.service";
import { resolveSessionByToken } from "@/modules/auth/session";
import { createCustomer } from "@/modules/customers/customer.service";
import { createPriceList, upsertPriceListItem } from "@/modules/pricing/pricelist.service";
import { createProduct, listCatalogueMeta } from "@/modules/products/product.service";
import { createQuotation, transitionQuotationStatus } from "@/modules/quotations/quotation.service";

async function main() {
  const demoEmail = "demo-owner@sunrise-wholesale.example";
  const existing = await db.user.findUnique({ where: { email: demoEmail } });
  if (existing) {
    console.log("[seed:demo] Demo workspace already exists. Skipping.");
    return;
  }

  const reg = await registerWorkspaceAndOwner({
    businessName: "[DEMO] Sunrise Wholesale Distributors",
    ownerName: "Demo Owner",
    email: demoEmail,
    password: "DemoPassword#2026",
  });

  const ctx = await resolveSessionByToken(reg.session.rawToken);
  if (!ctx) throw new Error("Failed to resolve demo session");

  const meta = await listCatalogueMeta(ctx);
  const boxUnit = meta.units.find((u) => u.name === "Box") ?? meta.units[0];

  const prod = await createProduct(ctx, {
    sku: "DEMO-OIL-15L",
    name: "[DEMO] Refined Sunflower Oil 15L Tin",
    taxRate: 5,
    baseSellingPrice: 1850,
    isActive: true,
    unitId: boxUnit.id,
  });

  const pl = await createPriceList(ctx, {
    name: "[DEMO] Tier A Distributors",
    description: "Demo wholesale pricing tier",
  });
  await upsertPriceListItem(ctx, pl.id, { productId: prod.id, unitPrice: 1790 });

  const custRes = await createCustomer(ctx, {
    name: "[DEMO] Metro Mart Retailers",
    customerType: "RETAILER",
    status: "ACTIVE",
    phone: "9820098200",
    gstin: "27AABCU9603R1ZM",
    tags: ["demo"],
  });

  const quote = await createQuotation(ctx, {
    customerId: custRes.customer.id,
    customerNotes: "Demo quotation for pilot walkthrough",
    lines: [{ productId: prod.id, quantity: 10 }],
  });
  await transitionQuotationStatus(ctx, quote.id, { toStatus: "SENT" });

  console.log("[seed:demo] Created [DEMO] Sunrise Wholesale workspace.");
  console.log(`[seed:demo] Login: ${demoEmail} / DemoPassword#2026`);
}

main()
  .catch((err) => {
    console.error("[seed:demo] Failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
