# Product Requirements Document (PRD)
# Wholesale CRM & Order Management SaaS

**Document status:** Draft for product discovery and implementation planning  
**Version:** 0.1  
**Prepared for:** Layersdeep  
**Target implementation environment:** Google Antigravity  
**Working product name:** Wholesale CRM (final name TBD)  
**Initial market:** General wholesalers and distributors  
**Business model:** Multi-tenant SaaS  
**Initial release:** CRM + quotations + order management

---

## 1. Instructions for Antigravity

Treat this document as the product source of truth for the initial implementation.

Before writing code:

1. Inspect the existing repository, project structure, installed dependencies, conventions, and current implementation.
2. Do not replace or rewrite existing code simply because a different structure is preferred.
3. Identify any existing features that already satisfy requirements in this document.
4. Produce an implementation plan with milestones, dependencies, database changes, risks, and test strategy.
5. Identify contradictions, missing decisions, and assumptions. Do not silently invent business rules.
6. Present the plan before making broad architectural changes.
7. Implement in small, testable milestones. Keep the application runnable after each milestone.
8. Add migrations, validation, authorization checks, error handling, and tests alongside each feature.
9. Do not use mock data as a substitute for a working backend in production flows. Clearly label seed/demo data.
10. Keep this PRD updated if an approved product decision changes.
11. Maintain a context.md with brief notes per change, so that it has context for future changes.
12. Prefer modular, layered architecture. Avoid large, monolithic files. Keep files small and focused.
13. Maintain a capabilities.md, architecture.md, security.md, testplan.md, tasks.md.

When a requirement is not fully specified, use the assumptions in this document only as provisional defaults. Record decisions that need product-owner confirmation in an `OPEN_QUESTIONS.md` file.

### Required initial Antigravity output

Before implementation, return:

- Repository and stack assessment.
- Proposed architecture and module boundaries.
- Proposed database entities and relationships.
- Tenant-isolation strategy.
- Authentication and authorization approach.
- Milestone-by-milestone implementation plan.
- Risks, dependencies, and open questions.
- Test plan.

Do not start a full implementation until the plan has been reviewed.

---

## 2. Product overview

### 2.1 Product vision

Build a simple, reliable, multi-tenant SaaS platform that helps wholesalers and distributors manage business customers, sales relationships, product catalogues, quotations, and orders from one centralized workspace.

The product should reduce dependence on disconnected spreadsheets, phone calls, messaging apps, and manual registers while giving business owners and sales teams clear visibility into their sales operations.

### 2.2 Product positioning

**A wholesale sales and relationship management platform that simplifies how distributors manage customers, quotations, and orders.**

This is not intended to be a full ERP or accounting package in its first release.

### 2.3 Problem statement

Many small and mid-sized wholesalers manage customer information, pricing, quotations, and orders through disconnected tools and informal processes. This can result in:

- Customer records being duplicated or incomplete.
- Purchase history being difficult to retrieve.
- Different prices being quoted to the same customer.
- Orders being missed, delayed, or entered incorrectly.
- Limited visibility into quotation conversion and order status.
- Sales activity depending heavily on individual employees.
- Business owners lacking a reliable overview of sales operations.

The product should centralize these workflows without imposing the complexity of a large ERP system.

### 2.4 Target customers

Initial target segment:

- Small and mid-sized wholesale businesses.
- General distributors and stockists.
- Businesses selling to retailers, dealers, resellers, and other businesses.
- Businesses with owner-led sales teams or a small sales/operations staff.
- Businesses currently using spreadsheets, messaging apps, registers, or basic business software.

The initial product should be industry-agnostic while allowing configurable product attributes, units, pricing, and workflows.

### 2.5 Product principles

1. **Simple before comprehensive:** Make everyday customer and order tasks fast.
2. **Tenant isolation by design:** A business must never access another business's data.
3. **Configurable common core:** Support different wholesale workflows without building a separate application for every industry.
4. **Operational clarity:** Every quotation and order must have a clear owner, status, and history.
5. **Reliable records:** Preserve meaningful audit history for important business actions.
6. **Responsive experience:** Core workflows must work on desktop, tablet, and mobile browsers.
7. **Integration-ready:** Keep clean boundaries for future accounting, messaging, and retailer-portal integrations.

---

## 3. Goals and success measures

### 3.1 Product goals

- Let a business onboard and configure its workspace.
- Let authorized employees manage customer accounts and contacts.
- Maintain a reusable product catalogue.
- Support customer-specific pricing and basic bulk pricing.
- Create, send, revise, and convert quotations into orders.
- Create and track orders through a defined lifecycle.
- Show customer purchase and interaction history.
- Give owners and managers a useful sales-operations dashboard.
- Support multiple independent businesses on one SaaS platform.

### 3.2 Initial success measures

Instrument the application so the product team can measure:

- Time taken to create a customer.
- Time taken to create a quotation.
- Time taken to create an order.
- Number of active customers per tenant.
- Quotations created and quotation-to-order conversion rate.
- Orders by status and average time in each status.
- Weekly active users per tenant.
- Percentage of customer and product records imported successfully.

Do not fabricate analytics. Every metric shown in the UI must be calculated from real persisted data or clearly identified as demo data.

