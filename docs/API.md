# Emmify API Reference

Base URL: `{{baseUrl}}` → `http://localhost:6000/api/v1` (local dev; see `.env` `PORT`)

All responses use the envelope:
```json
{ "success": true, "message": "...", "data": { ... } }
{ "success": false, "message": "...", "errors": [...] | { "code": "...", ... } | null }
```

Auth: send `Authorization: Bearer <accessToken>` on protected routes. The refresh token is delivered both as an httpOnly cookie (`refreshToken`, scoped to `/api/v1/auth`) and in the JSON response body.

---

## Health

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/health` | Public | Liveness check |

---

## Auth — `/auth`

| Method | Path | Auth | Body |
|---|---|---|---|
| POST | `/auth/register` | Public | `{ firstName, lastName, email, phone, password, role: "CLIENT"\|"VENDOR", vendorType?: "CONSULTANCY" }` |
| POST | `/auth/login` | Public | `{ email, password }` |
| POST | `/auth/google/login` | Public | `{ token, role?, vendorType? }` — `role` required only when creating a brand-new account |
| POST | `/auth/refresh` | Public (needs refresh token via cookie or body) | `{ refreshToken? }` |
| POST | `/auth/logout` | Public (idempotent) | `{ refreshToken? }` |
| POST | `/auth/verify-email` | Public | `{ email, otp }` |
| POST | `/auth/resend-otp` | Public | `{ email }` |
| POST | `/auth/password/forgot` | Public | `{ email }` — step 1/3 |
| POST | `/auth/password/verify-otp` | Public | `{ email, otp }` — step 2/3, returns `resetToken` |
| POST | `/auth/password/reset` | Public | `{ resetToken, newPassword }` — step 3/3 |
| GET | `/auth/me` | Bearer | — |
| PATCH | `/auth/me` | Bearer | `{ firstName?, lastName?, phone?, avatarUrl? }` (at least one field) |
| POST | `/auth/change-password` | Bearer | `{ currentPassword, newPassword }` |

Notes:
- Registration issues **no tokens** — the account must verify its email, then call `/auth/login`.
- Every newly created VENDOR account receives a one-time 100-credit joining bonus with an audited wallet ledger entry (local and Google signup).
- Login on an unverified account auto-sends a fresh OTP and returns `403 EMAIL_NOT_VERIFIED`.
- Login/resend/forgot-password never reveal whether an account exists (anti-enumeration).
- `role` on register is `CLIENT` or `VENDOR` only — `ADMIN`/`SUPER_ADMIN` accounts are created via `/super-admin/admins`.

---

## Uploads — `/uploads`

| Method | Path | Auth | Body |
|---|---|---|---|
| POST | `/uploads/file` | Public; optional Bearer | `multipart/form-data`: `file` (JPEG, PNG, WebP, or PDF), `purpose` (see below), `name?` |
| POST | `/uploads/image` | Public; optional Bearer | Backwards-compatible alias of `/uploads/file` |

Anonymous uploads are limited to 20 requests per IP per hour and always receive a unique Cloudinary public ID. The optional `name` overwrite slot is honored only for authenticated users.

`purpose` enum: `kyc-pan`, `kyc-aadhaar`, `kyc-gst`, `kyc-cin`, `company-logo`, `avatar`, `favicon_icon`, `header_logo`, `lead-document`, `job-resume`, `service-listing`, `other`. PDFs are uploaded to Cloudinary as `raw` resources; images use the `image` resource type.

---

## Global Leads — `/leads`

| Method | Path | Auth | Body |
|---|---|---|---|
| POST | `/leads` | Public; optional CLIENT bearer links ownership | Common fields `{ categoryId, serviceId, firstName, lastName?, email, phone, country?, state?, city?, message? }`; detailed and future form fields go in JSON `metadata`, where `termsAccepted` must be `true` |
| GET | `/leads/form-config?categoryId=:categoryId&serviceId=:serviceId` | Public | Returns the complete customer lead form; category/service identify the lead but do not remove client fields |

New global leads are always created as `PENDING`; public callers cannot set status, price, type, or vendor assignment.

---

## Subscription Plans — `/subscription-plans`

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/subscription-plans` | Public | Lists ACTIVE purchasable plans only |
| GET | `/subscription-plans/:planId` | Public | Active plan detail and allowed categories |

