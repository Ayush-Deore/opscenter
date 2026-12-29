-- Slice 7: Quotation, QuotationItem, QuotationStatusHistory + PostgreSQL RLS

CREATE TYPE "QuotationStatus" AS ENUM ('DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'CONVERTED', 'CANCELLED');

CREATE TABLE "quotations" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "quotationNumber" TEXT NOT NULL,
  "customerId" UUID NOT NULL,
  "assignedSalespersonId" UUID,
  "createdByUserId" UUID,
  "status" "QuotationStatus" NOT NULL DEFAULT 'DRAFT',
  "issueDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "validUntil" TIMESTAMP(3),
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "taxMode" TEXT NOT NULL DEFAULT 'UNSPECIFIED',
  "billingAddressSnapshot" JSONB,
  "shippingAddressSnapshot" JSONB,
  "subtotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "totalLineDiscounts" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "documentDiscountType" TEXT NOT NULL DEFAULT 'NONE',
  "documentDiscountValue" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "documentDiscountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "taxableTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "cgstTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "sgstTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "igstTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "totalTax" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "grandTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "termsAndConditions" TEXT,
  "customerNotes" TEXT,
  "internalNotes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "quotations_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "quotations_tenantId_quotationNumber_key" ON "quotations"("tenantId", "quotationNumber");
CREATE INDEX "quotations_tenantId_customerId_idx" ON "quotations"("tenantId", "customerId");
CREATE INDEX "quotations_tenantId_status_idx" ON "quotations"("tenantId", "status");
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "quotation_items" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "quotationId" UUID NOT NULL,
  "productId" UUID NOT NULL,
  "lineNumber" INTEGER NOT NULL,
  "skuSnapshot" TEXT NOT NULL,
  "productNameSnapshot" TEXT NOT NULL,
  "unitSymbolSnapshot" TEXT NOT NULL,
  "hsnCodeSnapshot" TEXT,
  "quantity" DECIMAL(14,4) NOT NULL,
  "unitPrice" DECIMAL(14,2) NOT NULL,
  "priceOverrideReason" TEXT,
  "discountType" TEXT NOT NULL DEFAULT 'NONE',
  "discountValue" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "discountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "allocatedDocDiscount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "taxableAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "taxRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
  "taxAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "cgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "sgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "igstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "lineTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
  CONSTRAINT "quotation_items_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "quotation_items_tenantId_quotationId_idx" ON "quotation_items"("tenantId", "quotationId");
ALTER TABLE "quotation_items" ADD CONSTRAINT "quotation_items_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "quotation_items" ADD CONSTRAINT "quotation_items_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "quotations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "quotation_status_history" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "quotationId" UUID NOT NULL,
  "fromStatus" "QuotationStatus",
  "toStatus" "QuotationStatus" NOT NULL,
  "changedByUserId" UUID,
  "reason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "quotation_status_history_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "quotation_status_history_tenantId_quotationId_idx" ON "quotation_status_history"("tenantId", "quotationId");
ALTER TABLE "quotation_status_history" ADD CONSTRAINT "quotation_status_history_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "quotation_status_history" ADD CONSTRAINT "quotation_status_history_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "quotations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RLS Policies
ALTER TABLE "quotations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "quotations" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_quotations" ON "quotations"
  USING ("tenantId"::text = current_setting('app.current_tenant_id', true))
  WITH CHECK ("tenantId"::text = current_setting('app.current_tenant_id', true));

ALTER TABLE "quotation_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "quotation_items" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_quotation_items" ON "quotation_items"
  USING ("tenantId"::text = current_setting('app.current_tenant_id', true))
  WITH CHECK ("tenantId"::text = current_setting('app.current_tenant_id', true));

ALTER TABLE "quotation_status_history" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "quotation_status_history" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_quotation_status_history" ON "quotation_status_history"
  USING ("tenantId"::text = current_setting('app.current_tenant_id', true))
  WITH CHECK ("tenantId"::text = current_setting('app.current_tenant_id', true));