### 3.3 Non-goals for the initial release

The following are explicitly out of scope unless separately approved:

- Full accounting or bookkeeping.
- General ledger and financial statements.
- GST return filing.
- Full tax-invoice and e-invoicing compliance.
- Warehouse management and stock movement accounting.
- Procurement and supplier management.
- Manufacturing, BOM, or production planning.
- Payroll and HR.
- Route optimization and GPS field tracking.
- Native iOS or Android applications.
- Customer-facing retailer ordering portal.
- WhatsApp automation or conversational ordering.
- AI-based demand forecasting or credit scoring.
- Complex commission and incentive calculations.

The architecture may allow future integrations, but do not build these features as part of the MVP.

---

## 4. Users, roles, and permissions

The application has two levels of administration:

1. **Platform administration:** Layersdeep operates the SaaS platform.
2. **Tenant administration:** Each wholesale business manages its own workspace and employees.

Platform administrators must not receive unrestricted access to tenant commercial data by default. Any exceptional support access must be explicitly authorized, time-limited where possible, and audited.

### 4.1 Initial tenant roles

| Role | Responsibilities |
|---|---|
| Owner / Tenant Admin | Business settings, users, customers, products, quotations, orders, reports, and permissions |
| Sales Manager | Sales team, customer assignments, quotations, orders, and sales reports |
| Sales Executive | Assigned customers, customer activities, quotations, and order creation |
| Operations Manager | Review and process orders, update fulfilment statuses |
| Accounts Executive | View commercial records and, in a later phase, record payments |

A tenant may have one or more users. A user may belong to more than one tenant in the future, but the MVP may initially support one active tenant context per login if this simplifies implementation. The data model should not make multi-tenant membership impossible.

### 4.2 Authorization requirements

- Use role-based access control (RBAC).
- Enforce permissions on the server/API, not only by hiding UI elements.
- Apply tenant scoping to every tenant-owned query and mutation.
- Prevent users from changing their tenant context by manipulating request parameters.
- Restrict employee management and business settings to authorized roles.
- Restrict sensitive actions such as deleting records, changing prices, cancelling confirmed orders, and changing permissions.
- Record important actions in an audit log.
- Deny access by default when a permission is not explicitly granted.

Create a permission matrix during implementation and test it for every role.

---

## 5. Core product modules

## 5.1 Authentication and tenant onboarding — P0

### Requirements

- Secure sign-in and sign-out.
- Password reset or equivalent account-recovery flow.
- Tenant creation and initial owner setup.
- Business profile setup.
- Invite or create employees.
- Assign roles.
- Session expiration and secure session handling.
- Tenant context resolution after authentication.
- Basic account and workspace settings.

### Business profile fields

- Legal/business name.
- Display name.
- Business email.
- Phone number.
- GSTIN (optional at onboarding; validate format when supplied).
- Billing address.
- State and PIN code.
- Default currency (INR initially).
- Time zone (Asia/Kolkata default for initial India-focused deployment).
- Logo (optional).
- Financial year start (configurable; do not hard-code calculations to one financial year).

### Acceptance criteria

- A new business can create an isolated workspace.
- The first user becomes the tenant owner.
- A user from one tenant cannot access another tenant's records.
- Business profile changes persist and are reflected in generated quotations.
- Unauthorized users cannot manage tenant users or settings.

## 5.2 Customer management / CRM — P0

### Customer types

Support configurable customer categories, with initial defaults:

- Retailer.
- Dealer.
- Distributor.
- Reseller.
- Business / Other.

Do not hard-code the application so that only these categories can ever exist.

### Customer record fields

**Business identity**
- Customer/business name.
- Customer code (unique within tenant).
- Customer type.
- GSTIN (optional).
- PAN or other tax identifier (optional; handle securely and only if required).
- Status: Active, Inactive, Blocked.

**Contact information**
- Primary contact person.
- Phone number.
- Email address.
- Additional contacts (multiple contacts per customer).

**Addresses**
- Billing address.
- One or more shipping addresses.
- State, city, PIN code, country.
- Mark a default billing and shipping address.

**Commercial information**
- Assigned price list (optional).
- Payment terms (informational in MVP).
- Credit limit (optional informational field; do not implement automated credit approval in MVP).
- Notes.

**Relationship management**
- Assigned salesperson.
- Tags.
- Lead/source field (optional).
- Created date and created-by user.
- Last activity date.
- Customer activity timeline.

### Customer capabilities

- Create, view, edit, archive, and search customers.
- Filter by type, status, salesperson, and tags.
- Search by name, customer code, phone, email, or GSTIN.
- View customer details in a 360-degree profile.
- View quotations and orders associated with the customer.
- View interaction notes and follow-up activities.
- Add multiple contacts and addresses.
- Import customers using CSV/XLSX template.
- Export filtered customer records.
- Detect likely duplicates using tenant-scoped identifiers such as GSTIN, phone, and normalized business name. Warn users; do not automatically merge records.

### Customer 360 profile

The profile should have clear sections or tabs:

- Overview.
- Contacts and addresses.
- Quotations.
- Orders.
- Activity timeline.
- Notes.

