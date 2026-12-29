-- Slice 2: Business Profile fields on tenants + TenantInvitation table with RLS

ALTER TABLE "tenants"
  ADD COLUMN "legalName" TEXT,
  ADD COLUMN "businessEmail" TEXT,
  ADD COLUMN "phone" TEXT,
  ADD COLUMN "gstin" TEXT,
  ADD COLUMN "billingAddress" TEXT,
  ADD COLUMN "state" TEXT,
  ADD COLUMN "pinCode" TEXT,
  ADD COLUMN "logoDataUrl" TEXT,
  ADD COLUMN "financialYearStartMonth" INTEGER NOT NULL DEFAULT 4;

CREATE TABLE "tenant_invitations" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "email" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "role" "TenantRole" NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "invitedByUserId" UUID,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "acceptedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "tenant_invitations_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "tenant_invitations_tokenHash_key" ON "tenant_invitations"("tokenHash");
CREATE INDEX "tenant_invitations_tenantId_email_idx" ON "tenant_invitations"("tenantId", "email");

ALTER TABLE "tenant_invitations"
  ADD CONSTRAINT "tenant_invitations_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "tenant_invitations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tenant_invitations" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_invitations" ON "tenant_invitations"
  USING ("tenantId"::text = current_setting('app.current_tenant_id', true))
  WITH CHECK ("tenantId"::text = current_setting('app.current_tenant_id', true));
