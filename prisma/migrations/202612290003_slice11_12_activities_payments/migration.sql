-- Slices 11 & 12: Activity & PaymentRecord + PostgreSQL RLS

CREATE TYPE "ActivityType" AS ENUM ('CALL', 'MEETING', 'VISIT', 'EMAIL', 'NOTE', 'FOLLOW_UP');
CREATE TYPE "ActivityStatus" AS ENUM ('OPEN', 'COMPLETED', 'CANCELLED');
CREATE TYPE "ActivityPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH');
CREATE TYPE "PaymentMethod" AS ENUM ('BANK_TRANSFER', 'UPI', 'CHEQUE', 'CASH', 'CARD', 'OTHER');

CREATE TABLE "activities" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "customerId" UUID NOT NULL,
  "assignedUserId" UUID,
  "createdByUserId" UUID,
  "type" "ActivityType" NOT NULL DEFAULT 'NOTE',
  "status" "ActivityStatus" NOT NULL DEFAULT 'OPEN',
  "priority" "ActivityPriority" NOT NULL DEFAULT 'MEDIUM',
  "subject" TEXT NOT NULL,
  "notes" TEXT,
  "dueAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "activities_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "activities_tenantId_customerId_idx" ON "activities"("tenantId", "customerId");
CREATE INDEX "activities_tenantId_status_dueAt_idx" ON "activities"("tenantId", "status", "dueAt");
CREATE INDEX "activities_tenantId_assignedUserId_idx" ON "activities"("tenantId", "assignedUserId");
ALTER TABLE "activities" ADD CONSTRAINT "activities_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "activities" ADD CONSTRAINT "activities_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "payment_records" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "orderId" UUID,
  "externalInvoiceRef" TEXT,
  "amount" DECIMAL(14,2) NOT NULL,
  "paymentDate" TIMESTAMP(3) NOT NULL,
  "method" "PaymentMethod" NOT NULL DEFAULT 'BANK_TRANSFER',
  "referenceNumber" TEXT,
  "notes" TEXT,
  "isReversal" BOOLEAN NOT NULL DEFAULT false,
  "reversedPaymentId" UUID,
  "reversalReason" TEXT,
  "recordedByUserId" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_records_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "payment_records_tenantId_orderId_idx" ON "payment_records"("tenantId", "orderId");
CREATE INDEX "payment_records_tenantId_paymentDate_idx" ON "payment_records"("tenantId", "paymentDate");
ALTER TABLE "payment_records" ADD CONSTRAINT "payment_records_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payment_records" ADD CONSTRAINT "payment_records_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RLS Policies
ALTER TABLE "activities" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "activities" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_activities" ON "activities"
  USING ("tenantId"::text = current_setting('app.current_tenant_id', true))
  WITH CHECK ("tenantId"::text = current_setting('app.current_tenant_id', true));

ALTER TABLE "payment_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "payment_records" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_payment_records" ON "payment_records"
  USING ("tenantId"::text = current_setting('app.current_tenant_id', true))
  WITH CHECK ("tenantId"::text = current_setting('app.current_tenant_id', true));