The overview should show useful relationship context without claiming to show accounting balances that are not synchronized from an authoritative accounting system.

### Acceptance criteria

- Authorized users can create and update customers.
- Customer codes are unique within a tenant.
- A customer can have multiple contacts and shipping addresses.
- Customer details show only records belonging to the active tenant.
- Customer order and quotation history is linked correctly.
- Import validation identifies invalid rows and duplicate candidates before committing records.

## 5.3 Product catalogue and pricing — P0

The product catalogue is required for quotations and orders. It is not a full inventory system.

### Product fields

- Product name.
- SKU / product code (unique within tenant).
- Category.
- Brand (optional).
- Description.
- Unit of measurement.
- HSN/SAC code (optional; useful for India-focused tax configuration).
- Tax rate / tax category.
- Base selling price.
- Minimum order quantity (optional).
- Product image (optional).
- Active / Inactive status.
- Created and updated timestamps.

### Units and packaging

Support configurable units such as:

- Piece.
- Box.
- Carton.
- Packet.
- Kilogram.
- Gram.
- Litre.
- Metre.
- Dozen.

Do not assume every product uses the same unit. Consider a unit-conversion model for future use, but do not implement complex inventory conversions in the MVP without a confirmed requirement.

### Pricing

- Each tenant has its own product catalogue.
- Support a default/base selling price.
- Support named price lists.
- Allow a customer to be assigned a price list.
- Support customer-specific product price overrides where required.
- Support quantity-based price tiers as a configurable capability if feasible in the MVP.
- Show the effective price when a product is added to a quotation or order.
- Allow authorized users to override a line price with a reason or audit event.
- Snapshot product name, SKU, unit, tax rate, and unit price onto quotation/order line items so historical documents do not change when the catalogue is edited.

### Acceptance criteria

- Users can create, edit, deactivate, search, and filter products.
- SKU uniqueness is enforced within a tenant.
- Price list assignments affect the suggested price in quotation/order creation.
- Historical quotations and orders retain their original item descriptions and prices.
- Inactive products cannot be added to new documents, but remain visible on historical records.

## 5.4 Quotations — P0

### Quotation workflow

1. User creates a quotation for a customer.
2. User selects billing/shipping details.
3. User adds products, quantities, and prices.
4. System calculates line totals, discounts, taxes, and grand total.
5. User adds validity date, notes, and terms.
6. User saves a draft.
7. User issues the quotation.
8. User can generate/download a PDF and share it manually.
9. User updates the quotation status as the customer responds.
10. An accepted quotation can be converted into an order.

### Quotation statuses

- Draft.
- Sent.
- Accepted.
- Rejected.
- Expired.
- Converted.
- Cancelled.

### Quotation requirements

- Tenant-specific quotation numbering with configurable prefix.
- Customer selection.
- Multiple line items.
- Quantity, unit, unit price, discount, tax, and line total.
- Document-level discount only if approved in the final calculation rules.
- Valid-until date.
- Terms and conditions.
- Internal notes (never shown on customer PDF).
- Customer-visible notes.
- PDF generation with tenant branding and business details.
- Status history.
- Duplicate quotation or create a new version where appropriate.
- Convert an accepted quotation to an order without re-entering line items.
- Prevent accidental duplicate order conversion.

### Acceptance criteria

- Totals are calculated consistently on the server.
- Client-submitted totals are never trusted as authoritative.
- A quotation PDF matches the persisted quotation snapshot.
- Converting a quotation creates one linked order and cannot create duplicates through repeated requests.
- Internal notes are never exposed in customer-facing PDFs.
- Issued quotations retain a stable historical snapshot.

## 5.5 Order management — P0

### Order creation

Orders may be created:

- Directly by an authorized employee.
- By converting an accepted quotation.

The customer-facing retailer portal is not part of the MVP.

### Order fields

- Tenant.
- Order number.
- Customer.
- Source: Direct or Quotation.
- Linked quotation (optional).
- Order date.
- Requested delivery date (optional).
- Billing address snapshot.
- Shipping address snapshot.
- Assigned salesperson.
- Line items.
- Subtotal.
- Discount.
- Tax breakdown.
- Grand total.
- Customer-visible notes.
- Internal notes.
- Status.
- Created-by and updated-by users.

### Initial order statuses

Use a controlled state machine:

1. Draft.
2. Submitted.
3. Confirmed.
4. Processing.
5. Ready for Dispatch.
6. Dispatched.
7. Delivered.
8. Cancelled.

Define allowed transitions. Do not allow arbitrary status changes from the client.

Suggested transition rules:

- Draft → Submitted or Cancelled.
- Submitted → Confirmed or Cancelled.
- Confirmed → Processing or Cancelled (permission-controlled).
- Processing → Ready for Dispatch.
- Ready for Dispatch → Dispatched.
- Dispatched → Delivered.
- Delivered is terminal in the MVP.
- Cancellation after confirmation requires an authorized role and a reason.

The product owner may adjust these transitions after discovery with actual wholesalers.

### Order capabilities

