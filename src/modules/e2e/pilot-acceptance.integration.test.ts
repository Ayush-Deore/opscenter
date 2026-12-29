import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { registerWorkspaceAndOwner } from "@/modules/auth/auth.service";
import { resolveSessionByToken } from "@/modules/auth/session";
import {
  addCustomerAddress,
  addCustomerContact,
  createCustomer,
} from "@/modules/customers/customer.service";
import { getDashboardMetrics } from "@/modules/dashboard/dashboard.service";
import { createEmployeeDirect } from "@/modules/memberships/team.service";
import {
  convertQuotationToOrder,
  transitionOrderStatus,
} from "@/modules/orders/order.service";
import {
  createPriceList,
  upsertPriceListItem,
} from "@/modules/pricing/pricelist.service";
import {
  createProduct,
  listCatalogueMeta,
} from "@/modules/products/product.service";
import {
  createQuotation,
  transitionQuotationStatus,
} from "@/modules/quotations/quotation.service";
import { updateBusinessProfile } from "@/modules/tenants/profile.service";

const runDbTests = process.env.RUN_DB_TESTS === "1";

describe.skipIf(!runDbTests)("PRD §20 End-to-End Pilot Acceptance Scenario", () => {
  it("executes full onboarding-to-delivery lifecycle with strict tenant isolation", async () => {
    const suffix = Date.now().toString();

    // 1. Tenant A signs up
    const regA = await registerWorkspaceAndOwner({
      businessName: `Pilot Wholesale ${suffix}`,
      ownerName: "Owner A",
      email: `pilot-owner-a-${suffix}@example.com`,
      password: "Password#2026",
    });
    const ctxOwnerA = await resolveSessionByToken(regA.session.rawToken);
    expect(ctxOwnerA).not.toBeNull();
    if (!ctxOwnerA) return;

    // Tenant B signs up independently
    const regB = await registerWorkspaceAndOwner({
      businessName: `Other Wholesale ${suffix}`,
      ownerName: "Owner B",
      email: `pilot-owner-b-${suffix}@example.com`,
      password: "Password#2026",
    });
    const ctxOwnerB = await resolveSessionByToken(regB.session.rawToken);
    expect(ctxOwnerB).not.toBeNull();
    if (!ctxOwnerB) return;

    try {
      // 2. Configure business profile & add Operations Manager
      await updateBusinessProfile(ctxOwnerA, {
        legalName: `Pilot Wholesale Pvt Ltd ${suffix}`,
        displayName: "Pilot Wholesale",
        state: "Maharashtra",
        pinCode: "400001",
        defaultCurrency: "INR",
        timezone: "Asia/Kolkata",
        financialYearStartMonth: 4,
      });

      const opsUser = await createEmployeeDirect(ctxOwnerA, {
        name: "Ops Manager A",
        email: `ops-a-${suffix}@example.com`,
        role: "OPERATIONS_MANAGER",
        temporaryPassword: "OpsPassword#2026",
      });
      expect(opsUser.role).toBe("OPERATIONS_MANAGER");

      // 3. Create customer with contact and address
      const { customer } = await createCustomer(ctxOwnerA, {
        name: "Apex Retail Store",
        customerType: "RETAILER",
        status: "ACTIVE",
        tags: [],
      });
      await addCustomerContact(ctxOwnerA, customer.id, {
        name: "Rohan Mehta",
        phone: "9876543210",
        isPrimary: true,
      });
      await addCustomerAddress(ctxOwnerA, customer.id, {
        addressLine1: "12 Market Road",
        city: "Pune",
        state: "Maharashtra",
        country: "India",
        isDefaultBilling: true,
        isDefaultShipping: true,
      });

      // 4. Add product & price list
      const meta = await listCatalogueMeta(ctxOwnerA);
      const unitId = meta.units[0].id;
      const product = await createProduct(ctxOwnerA, {
        sku: `SKU-${suffix}`,
        name: "Wholesale Sugar 50kg",
        taxRate: 5,
        baseSellingPrice: 2000,
        isActive: true,
        unitId,
      });
      const pl = await createPriceList(ctxOwnerA, { name: "Retail Tier" });
      await upsertPriceListItem(ctxOwnerA, pl.id, {
        productId: product.id,
        unitPrice: 1900,
      });

      // 5-8. Create, issue, and accept quotation
      const quotation = await createQuotation(ctxOwnerA, {
        customerId: customer.id,
        lines: [{ productId: product.id, quantity: 2 }],
      });
      await transitionQuotationStatus(ctxOwnerA, quotation.id, {
        toStatus: "SENT",
      });
      await transitionQuotationStatus(ctxOwnerA, quotation.id, {
        toStatus: "ACCEPTED",
      });

      // 9. Convert to order and verify duplicate conversion is blocked
      const order = await convertQuotationToOrder(ctxOwnerA, quotation.id);
      expect(order.status).toBe("SUBMITTED");
      await expect(
        convertQuotationToOrder(ctxOwnerA, quotation.id)
      ).rejects.toThrow(/already converted/i);

      // 10-11. Confirm and process order through DELIVERED
      await transitionOrderStatus(ctxOwnerA, order.id, {
        toStatus: "CONFIRMED",
      });
      await transitionOrderStatus(ctxOwnerA, order.id, {
        toStatus: "PROCESSING",
      });
      await transitionOrderStatus(ctxOwnerA, order.id, {
        toStatus: "READY_FOR_DISPATCH",
      });
      await transitionOrderStatus(ctxOwnerA, order.id, {
        toStatus: "DISPATCHED",
      });
      const delivered = await transitionOrderStatus(ctxOwnerA, order.id, {
        toStatus: "DELIVERED",
      });
      expect(delivered.status).toBe("DELIVERED");

      // 13. Dashboard reflects confirmed order
      const dashA = await getDashboardMetrics(ctxOwnerA);
      expect(dashA.ordersCount).toBe(1);
      expect(Number(dashA.confirmedOrderValue)).toBeGreaterThan(0);

      // 14. Tenant B cannot see Tenant A's dashboard or records
      const dashB = await getDashboardMetrics(ctxOwnerB);
      expect(dashB.ordersCount).toBe(0);
      expect(dashB.newCustomersCount).toBe(0);
    } finally {
      await db.tenant.deleteMany({
        where: { id: { in: [regA.tenant.id, regB.tenant.id] } },
      });
    }
  });
});
