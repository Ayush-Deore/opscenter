-- Slice 3: TenantSequence, Customer, CustomerContact, CustomerAddress + PostgreSQL RLS

CREATE TYPE "CustomerType" AS ENUM ('RETAILER', 'DEALER', 'DISTRIBUTOR', 'RESELLER', 'BUSINESS_OTHER');
CREATE TYPE "CustomerStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'BLOCKED');
CREATE TYPE "SequenceEntityType" AS ENUM ('CUSTOMER', 'QUOTATION', 'ORDER');

CREATE TABLE "tenant_sequences" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "entityType" "SequenceEntityType" NOT NULL,
  "prefix" TEXT NOT NULL,
  "nextNumber" INTEGER NOT NULL DEFAULT 1,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "tenant_sequences_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "tenant_sequences_tenantId_entityType_key" ON "tenant_sequences"("tenantId", "entityType");
ALTER TABLE "tenant_sequences" ADD CONSTRAINT "tenant_sequences_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "customers" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "customerCode" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "normalizedName" TEXT NOT NULL,
  "customerType" "CustomerType" NOT NULL DEFAULT 'RETAILER',
  "gstin" TEXT,
  "pan" TEXT,
  "status" "CustomerStatus" NOT NULL DEFAULT 'ACTIVE',
  "primaryContactName" TEXT,
  "phone" TEXT,
  "email" TEXT,
  "paymentTerms" TEXT,
  "creditLimit" DECIMAL(14,2),
  "notes" TEXT,
  "leadSource" TEXT,
  "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "assignedSalespersonId" UUID,
  "createdByUserId" UUID,
  "lastActivityAt" TIMESTAMP(3),
  "archivedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "customers_tenantId_customerCode_key" ON "customers"("tenantId", "customerCode");
CREATE INDEX "customers_tenantId_status_idx" ON "customers"("tenantId", "status");
CREATE INDEX "customers_tenantId_normalizedName_idx" ON "customers"("tenantId", "normalizedName");
CREATE INDEX "customers_tenantId_assignedSalespersonId_idx" ON "customers"("tenantId", "assignedSalespersonId");
ALTER TABLE "customers" ADD CONSTRAINT "customers_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "customers" ADD CONSTRAINT "customers_assignedSalespersonId_fkey" FOREIGN KEY ("assignedSalespersonId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "customers" ADD CONSTRAINT "customers_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "customer_contacts" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "customerId" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "designation" TEXT,
  "phone" TEXT,
  "email" TEXT,
  "isPrimary" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "customer_contacts_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "customer_contacts_tenantId_customerId_idx" ON "customer_contacts"("tenantId", "customerId");
ALTER TABLE "customer_contacts" ADD CONSTRAINT "customer_contacts_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "customer_contacts" ADD CONSTRAINT "customer_contacts_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "customer_addresses" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "customerId" UUID NOT NULL,
  "label" TEXT,
  "addressLine1" TEXT NOT NULL,
  "addressLine2" TEXT,
  "city" TEXT NOT NULL,
  "state" TEXT NOT NULL,
  "pinCode" TEXT,
  "country" TEXT NOT NULL DEFAULT 'India',
  "isDefaultBilling" BOOLEAN NOT NULL DEFAULT false,
  "isDefaultShipping" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "customer_addresses_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "customer_addresses_tenantId_customerId_idx" ON "customer_addresses"("tenantId", "customerId");
ALTER TABLE "customer_addresses" ADD CONSTRAINT "customer_addresses_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "customer_addresses" ADD CONSTRAINT "customer_addresses_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RLS Policies
ALTER TABLE "tenant_sequences" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tenant_sequences" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_sequences" ON "tenant_sequences"
  USING ("tenantId"::text = current_setting('app.current_tenant_id', true))
  WITH CHECK ("tenantId"::text = current_setting('app.current_tenant_id', true));

ALTER TABLE "customers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "customers" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_customers" ON "customers"
  USING ("tenantId"::text = current_setting('app.current_tenant_id', true))
  WITH CHECK ("tenantId"::text = current_setting('app.current_tenant_id', true));

ALTER TABLE "customer_contacts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "customer_contacts" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_customer_contacts" ON "customer_contacts"
  USING ("tenantId"::text = current_setting('app.current_tenant_id', true))
  WITH CHECK ("tenantId"::text = current_setting('app.current_tenant_id', true));

ALTER TABLE "customer_addresses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "customer_addresses" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_customer_addresses" ON "customer_addresses"
  USING ("tenantId"::text = current_setting('app.current_tenant_id', true))
  WITH CHECK ("tenantId"::text = current_setting('app.current_tenant_id', true));