- Create and edit draft orders.
- Submit orders for processing.
- Confirm or reject/return orders according to configured permissions.
- Assign salesperson.
- Track order status and status history.
- Search and filter orders by number, customer, date, salesperson, and status.
- View order details and line items.
- Generate a printable order summary/PDF.
- Duplicate an order as a starting point for a repeat order.
- Cancel an order with a recorded reason.
- View all orders from the customer profile.
- Preserve historical line-item and address snapshots.

### Important boundary

An order is not an invoice. Do not label an order document as a tax invoice. Do not claim inventory has been reserved or deducted unless an inventory module/integration is implemented.

### Acceptance criteria

- Every order has a unique tenant-scoped order number.
- Every order belongs to exactly one tenant and customer.
- Status transitions are validated on the server.
- Every status change records user, timestamp, previous status, new status, and optional reason.
- Quotation conversion preserves line items and commercial values.
- Repeated conversion requests cannot create duplicate orders.
- Historical orders remain readable if a customer or product is later archived.

## 5.6 Dashboard — P0

Provide a role-aware dashboard.

### Owner / Tenant Admin dashboard

- Orders created in selected period.
- Total order value for selected period.
- Orders by status.
- New customers in selected period.
- Quotations created.
- Accepted/converted quotations.
- Recent orders.
- Recent customer activity.
- Top customers by order value (based on actual order data).
- Follow-ups due, when activity/follow-up functionality is enabled.

### Sales Manager dashboard

- Team order activity.
- Orders by salesperson.
- Assigned customer overview.
- Quotations and conversion.
- Pending order actions.

### Sales Executive dashboard

- Assigned customers.
- Recent orders created by the salesperson.
- Their quotations and order activity.
- Follow-ups due, when enabled.

### Dashboard rules

- Date range filters must work.
- Tenant and role scoping must apply to every metric.
- Currency formatting must respect tenant settings.
- Empty states must explain what data is needed.
- Do not display fabricated percentages or trend indicators.
- Clearly distinguish order value from recognized revenue. The MVP should label it as order value unless revenue recognition is implemented.

## 5.7 Activities and follow-ups — P1

This module may be implemented after the core customer, quotation, and order workflows are stable.

Activity types:

- Call.
- Meeting.
- Visit.
- Email.
- Note.
- Follow-up.

Requirements:

- Log an activity against a customer.
- Assign a follow-up to a user.
- Set due date and priority.
- Mark completed or cancelled.
- Display activities in the customer timeline.
- Filter activities by owner, due date, and status.
- Show overdue and upcoming follow-ups.

## 5.8 Sales team management — P1

- Invite employees.
- Assign roles.
- Activate/deactivate employee access.
- Assign customers to salespeople.
- Filter customers and orders by salesperson.
- Provide basic salesperson activity reporting.

Do not implement GPS tracking, route planning, or payroll in the MVP.

## 5.9 Payment tracking — P1 / discovery-dependent

A lightweight payment-recording capability may be added after core order management.

It must not be presented as a full accounting ledger.

Potential requirements:

- Record a payment against an order or external invoice reference.
- Amount, date, method, reference number, and notes.
- Support partial payments.
- Maintain a payment history.
- Allow authorized corrections with audit history.
- Clearly identify whether the amount due is calculated from this application or synchronized from an external accounting system.

Do not calculate authoritative customer outstanding balances from orders alone. Orders may not have been invoiced, and payments may be recorded elsewhere.

---

## 6. Key user journeys

### Journey A: Business onboarding

1. Business owner visits sign-up.
2. Creates account.
3. Verifies email or completes the configured authentication flow.
4. Creates business workspace.
5. Enters business profile and GST details if applicable.
6. Adds or invites employees.
7. Imports customers and products or creates them manually.
8. Reaches the business dashboard.

**Success condition:** The business can start creating customer records and quotations without support from Layersdeep.

### Journey B: Add a customer

1. User opens Customers.
2. Selects Add Customer.
3. Enters business details and primary contact.
4. Adds billing and shipping addresses.
5. Assigns customer type and salesperson.
6. Saves the customer.
7. System checks for likely duplicates and reports warnings.
8. Customer profile is available.

### Journey C: Create and issue a quotation

1. User selects a customer.
2. System loads the customer's applicable price list.
3. User adds products and quantities.
4. System calculates subtotal, discounts, taxes, and total.
5. User enters validity and terms.
6. User saves draft and reviews it.
7. User issues quotation and generates PDF.
8. User manually shares the PDF through their preferred channel.
9. User updates status based on customer response.

### Journey D: Convert quotation into an order

1. User opens an accepted quotation.
2. Selects Convert to Order.
3. System validates that it has not already been converted.
4. System creates an order with a link to the quotation.
5. Order enters the configured initial status.
6. User or operations staff processes the order.
7. Status changes are recorded in the order timeline.

### Journey E: Create a direct order

1. User selects New Order.
2. Selects customer.
3. Adds products and quantities.
4. Reviews effective pricing and tax.
5. Selects delivery address and requested date.
6. Saves as draft or submits.
7. Authorized staff confirms and processes the order.

---

## 7. Functional and non-functional requirements

### 7.1 Performance

Initial targets, subject to deployment and load testing:

