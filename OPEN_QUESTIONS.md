# Open Questions, Contradictions & Provisional Assumptions

**Source PRD:** [Wholesale_CRM_PRD_Antigravity.md](file:///c:/AyushDD/code/layersdeep/opscenter/Wholesale_CRM_PRD_Antigravity.md)  
**Date:** 2026-12-27

---

## 1. Architectural & Specification Gaps Found in PRD

| ID | Topic | Observation / Contradiction | Provisional Default (for Slice 0–6) | Needs Confirmation By |
|---|---|---|---|---|
| **A1** | **Backend Architecture** | PRD §15 suggests "Next.js + TypeScript" and "NestJS or a clearly modular Node.js backend". | Use a **Next.js App Router modular monolith** (`src/modules/*`) with PostgreSQL + Prisma to minimize boilerplate and ship slices faster. | Before Slice 0 |
| **A2** | **Documentation File Names** | PRD §1 lists `context.md`, `capabilities.md`, `architecture.md`, `security.md`, `testplan.md`, `tasks.md`; PRD §21 lists `PRD.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`, `IMPLEMENTATION_PLAN.md`, `OPEN_QUESTIONS.md`, `CHANGELOG.md`. | Maintain the §21 uppercase set (`IMPLEMENTATION_PLAN.md`, `OPEN_QUESTIONS.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`, `CHANGELOG.md`) plus `context.md` for per-change notes. | Before Slice 0 |
| **A3** | **Accounts Executive Role Scope in MVP** | PRD §4.1 includes `Accounts Executive` ("View commercial records and, in a later phase, record payments"), while Payment Tracking (§5.9) is P1. | Include `ACCOUNTS_EXECUTIVE` role in Slice 2 with read-only access to customers, quotations, and orders until Slice 12. | Slice 2 |
| **A4** | **Sales Executive Visibility Scope** | PRD §4.1 & §5.6 imply Sales Executives work on assigned customers, but it's unclear if they can view unassigned/other salespeople's customers or orders. | Default `SALES_EXECUTIVE` to viewing/editing only their assigned customers/quotations/orders (configurable later). | Slice 2 / Slice 3 |
| **A5** | **Document-Level Discount & Tax Order** | PRD §10 says "Document-level discount only if approved" and "Define whether discounts apply before tax and how rounding works." | Enable line-level discounts before tax; disable document-level discount in Slice 6–7 unless explicitly approved; round grand total to 2 decimals (half-up). | Slice 6 |
| **A6** | **GST Intra-State vs Inter-State Logic** | PRD §10 mentions CGST+SGST vs IGST based on seller and buyer state, while also warning against assuming tax applicability. | Derive intra-state (CGST+SGST split 50/50) vs inter-state (IGST) from tenant state vs customer billing/shipping state, but allow manual tax-rate override per line. | Slice 6 |
| **A7** | **Quantity-Based Price Tiers** | PRD §5.3 says "if feasible in the MVP" and §19 Q8 marks it for discovery. | Model `PriceListItem` cleanly so min-quantity tiers can be added without breaking schema, but keep MVP UI to single unit price per price list item unless confirmed. | Slice 5 |
| **A8** | **Multi-Tenant User Membership UX** | PRD §4.1 says MVP may use one active tenant context per login, while data model should allow multiple tenants. | Implement `TenantMembership` table (many-to-many `User` ↔ `Tenant`), with a simple workspace switcher or single active `tenant_id` in session. | Slice 1 |

---

## 2. Product Discovery Questions (from PRD §19)

| ID | Question | Provisional Assumption | Target Slice to Finalize |
|---|---|---|---|
| **Q1** | Is the product initially for Indian businesses only? | India-first (INR, `Asia/Kolkata`, optional GSTIN/HSN), configurable for expansion. | Slice 2 |
| **Q2** | Can a user belong to multiple businesses? | Supported in schema (`TenantMembership`); single active workspace per session in MVP. | Slice 1 |
| **Q3** | Are branches required in the first release? | `Branch` table provisioned in schema; no branch-switching UI in MVP. | Slice 2 |
| **Q4** | Are multiple warehouses required? | Out of scope for MVP. | Post-MVP |
| **Q5** | Who creates orders? | Tenant employees only; retailer portal is out of scope. | Slice 8 |
| **Q6** | Are quotations mandatory before orders? | No; support both direct orders and quotation-to-order conversion. | Slice 8 |
| **Q7** | Can prices differ by customer? | Yes, via assigned `PriceList` and `CustomerPriceOverride`. | Slice 5 |
| **Q8** | Are quantity-based discounts needed? | Confirm during discovery (see A7). | Slice 5 |
| **Q9** | Is GST calculation required in MVP? | Configurable tax calculation; not a statutory tax-invoice system. | Slice 6 |
| **Q10** | Are payment records required immediately? | P1 (Slice 12), validate with pilot users. | Slice 12 |
| **Q11** | Which accounting software must be integrated? | Undecided; keep clean module boundaries. | Post-MVP |
| **Q12** | Is WhatsApp integration required in MVP? | No; manual PDF sharing in MVP. | Post-MVP |
| **Q13** | What are expected users and records per tenant? | Collect before infrastructure sizing. | Slice 13 |
| **Q14** | What subscription plans and limits will apply? | Undecided; provision `Tenant` plan/status fields without billing gateway. | Slice 1 / Slice 13 |
| **Q15** | Does each business need approval workflows? | Controlled order state machine in Slice 9; configurable approvals later. | Slice 9 |