## Public Service Listings — `/service-listings`

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/service-listings?categoryId=&categoryName=&serviceId=&serviceName=&vendorUserId=&search=` | Public | Approved listings backed by a currently active subscription and allowed category; optional filters can be combined |
| GET | `/service-listings/category/:categoryId` | Public | Category information with all approved vendor services under that category |
| GET | `/service-listings/:listingId` | Public | Full detail for one approved public vendor listing using the unique listing `id` returned by the list endpoint |

Each public listing is a compact card: `id`, `categoryName`, `serviceName`, `title`, `description`, `imageUrl`, `priceInPaise`, `currency`, and public `vendor` (`id`, `firstName`, `lastName`, `avatarUrl`). Category and service IDs, review fields, and long details are omitted. `serviceName` is `null` if the vendor did not select a catalog service. `categoryName` and `serviceName` filter by case-insensitive partial name; `search` matches listing title, description, or service name. All supplied filters must match. ID filters are still accepted for clients that have those IDs.

## Public Vendors — `/vendors`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/vendors?search=&city=&state=&country=&categoryId=&serviceId=&take=20&skip=0` | Public | Paginated cards for active, KYC-approved vendors; filters can be combined |
| GET | `/vendors/:vendorId?city=&state=&country=&categoryId=&serviceId=` | Public | Safe public company profile; location filters validate the vendor and category/service filters narrow returned services |

The vendor ID is the `id` returned by the cards endpoint. Private contact details, documents, and KYC declarations are never returned.