- Common list and detail views should normally load within 2 seconds under expected operating conditions.
- Common API reads should normally respond within 500 ms at the application layer, excluding external services and heavy reports.
- Paginate large customer, product, quotation, and order lists.
- Add indexes based on real query patterns.
- Avoid loading entire tenant datasets into the browser.
- Generate PDFs and process imports asynchronously if they become slow or resource-intensive.

These are engineering targets, not guarantees before infrastructure and load testing.

### 7.2 Security

- HTTPS in all deployed environments.
- Secure password/session handling through a vetted authentication approach.
- Server-side authorization on every protected operation.
- Tenant isolation at database and application levels.
- Input validation and output encoding.
- Protection against SQL injection, XSS, CSRF, and common web vulnerabilities.
- Rate limiting on authentication and sensitive endpoints.
- Secure secrets management; never commit credentials or private keys.
- Audit logs for sensitive actions.
- Safe file upload validation, size limits, and access controls.
- Regular backups and documented restore procedure.
- Avoid storing sensitive personal data unless needed for the business workflow.

### 7.3 Reliability and data integrity

- Use database transactions for multi-step operations such as quotation conversion.
- Use idempotency or equivalent protection for actions that must not be duplicated.
- Use database constraints for tenant-scoped uniqueness and referential integrity.
- Soft-delete or archive important business records rather than hard-deleting them by default.
- Preserve historical document snapshots.
- Log errors with request correlation identifiers, without leaking secrets or unnecessary personal data.
- Provide meaningful error messages and recovery paths.

### 7.4 Accessibility and usability

- Responsive layouts.
- Keyboard-accessible forms and navigation.
- Clear labels and validation messages.
- Consistent status indicators.
- Confirmation for destructive or irreversible actions.
- Useful empty states.
- Fast keyboard-friendly data entry for products and order line items.

### 7.5 Localization

- Initial default locale: English.
- Initial default currency: INR.
- Time zone default: Asia/Kolkata.
- Store timestamps consistently (UTC recommended) and display in tenant time zone.
- Use configurable date, number, and currency formatting.
- GST-related fields and tax configuration should be India-ready, but do not claim statutory compliance without a separately validated tax/invoicing implementation.

---

## 8. Multi-tenant architecture requirements

### 8.1 Recommended tenancy model

Use a shared PostgreSQL database and shared schema with tenant-scoped rows for the initial product.

Every tenant-owned table must include `tenant_id`, except carefully justified global/reference tables.

Examples:

- customers
- customer_contacts
- customer_addresses
- products
- product_categories
- price_lists
- price_list_items
- quotations
- quotation_items
- orders
- order_items
- activities
- users/memberships (depending on authentication design)
- audit_logs

### 8.2 Isolation requirements

- Resolve tenant membership from the authenticated session/token and server-side membership data.
- Never trust a client-supplied `tenant_id` as proof of access.
- Apply tenant scope in the service/data-access layer.
- Use PostgreSQL Row Level Security where compatible with the selected connection-pooling and ORM approach.
- Ensure the application database role and transaction setup cannot accidentally bypass RLS.
- Add automated cross-tenant access tests for reads, updates, deletes, exports, and file access.
- Ensure background jobs carry and validate tenant context.
- Ensure generated PDFs and uploaded files are tenant-scoped.

### 8.3 Tenant configuration

Each tenant should eventually be able to configure:

- Business profile and logo.
- Currency and time zone.
- Document prefixes and numbering.
- Default tax settings.
- Product categories and units.
- Customer types.
- Price lists.
- Employee roles and permissions.
- Notification preferences.

Only implement settings required by the MVP; do not build a generic workflow builder.

---

## 9. Suggested domain model

Antigravity should validate and refine this model after inspecting the repository and selected ORM.

### Core entities

| Entity | Purpose |
|---|---|
| Tenant | A wholesale business workspace |
| User | Authenticated platform user |
| TenantMembership | User's membership and role in a tenant |
| Role / Permission | Access control |
| Branch | Optional business location; architecture provision |
| Customer | Retailer, dealer, distributor, or business customer |
| CustomerContact | One or more customer contacts |
| CustomerAddress | Billing and shipping addresses |
| CustomerTag | Customer segmentation |
| Product | Tenant-owned product catalogue item |
| ProductCategory | Product classification |
| UnitOfMeasure | Product selling unit |
| PriceList | Named pricing set |
| PriceListItem | Product price in a price list |
| CustomerPriceOverride | Optional customer-specific price |
| Quotation | Quotation header |
| QuotationItem | Snapshot of quoted product and price |
| Order | Order header |
| OrderItem | Snapshot of ordered product and price |
| OrderStatusHistory | Order lifecycle history |
| Activity | Customer interaction or follow-up |
| Attachment | Tenant-scoped file metadata |
| AuditLog | Important user/system actions |
| TenantSequence | Document numbering sequences |

### Relationship outline

- Tenant has many memberships, customers, products, quotations, orders, and settings.
- User has many tenant memberships.
- Customer has many contacts, addresses, activities, quotations, and orders.
- Product belongs to a tenant and may belong to a category.
- PriceList belongs to a tenant and has many PriceListItems.
- Customer may be assigned a PriceList and may have price overrides.
- Quotation belongs to a tenant and customer; it has many QuotationItems.
- Order belongs to a tenant and customer; it has many OrderItems.
- Order may reference a source quotation.
- Order has many OrderStatusHistory records.
- AuditLog records tenant, actor, action, entity type, entity identifier, timestamp, and safe metadata.

