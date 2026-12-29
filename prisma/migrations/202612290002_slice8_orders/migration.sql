-- Slice 8 & 9: Order, OrderItem, OrderStatusHistory + PostgreSQL RLS

CREATE TYPE "OrderSource" AS ENUM ('DIRECT', 'QUOTATION');
CREATE TYPE "OrderStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'CONFIRMED', 'PROCESSING', 'READY_FOR_DISPATCH', 'DISPATCHED', 'DELIVERED', 'CANCELLED');

CREATE TABLE "orders" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "orderNumber" TEXT NOT NULL,
  "customerId" UUID NOT NULL,
  "source" "OrderSource" NOT NULL DEFAULT 'DIRECT',
  "sourceQuotationId" UUID,
  "assignedSalespersonId" UUID,
  "createdByUserId" UUID,
  "updatedByUserId" UUID,
  "status" "OrderStatus" NOT NULL DEFAULT 'DRAFT',
  "orderDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "requestedDeliveryDate" TIMESTAMP(3),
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
  "customerNotes" TEXT,
  "internalNotes" TEXT,
  "cancellationReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "orders_sourceQuotationId_key" ON "orders"("sourceQuotationId");
CREATE UNIQUE INDEX "orders_tenantId_orderNumber_key" ON "orders"("tenantId", "orderNumber");
CREATE INDEX "orders_tenantId_customerId_idx" ON "orders"("tenantId", "customerId");
CREATE INDEX "orders_tenantId_status_idx" ON "orders"("tenantId", "status");
CREATE INDEX "orders_tenantId_orderDate_idx" ON "orders"("tenantId", "orderDate");
ALTER TABLE "orders" ADD CONSTRAINT "orders_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "orders" ADD CONSTRAINT "orders_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "orders" ADD CONSTRAINT "orders_sourceQuotationId_fkey" FOREIGN KEY ("sourceQuotationId") REFERENCES "quotations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "order_items" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "orderId" UUID NOT NULL,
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
  CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "order_items_tenantId_orderId_idx" ON "order_items"("tenantId", "orderId");
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "order_status_history" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "orderId" UUID NOT NULL,
  "fromStatus" "OrderStatus",
  "toStatus" "OrderStatus" NOT NULL,
  "changedByUserId" UUID,
  "reason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "order_status_history_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "order_status_history_tenantId_orderId_idx" ON "order_status_history"("tenantId", "orderId");
ALTER TABLE "order_status_history" ADD CONSTRAINT "order_status_history_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "order_status_history" ADD CONSTRAINT "order_status_history_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RLS Policies
ALTER TABLE "orders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "orders" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_orders" ON "orders"
  USING ("tenantId"::text = current_setting('app.current_tenant_id', true))
  WITH CHECK ("tenantId"::text = current_setting('app.current_tenant_id', true));

ALTER TABLE "order_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "order_items" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_order_items" ON "order_items"
  USING ("tenantId"::text = current_setting('app.current_tenant_id', true))
  WITH CHECK ("tenantId"::text = current_setting('app.current_tenant_id', true));

ALTER TABLE "order_status_history" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "order_status_history" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_order_status_history" ON "order_status_history"
  USING ("tenantId"::text = current_setting('app.current_tenant_id', true))
  WITH CHECK ("tenantId"::text = current_setting('app.current_tenant_id', true));