## Public Service Categories — `/service-categories`

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/service-categories` | Public | Lists active categories only (without nested services) |
| GET | `/service-categories/:categoryId` | Public | Lists active services for the category; returns an empty array when none exist |

## Vendor — `/vendor` (Bearer, role: VENDOR)

Vendor login `PENDING`, `SUBMITTED`, `REJECTED`, aur `APPROVED` KYC states mein allowed hai as long as the account itself is active. Login and `/auth/me` return `vendorProfile.kycStatus`, `nextStep`, and permission flags. KYC submission keeps the session active. Leads, offerings, checkout, service listings, jobs, and job applications require current database status `APPROVED`; otherwise they return `403 KYC_APPROVAL_REQUIRED`. A `SUBMITTED` KYC is read-only, while `PENDING` and `REJECTED` KYC can be edited/resubmitted.

| Method | Path | Body |
|---|---|---|
| GET | `/vendor/ping` | — |
| GET | `/vendor/kyc` | — current KYC status + documents |
| POST | `/vendor/kyc/verify/pan` | `{ number, documentUrl }` — saves PAN for manual admin review |
| POST | `/vendor/kyc/verify/aadhaar` | `{ number, documentUrl }` — saves Aadhaar for manual admin review |
| POST | `/vendor/kyc/verify/gstin` | `{ number, documentUrl }` — saves GSTIN for manual admin review |
| POST | `/vendor/kyc/verify/cin` | `{ number, documentUrl }` — saves CIN for manual admin review |
| POST | `/vendor/kyc` | Submits the KYC form after PAN and Aadhaar number/image have been saved; no third-party verification |
| GET | `/vendor/offerings` | — |
| PUT | `/vendor/offerings` | `{ categoryIds: string[] }`; global leads match these categories |
| GET | `/vendor/leads/marketplace` | Query: `categoryId?, serviceId?, take?, skip?` |
| GET | `/vendor/leads/marketplace/:leadId` | Masked unless already purchased |
| POST | `/vendor/leads/:leadId/purchase` | Atomically spends credits and unlocks contact data |
| GET | `/vendor/leads/purchased` | Query: `take?, skip?` |
| GET | `/vendor/leads/purchased/:leadId` | Full contact data for owning purchaser |
| GET | `/vendor/credits` | Current balance and latest 50 ledger entries |
| POST | `/vendor/subscriptions/checkout` | `{ planId, autoRenew? }`; temporarily completes the purchase and activates the subscription immediately until payment-gateway integration |
| GET | `/vendor/subscriptions/plans` | Active plans decorated for the logged-in vendor with `isCurrentPlan`, `canPurchase`, `action` (`BUY`, `CURRENT_PLAN`, `UPGRADE_NOW`, `DOWNGRADE`, or `SWITCH_PLAN`), and `buttonLabel`; tier direction follows `displayOrder` |
| GET | `/vendor/subscriptions/entitlements` | Current active plan, allowed categories/services, package usage and remaining allowance |
| GET | `/vendor/subscriptions` | Vendor subscription/payment history |
| GET | `/vendor/subscriptions/:subscriptionId` | Vendor-owned subscription detail |
| POST | `/vendor/service-listings?draft=true|false` | Create a subscription-gated listing. Use `draft=true` (default) to save it as a draft or `draft=false` to submit it directly for admin review. Only `categoryId` is required; service details are optional. |
| GET | `/vendor/service-listings?status=&categoryId=&categoryName=&serviceId=&search=` | Vendor listing dashboard; filters apply only to the signed-in vendor's listings. `status` is `DRAFT`, `PENDING_REVIEW`, `APPROVED`, or `REJECTED`. |
| GET | `/vendor/service-listings/:listingId` | Vendor-owned service listing detail using the unique listing `id`; includes category and service names |
| PATCH | `/vendor/service-listings/:listingId` | Update a draft, rejected, or pending listing. Editing a pending listing automatically returns it to draft and removes it from admin review. Approved listings cannot be edited. |
| DELETE | `/vendor/service-listings/:listingId` | Delete a vendor-owned draft/rejected listing |
| POST | `/vendor/service-listings/:listingId/submit` | Submit a draft/rejected listing for admin review |
| POST | `/vendor/service-listings/:listingId/withdraw` | Withdraw a pending listing from admin review and return it to draft for editing or deletion |
| POST | `/vendor/job-listings` | Create a job draft; requires an active subscription with job portal access |
| GET | `/vendor/job-listings` | Vendor-owned job dashboard; query `reviewStatus?, take?, skip?` |
| GET | `/vendor/job-listings/:jobId` | Vendor-owned job detail |
| PATCH | `/vendor/job-listings/:jobId` | Update a draft/rejected job |
| DELETE | `/vendor/job-listings/:jobId` | Delete a draft/rejected job |
| POST | `/vendor/job-listings/:jobId/submit` | Submit for review; enforces `maxJobPosts` |
| GET | `/vendor/job-applications` | Applications assigned from this vendor's jobs; query `jobListingId?, status?, take?, skip?` |
| GET | `/vendor/job-applications/:applicationId` | Assigned application detail including resume URL |
| PATCH | `/vendor/job-applications/:applicationId/status` | `{ status, note? }`; status is `REVIEWING`, `SHORTLISTED`, `REJECTED`, or `HIRED` |

Service listing fields: `categoryId`, `serviceId?`, `title?`, `description?`, `includes?`,
`chargesIncludeGst?`, `imageUrl?`, `overview?`, `process?`, `priceInPaise?`, `currency?`, `pricingDetails?`,
`termsAndConditions?`, and `dynamicData?`.

### Admin service review — `/admin/service-listings`

| Method | Path | Purpose |
|---|---|---|
| GET | `/admin/service-listings?status=PENDING_REVIEW&vendorUserId=&categoryId=&categoryName=&serviceId=&search=&take=20&skip=0` | Paginated service listing review; optional filters can be combined. `status` is `DRAFT`, `PENDING_REVIEW`, `APPROVED`, or `REJECTED`. |
| GET | `/admin/service-listings/:listingId` | Full detail for any service listing using its unique listing `id` |
| POST | `/admin/service-listings/:listingId/approve` | Approve and publish after rechecking subscription/category/plan limit |
| POST | `/admin/service-listings/:listingId/reject` | Reject a pending or approved listing with `{ reason }`; unpublishes it so the vendor can edit and resubmit |
| POST | `/admin/service-listings/:listingId/disable` | Temporarily unpublish an approved listing while keeping its approved review status |
| POST | `/admin/service-listings/:listingId/enable` | Republish a disabled approved listing after rechecking subscription entitlements and package limits |

### Job listings

| Method | Path | Purpose |
|---|---|---|
| GET | `/job-listings` | Public approved, visible, non-expired jobs; supports search and location/industry/type filters |
| GET | `/job-listings/:jobId` | Public approved job detail |
| POST | `/job-listings/:jobId/applications` | Public JSON: required `firstName`, `lastName`, `email`, `phone`, `resumeUrl`, `consent: true`; optional `currentLocation`, `yearsExperience`, `noticePeriod`, `coverLetter`, `linkedinUrl`, `portfolioUrl`. Upload the PDF through `/uploads/file` first and send its returned URL here. |
| POST | `/admin/job-listings` | Admin creates/imports a job; `vendorUserId` is optional |
| GET | `/admin/job-applications` | Every application; query `assignment=ALL|ASSIGNED|UNASSIGNED`, `jobListingId?`, `assignedVendorUserId?`, `status?`, `search?`, `take?`, `skip?` |
| GET | `/admin/job-applications/:applicationId` | Application detail including resume and assignment |
| PATCH | `/admin/job-applications/:applicationId/status` | `{ status, note? }` |
| GET | `/admin/job-listings` | Admin job queue and filters |
| GET | `/admin/job-listings/:jobId` | Admin job detail |
| PATCH | `/admin/job-listings/:jobId` | Admin corrects job data |
| DELETE | `/admin/job-listings/:jobId` | Admin deletes a job |
| POST | `/admin/job-listings/:jobId/approve` | Approve and publish a pending job |
| POST | `/admin/job-listings/:jobId/reject` | Reject a pending job with `{ reason }` |

Use `docs/import-job-openings-pgadmin.sql` to import the 100-job CSV through a temporary staging table. Imported records use `vendorUserId = NULL` and enter `PENDING_REVIEW`.

---

## Admin — `/admin` (Bearer, role: ADMIN or SUPER_ADMIN)

| Method | Path | Body / Query |
|---|---|---|
| GET | `/admin/ping` | — |
| GET | `/admin/vendor-kyc` | Query: `status?, take?, skip?, page?, size?` |
| POST | `/admin/vendor-kyc/:userId/approve` | — |
| POST | `/admin/vendor-kyc/:userId/reject` | `{ reason }` |
| GET | `/admin/vendors` | Query: `kycStatus?, isActive?, search?, take?/skip? or page?/size?, sortBy?(createdAt\|updatedAt\|name), order?(asc\|desc)` |
| GET | `/admin/vendors/:userId` | — |
| POST | `/admin/vendors/:userId/activate` | `{ reason? }`; available to ADMIN and SUPER_ADMIN |
| POST | `/admin/vendors/:userId/deactivate` | `{ reason }` (required); available to ADMIN and SUPER_ADMIN |
| GET | `/admin/leads` | Query: `status?, type?, categoryId?, serviceId?, take?, skip?` |
| PATCH | `/admin/leads/:leadId/activate` | `{ creditCost, maxUnlocks, expiresAt? }`; the global lead expires automatically after `maxUnlocks` vendor purchases |
| GET | `/admin/leads/:leadId` | — |
| PATCH | `/admin/leads/:leadId/verify` | —; `PENDING -> VERIFIED` |
| PATCH | `/admin/leads/:leadId/activate` | `{ creditCost, expiresAt? }`; `VERIFIED -> ACTIVE` |
| PATCH | `/admin/leads/:leadId/reject` | `{ reason }`; pending/verified only |

---

## Super Admin — `/super-admin` (Bearer, role: SUPER_ADMIN)

| Method | Path | Body |
|---|---|---|
| GET | `/super-admin/ping` | — |
| POST | `/super-admin/admins` | `{ firstName, lastName, email, phone, password }` — creates a pre-verified ADMIN account |
| POST | `/super-admin/vendors/:userId/credits/adjust` | `{ amount, reason }`; audited positive/negative adjustment |
| POST | `/super-admin/subscription-plans` | Create a dynamic DRAFT plan with category IDs and entitlement limits |
| PATCH | `/super-admin/service-categories/:id` | Edit category fields, including `isActive`, and optionally create/update child services. A service with `id` is updated; one without `id` is created. |
| GET | `/super-admin/subscription-plans` | All plans including draft/inactive/archived |
| GET | `/super-admin/subscription-plans/:planId` | Plan detail |
| PATCH | `/super-admin/subscription-plans/:planId` | Edit DRAFT or INACTIVE plan |
| POST | `/super-admin/subscription-plans/:planId/activate` | Make plan purchasable |
| POST | `/super-admin/subscription-plans/:planId/deactivate` | Stop new purchases; active vendor snapshots remain valid |
| POST | `/super-admin/subscription-plans/:planId/archive` | Permanently retire from new sales |
| POST | `/super-admin/subscriptions/:subscriptionId/confirm-payment` | `{ providerPaymentId, provider? }`; manual verified-payment activation until gateway webhook is integrated |
| GET | `/super-admin/subscriptions` | Purchase/payment queue; query `status?, vendorUserId?, planId?, take?, skip?` |
| GET | `/super-admin/subscriptions/:subscriptionId` | Purchase, vendor, payment, category/service and credit-allocation detail |
| POST | `/super-admin/subscriptions/:subscriptionId/reject-payment` | `{ reason }`; marks a pending payment and subscription as failed |

---

## Postman

Import `docs/Emmify-API.postman_collection.json` + `docs/Emmify-API-Local.postman_environment.json`. The Login / Register / Google Login / Refresh requests auto-save `accessToken` / `refreshToken` (and a role-scoped copy, e.g. `superAdminAccessToken`) into the active environment via a test script, so you can chain requests without manually copying tokens.