### Data modelling rules

- Use stable IDs (UUIDs recommended).
- Use database decimal/numeric types for money; never use floating-point types for monetary calculations.
- Store currency code with monetary documents.
- Define rounding rules centrally and test them.
- Use tenant-scoped unique constraints for customer codes, SKUs, quotation numbers, and order numbers.
- Use immutable snapshots for issued quotations and submitted/confirmed orders where appropriate.
- Define delete/archive behavior for every relationship.
- Add `created_at`, `updated_at`, and actor fields where useful.
- Avoid storing redundant calculated values unless there is a clear performance or historical reason.

---

## 10. Pricing, discounts, and tax calculation rules

This area requires careful implementation and product-owner validation.

### Provisional calculation model

For each line item:

- Quantity.
- Unit price.
- Discount (percentage or fixed amount, subject to validation).
- Taxable amount.
- Tax rate.
- Tax amount.
- Line total.

Document-level totals:

- Subtotal.
- Total line discounts.
- Document discount, if enabled.
- Taxable total.
- Tax grouped by applicable tax rate/type.
- Grand total.
- Rounding adjustment, if required.

### India-oriented tax considerations

- Store seller and buyer state details.
- Support configurable tax rates and tax categories.
- Support CGST + SGST for applicable intra-state transactions and IGST for applicable inter-state transactions, subject to validated tax rules.
- Do not assume GST applicability or tax treatment from a product name.
- Do not claim the MVP generates compliant tax invoices.
- Have tax calculation rules reviewed before using the system for statutory invoicing.

### Required engineering rules

- Calculate authoritative totals on the server.
- Use decimal arithmetic.
- Centralize calculation logic in a tested domain module.
- Persist a snapshot of the applied rates and amounts on issued documents.
- Define whether discounts apply before tax and how rounding works.
- Prevent negative quantities, invalid rates, and invalid totals.
- Add unit tests for edge cases.

---

## 11. User interface and navigation

### 11.1 Application layout

Use a clean, professional B2B SaaS interface. Prioritize information density and speed over decorative effects.

Suggested primary navigation:

1. Dashboard
2. Customers
3. Products
4. Quotations
5. Orders
6. Activities (P1)
7. Reports
8. Team
9. Settings

Navigation and visible actions must respect the user's permissions.

### 11.2 Required screens

**Authentication**
- Sign in.
- Forgot/reset password.
- Workspace onboarding.

**Dashboard**
- Role-aware metric cards.
- Orders by status.
- Recent orders.
- Recent activity.
- Date range filter.

**Customers**
- Customer list with search, filters, pagination.
- Create/edit customer form.
- Customer detail / 360 profile.
- Contacts and address management.
- Import/export.

**Products**
- Product list with search, filters, pagination.
- Create/edit product.
- Product detail.
- Categories and units.
- Price lists.

**Quotations**
- Quotation list.
- Create/edit quotation.
- Quotation detail.
- PDF preview/download.
- Status history.
- Convert to order.

**Orders**
- Order list with filters.
- Create/edit draft order.
- Order detail.
- Status update actions.
- Printable order summary.
- Status history.

**Team and settings**
- Employee list and invitations.
- Role assignment.
- Business profile.
- Document numbering and basic preferences.

### 11.3 UX requirements

- Use consistent page headers, breadcrumbs, forms, tables, dialogs, and status badges.
- Provide loading, empty, error, and success states.
- Use server-side pagination and filtering for large datasets.
- Preserve form input when validation fails where safe.
- Confirm cancellation and destructive actions.
- Use autosave only where its behavior is clear; do not silently lose edits.
- Make quotation/order line-item entry efficient, including keyboard navigation where practical.
- Do not expose internal IDs to users unless useful for support.

---

## 12. Imports, exports, and documents

### CSV/XLSX import

MVP import support should cover customers and products.

Requirements:

- Provide downloadable templates.
- Validate file type and size.
- Show a preview before import.
- Map columns when practical.
- Validate each row.
- Show row-level errors.
- Allow users to download an error report.
- Avoid partial imports without clear reporting.
- Prevent accidental duplicate imports.
- Record who initiated the import and its result.

### Exports

- Export filtered customer and product lists.
- Export quotation and order lists.
- Respect tenant and user permissions.
- Avoid exposing fields the user cannot view.

### PDF documents

- Quotation PDF is P0.
- Order summary/confirmation PDF is P0 if practical.
- Include tenant logo and business details.
- Include customer and address details.
- Include line items, quantities, prices, discounts, taxes, totals, terms, and document status.
- Keep internal notes out of customer-facing documents.
- Use stable document snapshots.

---

## 13. Notifications and integrations

### MVP

- In-app success/error feedback.
- Optional email invitation and password-reset flows, depending on authentication provider.
- Manual sharing of generated PDFs.

### Future integrations

- WhatsApp Business Platform.
- Email provider.
- Tally and other accounting software.
- Payment gateways.
- External inventory/ERP systems.
- Retailer self-service portal.

Design integration boundaries and event hooks where useful, but do not build integrations until the business requirements and provider credentials are confirmed.

---

## 14. Subscription and SaaS administration

The platform should be designed for subscription-based multi-tenant operation.

### Architecture provisions

- Tenant plan and subscription status.
- Plan entitlements.
- User and usage limits.
- Trial status and dates.
- Feature flags/entitlements.
- Platform-level tenant administration.
- Subscription events and audit history.

### MVP scope

A full billing engine is not required for the first internal/pilot release unless explicitly requested. Do not block core product development on payment gateway integration.

Platform administration should initially support safe tenant lifecycle management and basic operational visibility without exposing tenant commercial records unnecessarily.

---

## 15. Technical implementation guidance

The following is a proposed stack, not a mandate to replace a working existing stack. Antigravity must inspect the repository first and recommend changes only where justified.

### Proposed stack

| Layer | Preferred option |
|---|---|
| Frontend | Next.js + TypeScript |
| Styling | Tailwind CSS |
| UI components | Accessible component system |
| Backend | NestJS or a clearly modular Node.js backend |
| Database | PostgreSQL |
| ORM | Prisma or Drizzle |
| Authentication | Vetted managed authentication or secure server-side sessions |
| Background jobs | Redis + BullMQ when required |
| File storage | S3-compatible object storage |
| Deployment | Docker-based deployment |
| Testing | Unit, integration, and end-to-end tests |
| Monitoring | Structured logs and error tracking |

A modular monolith is preferred for the initial release. Do not introduce microservices without a demonstrated need.

### Suggested module boundaries

- AuthModule
- TenantsModule
- MembershipsModule
- PermissionsModule
- CustomersModule
- ProductsModule
- PricingModule
- QuotationsModule
- OrdersModule
- ActivitiesModule
- DocumentsModule
- ImportsExportsModule
- DashboardModule
- AuditModule
- PlatformAdminModule

Keep domain logic separate from controllers, UI components, and persistence details.

### API conventions

- Use consistent resource naming.
- Validate all request payloads.
- Return consistent error shapes.
- Apply pagination to collection endpoints.
- Enforce tenant and permission checks centrally.
- Use transactions for multi-record business operations.
- Version public APIs if external integrations are introduced.
- Document important endpoints and state transitions.

---

## 16. Testing and acceptance strategy

### Required automated tests

**Tenant isolation**
- Tenant A cannot read Tenant B customers.
- Tenant A cannot update or delete Tenant B products.
- Tenant A cannot access Tenant B quotations or orders.
- Tenant A cannot download Tenant B attachments or PDFs.
- Cross-tenant IDs supplied in requests are rejected.

**Permissions**
- Sales executives cannot access owner-only settings.
- Unauthorized users cannot manage employees.
- Only permitted roles can confirm or cancel orders.
- API authorization works even when UI controls are bypassed.

**Customer management**
- Tenant-scoped customer code uniqueness.
- Multiple contacts and addresses.
- Duplicate detection warnings.
- Import validation.

**Pricing and calculations**
- Price list resolution.
- Customer-specific override resolution.
- Discounts.
- Tax calculations.
- Decimal precision and rounding.
- Historical snapshot preservation.

**Quotations**
- Draft and issue workflows.
- PDF generation.
- Status transitions.
- Conversion into one order only.
- Internal notes not exposed.

**Orders**
- Direct order creation.
- Quotation conversion.
- Allowed and disallowed status transitions.
- Cancellation reason and audit history.
- Historical record behavior after archiving customer/product.

**Dashboard**
- Metrics respect tenant scope.
- Metrics respect role permissions.
- Date filters work.
- Empty states are correct.

### Definition of done

A feature is not complete until:

- UI is implemented and responsive.
- API/business logic is implemented.
- Validation and authorization are implemented.
- Tenant isolation is verified.
- Database migration is included.
- Loading, empty, error, and success states exist.
- Relevant automated tests pass.
- No critical console or server errors remain.
- Documentation is updated.

---

## 17. Proposed implementation milestones

### Milestone 0 — Repository assessment and architecture

- Inspect current project.
- Confirm stack and conventions.
- Identify existing reusable code.
- Confirm authentication and tenancy design.
- Propose schema and migrations.
- Establish coding and testing conventions.
- Document open questions.

**Exit criteria:** Approved implementation plan and architecture.

### Milestone 1 — SaaS foundation

- Authentication.
- Tenant creation and context.
- Tenant membership.
- Roles and permissions.
- Business profile.
- Audit foundation.
- Tenant isolation tests.

**Exit criteria:** Two test tenants can use the application independently with verified data isolation.

### Milestone 2 — CRM foundation

- Customer CRUD.
- Contacts and addresses.
- Search, filters, pagination.
- Customer profile.
- Customer import/export.
- Customer activity history foundation.

**Exit criteria:** A tenant can manage its customer database safely.

### Milestone 3 — Catalogue and pricing

- Product CRUD.
- Categories and units.
- Price lists.
- Customer price assignment.
- Price resolution.
- Product import/export.

**Exit criteria:** A tenant can maintain a usable product catalogue and retrieve correct customer pricing.

### Milestone 4 — Quotations

- Quotation creation and editing.
- Server-side calculations.
- Status management.
- PDF generation.
- Quotation history.
- Quotation-to-order conversion foundation.

**Exit criteria:** A user can issue a quotation and convert an accepted quotation into one order.

### Milestone 5 — Order management

- Direct order creation.
- Order details and line items.
- Order status state machine.
- Status history.
- Order search and filters.
- Order summary PDF.
- Cancellation controls.

**Exit criteria:** A tenant can manage orders from creation through delivery status.

### Milestone 6 — Dashboard and operational polish

- Role-aware dashboard.
- Reports for core sales operations.
- Responsive refinement.
- Error handling and empty states.
- Performance improvements.
- End-to-end regression tests.

**Exit criteria:** A pilot business can complete the core customer-to-order workflow.

### Milestone 7 — Pilot readiness

- Seed/demo tenant clearly separated from real tenants.
- Data backup and restore validation.
- Security review.
- Deployment checklist.
- User onboarding guide.
- Known limitations documented.
- Pilot feedback collection process.

**Exit criteria:** A controlled pilot can begin.

---

## 18. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Tenant data leakage | Database and API-level tenant isolation tests |
| Scope becoming a full ERP | Enforce explicit non-goals and change control |
| Different wholesale workflows | Configurable core entities and discovery interviews |
| Incorrect pricing/tax | Centralized decimal calculations and reviewed rules |
| Duplicate orders | Transactional conversion and idempotency |
| Historical records changing | Snapshot document line items and addresses |
| Slow large lists | Pagination, indexing, and query profiling |
| Poor data migration | Templates, preview, validation, and error reports |
| Unclear ownership of records | Explicit salesperson assignment and audit history |
| Unreliable dashboard metrics | Define every metric and calculate from persisted data |

---

## 19. Open product decisions

These questions must be validated with actual wholesale businesses before the affected features are finalized.

| ID | Question | Provisional assumption |
|---|---|---|
| Q1 | Is the product initially for Indian businesses only? | India-first, configurable for expansion |
| Q2 | Can a user belong to multiple businesses? | Data model should allow it; MVP UX may use one active workspace |
| Q3 | Are branches required in the first release? | Model for branches; confirm before building branch workflows |
| Q4 | Are multiple warehouses required? | Not in MVP |
| Q5 | Who creates orders? | Employees initially; retailer portal later |
| Q6 | Are quotations mandatory before orders? | No; support direct orders |
| Q7 | Can prices differ by customer? | Yes |
| Q8 | Are quantity-based discounts needed? | Confirm during discovery |
| Q9 | Is GST calculation required in MVP? | Configurable tax calculation; statutory invoicing out of scope |
| Q10 | Are payment records required immediately? | P1, validate with pilot users |
| Q11 | Which accounting software must be integrated? | Undecided |
| Q12 | Is WhatsApp integration required in MVP? | No |
| Q13 | What are expected users and records per tenant? | Collect before infrastructure sizing |
| Q14 | What subscription plans and limits will apply? | Undecided |
| Q15 | Does each business need approval workflows? | Basic controlled order statuses; configurable approvals later |

Do not block the initial architecture assessment on every open question. Identify which decisions affect schema or workflow and request clarification at the appropriate milestone.

---

## 20. Final product acceptance scenario

The first usable release should support this end-to-end scenario:

1. A wholesale business signs up and creates its workspace.
2. The owner configures the business profile and invites a sales employee.
3. The owner or employee creates a customer with multiple contact/address details.
4. The business adds products and configures a price list.
5. The employee opens the customer profile and creates a quotation.
6. The system resolves the correct customer pricing and calculates totals.
7. The employee generates a branded quotation PDF.
8. The quotation is marked accepted.
9. The employee converts it into an order.
10. The operations manager confirms and processes the order.
11. The order is marked ready for dispatch, dispatched, and delivered.
12. The customer profile displays the quotation and order history.
13. The dashboard reflects the order and its current status.
14. A user from a different tenant cannot access any of these records.

If this scenario works reliably, with correct permissions, calculations, audit history, and tenant isolation, the core MVP has achieved its purpose.

---

## 21. Guidance for future product changes

Any feature added after this PRD should be evaluated against:

- Does it solve a validated wholesale-business problem?
- Does it belong in CRM/order management or in a separate ERP/accounting domain?
- Does it affect tenant isolation or permissions?
- Does it require changes to historical document snapshots?
- Does it introduce new compliance or financial correctness requirements?
- Can it be delivered without destabilizing existing workflows?

Maintain these project documents as implementation progresses:

- `PRD.md` — product requirements and approved decisions.
- `ARCHITECTURE.md` — system architecture and technical decisions.
- `DATA_MODEL.md` — entities, relationships, and tenancy rules.
- `IMPLEMENTATION_PLAN.md` — milestones and task breakdown.
- `OPEN_QUESTIONS.md` — unresolved product decisions.
- `CHANGELOG.md` — meaningful product and implementation changes.

**End of PRD**
