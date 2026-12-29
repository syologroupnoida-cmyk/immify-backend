# Immify Complete Project Flow - Start to End Hinglish Guide

> Yeh document Immify backend ka complete functional aur technical flow explain karta hai. Isme public visitor, client, vendor, admin aur super admin ke journeys ke saath authentication, KYC, service marketplace, subscription, payment, leads, jobs, blogs, vendor directory, notifications aur Contact Us modules cover kiye gaye hain.

---

## 1. Immify kya hai?

Immify ek multi-role marketplace platform hai jahan:

- Public visitors approved vendors, services, subscription plans, jobs aur blogs browse kar sakte hain.
- Clients register karke profile maintain aur global service lead submit kar sakte hain.
- Vendors register, KYC complete, subscription purchase, service listings publish, jobs post aur paid leads unlock kar sakte hain.
- Admin vendor KYC, vendors, leads, service listings, jobs, applications, blogs, imported directory aur contact enquiries manage karta hai.
- Super Admin poore platform configuration ke saath admins, service catalog, subscription plans, credit packs aur financial/manual operations manage karta hai.

Backend stack:

| Layer | Technology |
|---|---|
| Runtime | Node.js |
| API framework | Express.js |
| Database ORM | Prisma |
| Database | PostgreSQL |
| Validation | Zod |
| Authentication | JWT access + refresh tokens |
| Password hashing | bcrypt |
| File storage | Cloudinary |
| Email | Nodemailer/SMTP |
| Phone verification | MSG91 |
| Payment | STUB local mode ya Razorpay |
| Real-time notification support | Socket.IO |

Local base URL:

```text
http://localhost:6000/api/v1
```

---

## 2. Complete platform ka bird's-eye flow

```text
Public Visitor
  |
  +--> Vendors / Services / Jobs / Blogs browse
  +--> Contact enquiry submit
  +--> Job application submit
  +--> Global service lead submit
  |
  +--> Register as CLIENT or VENDOR
          |
          +--> Email verification + phone verification
          +--> Login -> access token + refresh token
                  |
                  +--> CLIENT journey
                  |     +--> Profile
                  |     +--> Global lead submit
                  |     +--> Notifications
                  |
                  +--> VENDOR journey
                        +--> KYC document verification
                        +--> KYC submit
                        +--> Admin approval
                        +--> Subscription / credits purchase
                        +--> Service listing publish
                        +--> Job posting
                        +--> Lead marketplace purchase
                        +--> Notifications

ADMIN
  +--> KYC review
  +--> Vendor activation/deactivation
  +--> Lead verification/pricing
  +--> Service and job review
  +--> Job applications
  +--> Blogs, directory, contact enquiries

SUPER ADMIN
  +--> All admin capabilities
  +--> Admin creation
  +--> Service catalog
  +--> Subscription plans
  +--> Credit packs / credit adjustment
  +--> Subscription payment administration
```

---

## 3. Roles aur access control

### 3.1 `CLIENT`

Client normal customer account hai. Current backend mein client:

- Login/profile APIs use kar sakta hai.
- Public global lead ko apne account se link kar sakta hai.
- Notifications access kar sakta hai.
- Public content browse kar sakta hai.

### 3.2 `VENDOR`

Vendor service provider account hai. Current vendor type `CONSULTANCY` hai. Vendor:

- KYC submit karta hai.
- Approved hone ke baad subscription aur credit packs purchase karta hai.
- Service listings aur job listings create karta hai.
- Matching leads credits spend karke unlock karta hai.
- Assigned job applications process karta hai.

### 3.3 `ADMIN`

Admin operational panel use karta hai:

- Vendor KYC review
- Vendor management
- Lead moderation
- Service/job listing approval
- Applications, blogs, imported vendors aur enquiries management

### 3.4 `SUPER_ADMIN`

Super Admin ko admin ke saare permissions milte hain. Additional controls:

- Naya admin create karna
- Categories/services manage karna
- Subscription plans manage karna
- Credit packs manage karna
- Vendor credits manually adjust karna
- Subscription payments manually confirm/reject karna

Role protection route group level par hoti hai:

```text
/vendor/*       -> VENDOR only
/admin/*        -> ADMIN or SUPER_ADMIN
/super-admin/*  -> SUPER_ADMIN only
```

---

## 4. Backend request lifecycle

Har API request broadly is flow se jaati hai:

```text
Frontend/Postman
  -> Express App
  -> Security middleware (Helmet, CORS, body limits)
  -> Route
  -> Authentication / role check
  -> Rate limit (jahan configured hai)
  -> Zod validation
  -> Controller
  -> Service business rules
  -> Repository Prisma query
  -> PostgreSQL
  -> Standard success/error response
```

Success response format:

```json
{
  "success": true,
  "message": "Operation successful.",
  "data": {}
}
```

Error response format:

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": []
}
```

---

## 5. Public visitor journey

Public visitor ko register kiye bina ye features milte hain:

1. Active service categories aur services browse karna.
2. Approved vendor service listings dekhna.
3. Approved vendors search/filter karna.
4. Imported public vendor directory browse karna.
5. Active subscription plans dekhna.
6. Published jobs browse aur apply karna.
7. Active blogs padhna.
8. Global service requirement/lead submit karna.
9. Contact Us enquiry submit karna.
10. Allowed documents/images upload karna.

Public responses mein private vendor contact/KYC data expose nahi hota.

---

## 6. Registration flow - Client aur Vendor

### 6.1 Registration overview

```text
Phone availability check
  -> Email OTP send
  -> Email OTP verify
  -> MSG91 phone verification
  -> POST /auth/register
  -> Account created
  -> Login
```

Self-registration sirf `CLIENT` aur `VENDOR` ke liye allowed hai. `ADMIN` aur `SUPER_ADMIN` public registration se create nahi ho sakte.

### 6.2 Phone availability check

```http
POST /api/v1/auth/registration/phone/check-availability
```

Frontend registration start hone se pehle check kar sakta hai ki phone already registered hai ya nahi.

### 6.3 Email OTP send

```http
POST /api/v1/auth/registration/email/send-otp
```

Backend:

- Email uniqueness check karta hai.
- Purana pending challenge invalidate karta hai.
- Hashed OTP aur expiry database mein save karta hai.
- SMTP se OTP email send karta hai.
- Resend cooldown aur rate limit enforce karta hai.

### 6.4 Email OTP verify

```http
POST /api/v1/auth/registration/email/verify-otp
```

Correct OTP ke baad frontend ko short-lived `emailVerificationToken` milta hai. Raw OTP database mein save nahi hota.

### 6.5 Phone verification

Current registration flow MSG91 verification token use karta hai:

- Frontend MSG91 OTP widget se mobile verify karta hai.
- MSG91 se mila one-time access token `phoneVerificationToken` ke roop mein register request mein jaata hai.
- Backend token MSG91 ke saath verify karke ensure karta hai ki verified mobile submitted phone se match karta hai.

Backend ke paas pre-registration phone OTP routes bhi hain, lekin current register service final phone verification ke liye MSG91 access token validate karti hai.

### 6.6 Final registration

```http
POST /api/v1/auth/register
```

Common payload concept:

```json
{
  "firstName": "Ravi",
  "lastName": "Kumar",
  "email": "ravi@example.com",
  "phone": "9876543210",
  "password": "StrongPassword",
  "emailVerificationToken": "verified-email-token",
  "phoneVerificationToken": "msg91-access-token",
  "role": "CLIENT"
}
```

Vendor ke liye:

```json
{
  "role": "VENDOR",
  "vendorType": "CONSULTANCY"
}
```

Backend transaction/business behavior:

- Email aur phone dobara uniqueness check hote hain.
- Verification tokens identity ke saath validate hote hain.
- Email verification token consume hota hai, reuse nahi ho sakta.
- Password hash hota hai.
- Human-readable role-based user ID generate hota hai.
- Client ke liye customer profile create hoti hai.
- Vendor ke liye vendor profile `PENDING` KYC status ke saath create hoti hai.
- New vendor ko 100 joining bonus credits aur ledger entry milti hai.
- Registration response login tokens issue nahi karta; frontend login call karta hai.

### 6.7 Google login/signup

```http
POST /api/v1/auth/google/login
```

Flow:

1. Google ID token signature, audience, issuer, expiry aur verified email check hota hai.
2. Existing `googleId` user ho to login hota hai.
3. Same email ka local account ho to Google identity account se link hoti hai.
4. Brand-new user ke liye `CLIENT` ya `VENDOR` role required hai.
5. New Google vendor ko bhi vendor profile aur joining bonus milta hai.
6. Access/refresh token pair return hota hai.

Existing account ke paas unverified phone stored hai to phone verification complete karni padegi.

---

## 7. Login, session aur token flow

### 7.1 Login

```http
POST /api/v1/auth/login
```

Successful login par:

- Short-lived JWT access token milta hai.
- Long-lived refresh token milta hai.
- Refresh token JSON response aur HTTP-only cookie dono mein available ho sakta hai.
- User role aur vendor type token claims mein hote hain.

Protected API header:

```http
Authorization: Bearer <accessToken>
```

### 7.2 Refresh

```http
POST /api/v1/auth/refresh
```

Refresh token cookie ya request body se aa sakta hai. Refresh token rotation enabled hai:

- Valid token consume/revoke hota hai.
- Naya access aur refresh token issue hota hai.
- Revoked token reuse suspicious session reuse maana ja sakta hai aur sessions revoke ho sakte hain.

### 7.3 Logout

```http
POST /api/v1/auth/logout
```

Refresh token revoke hota hai aur cookie clear hoti hai. Logout idempotent rakha gaya hai.

### 7.4 Profile

```text
GET   /auth/me
PATCH /auth/me
POST  /auth/change-password
```

Profile update first name, last name, phone aur avatar jaise allowed fields tak limited hai. Phone change hone par verification required ho sakti hai. Password change ke baad other refresh sessions revoke ho jaate hain.

### 7.5 Forgot password

```text
POST /auth/password/forgot
POST /auth/password/verify-otp
POST /auth/password/reset
```

Flow:

1. Email par reset OTP send hota hai.
2. OTP verify karke short-lived reset token milta hai.
3. Reset token aur new password se password update hota hai.
4. Existing sessions revoke kiye jaate hain.
5. Password changed notice email send hoti hai.

Forgot-password response account existence reveal nahi karta, jisse user enumeration reduce hoti hai.

---

## 8. Upload flow

```text
POST /uploads/file
POST /uploads/image
```

Upload public hai; valid Bearer token optional hai. Supported content mein JPEG, PNG, WebP aur PDF shamil hain.

Typical purposes:

- KYC PAN/Aadhaar/GST/CIN
- Company logo/avatar
- Lead document
- Job resume
- Service listing image
- Header logo/favicon/other

Flow:

1. Multer file memory mein receive karta hai.
2. File type, size aur purpose validate hote hain.
3. Cloudinary public ID generate hota hai.
4. Image `image` resource aur PDF `raw` resource ke roop mein upload hoti hai.
5. Secure URL frontend ko return hota hai.
6. KYC mein frontend returned `data.url` ko `documentUrl` ke naam se verify API mein document number ke saath bhejta hai.

Anonymous upload rate limited hai. Authenticated overwrite-style naming sirf allowed cases mein honor hoti hai.

---

## 9. Vendor onboarding aur KYC flow

### 9.1 Initial vendor state

Vendor registration ke baad:

```text
User active = true
KYC status = PENDING
Credit balance = 100 joining credits
```

Vendor login karke `/vendor/kyc` se current status aur documents dekh sakta hai.

### 9.2 Document upload aur verification

Available verification APIs:

```text
POST /vendor/kyc/verify/pan
POST /vendor/kyc/verify/gstin
POST /vendor/kyc/verify/cin
POST /vendor/kyc/verify/aadhaar/initiate
POST /vendor/kyc/verify/aadhaar/complete
```

PAN aur Aadhaar dono mandatory hain: dono ka number, uploaded Cloudinary image URL aur successful verification final KYC submission se pehle required hai. GSTIN aur CIN optional hain; agar vendor add karta hai to pehle image upload karke returned URL aur number verify API mein bhejega. Aadhaar flow session/redirect ke through complete hota hai.

Frontend ka document flow:

1. User document image select karta hai.
2. `POST /uploads/file` ko `multipart/form-data` mein `file`, relevant `purpose` (`kyc-pan`, `kyc-aadhaar`, `kyc-gst`, `kyc-cin`) aur optional stable `name` bhejte hain.
3. Upload response ka `data.url` Cloudinary link hota hai.
4. User **Verify** click karta hai; frontend `{ number, documentUrl: data.url }` relevant verify endpoint ko bhejta hai.
5. Backend number verify/validate karke number aur Cloudinary URL `VendorKycDocument` mein save karta hai.
6. Aadhaar ke initiate ke baad DigiLocker complete API bhi call hoti hai. PAN aur Aadhaar complete hone ke baad hi final `POST /vendor/kyc` accept hoga.

KYC provider environment ke hisaab se STUB ya Surepass module hota hai. Current Surepass provider code mein bypass behavior configured ho sakta hai, isliye production rollout se pehle provider mode verify karna zaruri hai.

### 9.3 KYC form

KYC payload broadly cover karta hai:

- Company/business identity
- Registration and tax details
- Office address/location
- Business operations
- Selected service categories
- Contact/referral information
- Document numbers and uploaded URLs
- Terms agreement aur truth declaration

Selected `services` free text nahi, valid service-category IDs hote hain.

### 9.4 KYC submit

```http
POST /api/v1/vendor/kyc
```

Backend submit se pehle:

- Vendor profile existence check karta hai.
- `APPROVED` ya already `SUBMITTED` KYC ko block karta hai.
- Terms aur declaration mandatory karta hai.
- PAN third-party verification enforce karta hai.
- Category IDs validate karta hai.

Successful submission ke baad important behavior:

```text
KYC status: PENDING/REJECTED -> SUBMITTED
User isActive: unchanged
Existing login and refresh session: active
Admins: in-app KYC_SUBMITTED notification
```

Vendor review ke dauran login kar sakta hai. Login/profile response mein `kycStatus: SUBMITTED`, `nextStep: AWAITING_APPROVAL` aur limited permissions milti hain. Vendor status dashboard, profile, notifications, wallet/plan information aur payment history dekh sakta hai, lekin marketplace, checkout, listings, jobs aur lead operations database-backed KYC middleware se blocked rehte hain.

### 9.5 Admin KYC review

```text
GET  /admin/vendor-kyc
POST /admin/vendor-kyc/:userId/approve
POST /admin/vendor-kyc/:userId/reject
```

Approval:

- `SUBMITTED` ya exceptional correction case mein `REJECTED` se `APPROVED`.
- KYC permission approve hoti hai; separate account activation state change nahi hoti.
- Approval email aur in-app notification vendor ko jaati hai.
- Vendor full marketplace capabilities use kar sakta hai.

Rejection:

- `SUBMITTED` ya correction case mein `APPROVED` se `REJECTED`.
- Rejection reason save hota hai.
- Active vendor login karke reason dekh, KYC correct aur resubmit kar sakta hai.
- Rejection email aur notification jaati hai.

`isActive` sirf administrative account suspension ko represent karta hai. KYC approve/reject karna intentionally suspended account ko automatically reactivate nahi karta.

Deployment note: purane code se already `SUBMITTED` aur inactive hue vendors ko Admin vendor list mein review karke `/admin/vendors/:userId/activate` se one-time reactivate karna hoga. Bulk automatic reactivation intentionally nahi ki gayi, kyunki usse manually suspended vendor galti se active ho sakta hai.

KYC lifecycle:

```text
PENDING -> SUBMITTED -> APPROVED
                     -> REJECTED -> resubmit -> SUBMITTED

Admin correction paths:
REJECTED -> APPROVED
APPROVED -> REJECTED
```

---

## 10. Vendor management flow

Admin endpoints:

```text
GET  /admin/vendors
GET  /admin/vendors/:userId
POST /admin/vendors/:userId/activate
POST /admin/vendors/:userId/deactivate
```

Admin list mein user state, KYC state, company details aur timestamps dekh sakta hai. Deactivation login aur commerce access block karti hai. Activate/deactivate actions server audit logs mein record hote hain; dedicated database audit table current implementation mein nahi hai.

Public vendor APIs sirf active, KYC-approved vendors ka safe profile expose karti hain:

```text
GET /vendors
GET /vendors/:vendorId
```

Private contact, documents aur declarations public response mein return nahi hote.

---

## 11. Service catalog flow

Service catalog hierarchy:

```text
Service Category
  +--> Service 1
  +--> Service 2
  +--> Service 3
```

Examples: category `Wedding Planning`, services `Venue`, `Photography`, `Catering`.

Public:

```text
GET /service-categories
GET /service-categories/:categoryId
```

Super Admin:

```text
POST   /super-admin/service-categories
GET    /super-admin/service-categories
GET    /super-admin/service-categories/:id
PATCH  /super-admin/service-categories/:id
DELETE /super-admin/service-categories/:id
POST   /super-admin/service-categories/:id/services
PATCH  /super-admin/services/:serviceId
DELETE /super-admin/services/:serviceId
```

Catalog categories KYC selection, vendor offerings, subscription entitlements, service listings aur lead matching mein reuse hoti hain. Isliye IDs aur active states platform ke multiple modules ko affect karte hain.

---

## 12. Subscription plan flow

### 12.1 Super Admin plan configuration

Plan lifecycle:

```text
DRAFT -> ACTIVE -> INACTIVE
   \----------------> ARCHIVED
```

Super Admin plan mein define kar sakta hai:

- Name/description/pricing/currency
- Billing period
- Included credits
- Direct lead credit price
- Maximum public service packages
- Job portal access
- Maximum job posts
- Allowed categories
- Extra rules/features

Only active plans public aur vendor purchase lists mein available hote hain.

### 12.2 Public plan browsing

```text
GET /subscription-plans
GET /subscription-plans/:planId
```

### 12.3 Vendor plan selection

```text
GET /vendor/subscriptions/plans
```

Vendor-specific response batata hai:

- Current plan kaunsa hai.
- Plan purchase allowed hai ya nahi.
- Suggested action/button label kya hona chahiye.

### 12.4 Subscription checkout

```http
POST /api/v1/vendor/subscriptions/checkout
```

Purchase ke liye vendor:

- Active hona chahiye.
- KYC-approved hona chahiye.
- Active plan select karna chahiye.
- Same current plan dobara activate nahi kar sakta.

Checkout commerce order aur provider payment attempt create karta hai. `idempotencyKey` duplicate clicks/requests se duplicate order creation reduce karta hai.

### 12.5 Payment completion ke baad

Successful fulfillment:

- Commerce order `FULFILLED` hota hai.
- Vendor subscription active hoti hai.
- Plan fields snapshots subscription par save hote hain.
- Included credits wallet mein add ho sakte hain aur ledger entry banti hai.
- Payment status notification vendor ko milti hai.

Snapshot ka benefit: future mein plan edit hone par existing purchase ki historical entitlement unexpectedly change nahi hoti.

### 12.6 Vendor entitlements

```text
GET /vendor/subscriptions/current
GET /vendor/subscriptions
GET /vendor/subscriptions/:subscriptionId
```

Current endpoint active plan, allowed categories, service-listing usage, remaining slots, job access aur remaining job posts return karta hai.

---

## 13. Payment system flow

Payment module subscriptions aur credit packs dono ke liye reusable hai.

```text
Checkout request
  -> CommerceOrder create/reuse
  -> PaymentAttempt create
  -> Provider order create
  -> Frontend checkout
  -> Verify API or webhook
  -> Signature + amount + currency validation
  -> Idempotent fulfillment
  -> Subscription activate OR credits add
  -> Notification
```

Order statuses:

```text
CREATED
PAYMENT_PENDING
PAID
FULFILLED
PAYMENT_FAILED
CANCELLED
REFUNDED
PARTIALLY_REFUNDED
```

User payment endpoints:

```text
GET  /payments/orders
GET  /payments/orders/:orderId
POST /payments/orders/:orderId/retry
POST /payments/orders/:orderId/verify
```

Webhook:

```text
POST /payments/webhooks/:provider
```

Webhook raw request body aur provider signature verify hoti hai. Provider event IDs unique store hote hain, isliye duplicate webhook idempotently accept ho sakta hai. Razorpay account ke unrelated order events ignore karke successful acknowledgement diya ja sakta hai taaki endless retries na hon.

Local STUB provider mein test signature `STUB_OK` use hoti hai. Production mein Razorpay keys aur webhook secret required hain.

---

## 14. Credit wallet aur credit packs

### 14.1 Vendor wallet

```http
GET /api/v1/vendor/credits
```

Response current credit balance aur latest ledger entries return karta hai.

Ledger transaction types include:

- Joining bonus
- Credit pack purchase
- Subscription credits
- Lead unlock debit
- Refund
- Admin adjustment

### 14.2 Credit packs

Super Admin active credit packs create/update/deactivate karta hai. Vendor active packs list aur checkout kar sakta hai:

```text
GET  /vendor/credits/packs
POST /vendor/credits/checkout
```

Successful payment ke baad pack credits exactly once wallet mein add hote hain aur audited transaction entry create hoti hai.

### 14.3 Manual adjustment

```http
POST /api/v1/super-admin/vendors/:vendorUserId/credits/adjust
```

Super Admin positive ya negative adjustment reason ke saath kar sakta hai. Negative adjustment balance ko zero se neeche nahi le ja sakta.

---

## 15. Vendor service listing flow

### 15.1 Prerequisites

Vendor ko listing ke liye:

- Authenticated vendor hona chahiye.
- Active subscription chahiye.
- Selected category subscription mein included honi chahiye.
- Selected service us category ka active catalog service hona chahiye.

### 15.2 Listing lifecycle

```text
DRAFT -> PENDING_REVIEW -> APPROVED -> Public
  ^            |
  |            +--> REJECTED -> edit -> DRAFT -> resubmit
  |
  +---- pending listing withdraw/edit
```

Vendor APIs:

```text
POST   /vendor/service-listings?draft=true|false
GET    /vendor/service-listings
GET    /vendor/service-listings/:listingId
PATCH  /vendor/service-listings/:listingId
DELETE /vendor/service-listings/:listingId
POST   /vendor/service-listings/:listingId/submit
POST   /vendor/service-listings/:listingId/withdraw
```

Important rules:

- Draft/rejected listings editable aur deletable hain.
- Pending listing edit karne par listing draft mein return hoti hai.
- Approved listing vendor directly edit nahi kar sakta.
- Submit/approval time par subscription entitlement dobara check hota hai.
- Public package limit subscription snapshot se enforce hoti hai.

### 15.3 Admin review

```text
GET  /admin/service-listings
GET  /admin/service-listings/:listingId
POST /admin/service-listings/:listingId/approve
POST /admin/service-listings/:listingId/reject
POST /admin/service-listings/:listingId/disable
POST /admin/service-listings/:listingId/enable
```

Approval ke baad listing published hoti hai. Rejection reason ke saath vendor edit/resubmit kar sakta hai. Disable temporary public visibility remove karta hai without deleting approval history; enable entitlement recheck ke baad republish karta hai.

### 15.4 Public discovery

```text
GET /service-listings
GET /service-listings/category/:categoryId
GET /service-listings/:listingId
```

Public list mein sirf approved, enabled aur currently entitled vendor services aati hain. Search category, service, vendor aur text filters support karta hai.

---

## 16. Global lead marketplace flow

### 16.1 Customer form configuration

```http
GET /api/v1/leads/form-config?categoryId=...&serviceId=...
```

Selected category/service ke basis par frontend ko form configuration milti hai.

### 16.2 Public lead submission

```http
POST /api/v1/leads
```

Route public hai. Valid client token optional hai:

- Token nahi: anonymous lead.
- Valid `CLIENT` token: lead client account se link hoti hai.

Lead submit payload contact fields, category/service, message aur metadata contain karta hai. `metadata.termsAccepted` true mandatory hai.

New lead:

```text
type = GLOBAL
status = PENDING
creditCost = not yet assigned
```

### 16.3 Admin lead moderation

```text
PENDING -> VERIFIED -> ACTIVE -> EXPIRED/CLOSED
    \-----------> REJECTED
```

Admin endpoints:

```text
GET   /admin/leads
GET   /admin/leads/:leadId
PATCH /admin/leads/:leadId/verify
PATCH /admin/leads/:leadId/activate
PATCH /admin/leads/:leadId/reject
```

Flow:

1. Admin submitted contact/requirement verify karta hai.
2. `PENDING` lead ko `VERIFIED` karta hai.
3. Activation ke time credit cost, maximum unlocks aur optional expiry set karta hai.
4. Active lead matching vendor marketplace mein visible hoti hai.

### 16.4 Vendor offerings aur matching

```text
GET /vendor/offerings
PUT /vendor/offerings
```

Vendor category offerings set karta hai. Active global leads vendor ki active offered categories ke against match hoti hain.

### 16.5 Lead marketplace

```text
GET  /vendor/leads/marketplace
GET  /vendor/leads/marketplace/:leadId
POST /vendor/leads/:leadId/purchase
GET  /vendor/leads/purchased
GET  /vendor/leads/purchased/:leadId
```

Purchase se pehle contact details masked hoti hain. Purchase transaction atomically:

1. Existing purchase check karti hai.
2. Lead active, unexpired aur matching check karti hai.
3. Maximum unlock capacity reserve karti hai.
4. Vendor KYC-approved, active aur sufficient balance check karti hai.
5. Credits debit karti hai.
6. Lead purchase aur ledger record create karti hai.
7. Contact data unlock karti hai.
8. Vendor notification create karti hai.

Race conditions reduce karne ke liye serializable database transaction use hoti hai. Final allowed unlock ke baad lead expire ho sakti hai.

---

## 17. Job portal flow

### 17.1 Vendor job posting

Vendor ko active subscription with job portal access chahiye.

```text
POST   /vendor/job-listings
GET    /vendor/job-listings
GET    /vendor/job-listings/:jobId
PATCH  /vendor/job-listings/:jobId
DELETE /vendor/job-listings/:jobId
POST   /vendor/job-listings/:jobId/submit
```

Lifecycle:

```text
DRAFT -> PENDING_REVIEW -> APPROVED -> Public
  ^            |
  +-- REJECTED-+
```

Draft/rejected jobs editable/deletable hain. Submit par current entitlement aur `maxJobPosts` limit check hoti hai.

### 17.2 Admin job management

Admin vendor job review ke alawa directly job create/import bhi kar sakta hai. Admin-created job optionally vendor se linked ya unassigned ho sakti hai.

```text
POST   /admin/job-listings
GET    /admin/job-listings
GET    /admin/job-listings/:jobId
PATCH  /admin/job-listings/:jobId
DELETE /admin/job-listings/:jobId
POST   /admin/job-listings/:jobId/approve
POST   /admin/job-listings/:jobId/reject
```

Approval published/visible timestamps set karta hai. Public list sirf approved, visible, published aur non-expired jobs return karti hai.

### 17.3 Public job browsing and application

```text
GET  /job-listings
GET  /job-listings/:jobId
POST /uploads/file                 purpose=job-resume
POST /job-listings/:jobId/applications
```

Application flow:

1. Candidate PDF resume upload karta hai.
2. Cloudinary URL receive hota hai.
3. Candidate form, resume URL aur consent submit karta hai.
4. Backend job public aur deadline-valid check karta hai.
5. Same job + same email duplicate application block hoti hai.
6. Vendor job ho to application automatically vendor ko assign hoti hai.
7. Initial application status `SUBMITTED` hota hai.

Public job applications per-IP rate limited hain.

### 17.4 Application processing

Status lifecycle options:

```text
SUBMITTED -> REVIEWING -> SHORTLISTED -> HIRED
                         \-----------> REJECTED
```

Admin all/assigned/unassigned applications manage kar sakta hai. Vendor sirf apne jobs se assigned applications access kar sakta hai.

```text
GET   /admin/job-applications
GET   /admin/job-applications/:applicationId
PATCH /admin/job-applications/:applicationId/status

GET   /vendor/job-applications
GET   /vendor/job-applications/:applicationId
PATCH /vendor/job-applications/:applicationId/status
```

Latest status note application par save hota hai.

---

## 18. Blog flow

Admin:

```text
POST   /admin/blogs
GET    /admin/blogs
GET    /admin/blogs/:blogId
PATCH  /admin/blogs/:blogId
DELETE /admin/blogs/:blogId
```

Public:

```text
GET /blogs
GET /blogs/:slug
```

Slug unique hota hai. Public route sirf active aur non-deleted blogs expose karta hai. Delete soft-delete behavior use karta hai, jisse historical database row preserve rehti hai.

---

## 19. Imported vendor directory flow

Yeh registered/KYC-approved marketplace vendors se separate directory hai. Admin external vendor CSV import kar sakta hai.

### 19.1 Import

```http
POST /api/v1/admin/imported-vendors/import
```

CSV flow:

1. File parse hoti hai.
2. Required headers `Company name` aur `Category` check hote hain.
3. Maximum 5,000 rows enforce hote hain.
4. Phone, website, rating/review data normalize hota hai.
5. Validation issues record hote hain.
6. Identity fingerprint se duplicates deduplicate/upsert hote hain.
7. Import option ke basis par records published ya private rehte hain.

Admin APIs:

```text
GET   /admin/imported-vendors
GET   /admin/imported-vendors/:vendorId
PATCH /admin/imported-vendors/:vendorId/visibility
```

Public APIs:

```text
GET /vendors/directory
GET /vendors/directory/:vendorId
```

Public ko sirf published records aur safe selected fields milte hain.

---

## 20. Notifications flow

Notification types currently include:

- KYC submitted
- KYC approved
- KYC rejected
- Lead assigned/unlocked
- Payment status changed

Authenticated user endpoints:

```text
GET    /notifications
GET    /notifications/unread-count
PATCH  /notifications/:notificationId/read
PATCH  /notifications/read-all
DELETE /notifications/:notificationId
```

Notification service database row create karne ke saath Socket.IO room/event emit kar sakti hai. Agar real-time client connected nahi ho, notification database se later retrieve ki ja sakti hai.

Notification access owner-scoped hai; user dusre user ki notification read/delete nahi kar sakta.

---

## 21. Contact Us flow

Public user bina login enquiry submit karta hai:

```http
POST /api/v1/contact-us
```

Fields:

- Full name
- Email
- Mobile number
- Wedding city
- Wedding date
- Services required
- Optional message

Per-IP limit: 10 submissions per hour.

Lifecycle:

```text
OPEN -> IN_PROGRESS -> RESOLVED
```

Admin:

```text
GET   /admin/contact-enquiries
GET   /admin/contact-enquiries/:enquiryId
PATCH /admin/contact-enquiries/:enquiryId
```

Admin search/filter, internal note aur status update kar sakta hai. `RESOLVED` par timestamp set hota hai. Current module automatic customer email/SMS acknowledgement nahi bhejta.

---

## 22. Super Admin platform setup flow

Fresh environment mein recommended order:

1. Environment variables configure karein.
2. Prisma migrations deploy karein.
3. Prisma Client generate karein.
4. Seed command se initial Super Admin create karein.
5. Super Admin login kare.
6. Required Admin accounts create kare.
7. Service categories aur services create kare.
8. Subscription plans create karke activate kare.
9. Credit packs create kare.
10. Payment provider configure kare.
11. SMTP, Cloudinary, MSG91 aur KYC provider verify kare.
12. Frontend CORS origin configure kare.
13. Health, auth aur role-based smoke tests run kare.

Commands:

```bash
npm run prisma:deploy
npm run prisma:generate
npm run seed:super-admin
npm start
```

---

## 23. Main database domains

| Domain | Main models |
|---|---|
| Identity | User, CustomerProfile, VendorProfile |
| Authentication | RefreshToken, EmailOtp, RegistrationVerification |
| KYC | VendorKyc, VendorKycDocument, VendorKycServiceCategory |
| Catalog | ServiceCategory, Service |
| Offerings | VendorCategoryOffering |
| Subscription | SubscriptionPlan, VendorSubscription, plan categories/payments |
| Marketplace | VendorServiceListing |
| Leads | Lead, LeadPurchase, VendorCreditTransaction |
| Payments | CommerceOrder, PaymentAttempt, PaymentWebhookEvent |
| Credits | CreditPack, CreditPackPurchase |
| Jobs | JobListing, JobApplication |
| Content | Blog |
| Directory | ImportedVendor |
| Communication | Notification, ContactEnquiry |

Prisma schema modular hai: har major model ka separate `.prisma` file hai, aur Prisma folder schema sab files merge karta hai.

---

## 24. Important status map

| Module | Statuses |
|---|---|
| Vendor KYC | `PENDING`, `SUBMITTED`, `APPROVED`, `REJECTED` |
| Lead | `PENDING`, `VERIFIED`, `ACTIVE`, `REJECTED`, `EXPIRED`, `CLOSED` |
| Plan | `DRAFT`, `ACTIVE`, `INACTIVE`, `ARCHIVED` |
| Vendor subscription | `PENDING_PAYMENT`, `ACTIVE`, `EXPIRED`, `CANCELLED`, `PAYMENT_FAILED` |
| Service listing | `DRAFT`, `PENDING_REVIEW`, `APPROVED`, `REJECTED` |
| Job listing | `DRAFT`, `PENDING_REVIEW`, `APPROVED`, `REJECTED` |
| Job application | `SUBMITTED`, `REVIEWING`, `SHORTLISTED`, `REJECTED`, `HIRED` |
| Contact enquiry | `OPEN`, `IN_PROGRESS`, `RESOLVED` |
| Commerce order | `CREATED`, `PAYMENT_PENDING`, `PAID`, `FULFILLED`, `PAYMENT_FAILED`, `CANCELLED`, `REFUNDED`, `PARTIALLY_REFUNDED` |

Frontend ko raw status strings ko centrally map karke labels/colors/actions decide karne chahiye.

---

## 25. Security model

Implemented protections:

- Helmet security headers
- Configurable CORS
- JSON body size limit
- JWT signature and expiry validation
- Role-based authorization
- bcrypt password hashing
- Hashed refresh tokens/OTPs
- Refresh-token rotation and revocation
- Strict Zod request schemas
- Owner-scoped database queries
- Upload MIME/size/purpose checks
- Rate limits on sensitive public flows
- Payment signature, amount and currency verification
- Webhook idempotency
- Database transactions for money/credits/lead purchases
- Public/private response field separation

Production recommendations:

- In-memory rate limiter ko Redis-backed limiter se replace karein when horizontally scaling.
- Secrets source control mein commit na karein.
- HTTPS mandatory rakhein.
- Structured audit log table add karein.
- Monitoring/error tracking configure karein.
- Database backup aur migration rollback process maintain karein.

---

## 26. Frontend application structure suggestion

### Public website

- Home
- Service categories
- Vendor/service listing search
- Vendor detail
- Subscription plans
- Job listing/detail/application
- Blogs
- Imported vendor directory
- Global requirement form
- Contact Us
- Login/register/password reset

### Client panel

- Profile
- Submitted leads, agar future client history endpoint add ho
- Notifications

### Vendor panel

- Dashboard
- KYC wizard/status
- Subscription and entitlements
- Service listings
- Job listings/applications
- Lead marketplace/purchased leads
- Credit wallet/packs
- Payments/orders
- Notifications
- Profile

### Admin panel

- Vendor KYC queue
- Vendor management
- Lead review/pricing
- Service listing review
- Job listing review
- Job applications
- Blogs
- Imported vendor directory
- Contact enquiries

### Super Admin panel

- Admin management
- Service catalog
- Subscription plans and purchases
- Credit packs
- Vendor credit adjustment
- All Admin modules

---

## 27. Postman testing order - complete project

Postman files:

```text
docs/postman/Immify-API.postman_collection.json
docs/postman/Immify-API-Local.postman_environment.json
```

Recommended end-to-end order:

1. Health check.
2. Super Admin login.
3. Create service category/services.
4. Create and activate subscription plans.
5. Create credit packs.
6. Register vendor with email + MSG91 verification tokens.
7. Vendor login.
8. Upload/verify KYC documents.
9. Submit KYC.
10. Admin/Super Admin approve KYC.
11. Vendor login again.
12. Vendor subscription checkout and payment verification.
13. Create service listing and submit.
14. Admin approve service listing.
15. Verify public listing/vendor APIs.
16. Submit global lead.
17. Admin verify and activate lead with pricing.
18. Vendor configure offerings and purchase lead.
19. Vendor create job and submit.
20. Admin approve job.
21. Public candidate upload resume and apply.
22. Vendor/admin update application status.
23. Create/publish blog.
24. Import/publish directory vendor.
25. Submit and resolve Contact Us enquiry.
26. Verify notifications and payment order history.

Environment variables such as IDs and tokens Postman test scripts automatically populate karte hain jahan configured hai.

---

## 28. End-to-end example story

### Platform preparation

1. Super Admin service catalog banata hai.
2. Subscription plan aur credit pack activate karta hai.
3. Admin operations team account create hota hai.

### Vendor story

1. Vendor email aur mobile verify karke register karta hai.
2. Usko 100 joining credits milte hain.
3. Vendor login karke PAN verify aur KYC submit karta hai.
4. Submission par account review ke liye temporarily deactivate hota hai.
5. Admin KYC approve karta hai; vendor reactivate aur notify hota hai.
6. Vendor subscription purchase karta hai.
7. Payment fulfill hone par entitlements active hote hain.
8. Vendor service listing draft bana kar review mein bhejta hai.
9. Admin approve karta hai; public users listing dekh sakte hain.
10. Vendor job draft submit karta hai; admin approval ke baad public job live hoti hai.
11. Candidate apply karta hai; vendor application process karta hai.
12. Vendor offered categories set karke matching leads browse karta hai.
13. Vendor credits spend karke lead contact unlock karta hai.

### Customer/public story

1. Customer public category/vendor/service browse karta hai.
2. Suitable service na mile to global requirement form submit karta hai.
3. Admin lead verify, price aur activate karta hai.
4. Matching vendors masked lead dekhte hain.
5. Vendor purchase ke baad customer contact unlock karta hai.
6. General enquiry ke liye customer Contact Us form submit kar sakta hai.
7. Admin enquiry ko in progress aur resolved karta hai.

---

## 29. Current implementation notes aur limitations

1. Rate limiter process memory mein hai; multiple instances ke liye Redis recommended hai.
2. Surepass provider mode production se pehle verify karna zaruri hai.
3. Contact Us automatic email/SMS acknowledgement nahi bhejta.
4. Contact admin-note history nahi, latest note save hota hai.
5. Vendor activation/deactivation ke dedicated audit rows nahi; logs use hote hain.
6. Client dashboard ke liye submitted-lead history endpoint current public routes mein nahi hai.
7. Job application status note latest value hai, full history nahi.
8. Some old documentation lines current code se outdated ho sakti hain; routes/services aur Postman collection current source of truth hone chahiye.
9. Public upload endpoint ko production mein stronger anti-abuse controls/CAPTCHA se enhance kiya ja sakta hai.
10. Subscription/credit payment test ke liye STUB provider useful hai; live deployment mein Razorpay configuration aur webhook verification mandatory hai.

---

## 30. Quick endpoint map

| Area | Base path |
|---|---|
| Health | `/health` |
| Authentication | `/auth` |
| Uploads | `/uploads` |
| Public leads | `/leads` |
| Public plans | `/subscription-plans` |
| Public catalog | `/service-categories` |
| Public listings | `/service-listings` |
| Public vendors/directory | `/vendors` |
| Public jobs | `/job-listings` |
| Public blogs | `/blogs` |
| Payments | `/payments` |
| Notifications | `/notifications` |
| Contact Us | `/contact-us` |
| Vendor panel | `/vendor` |
| Admin panel | `/admin` |
| Super Admin panel | `/super-admin` |

All paths local development mein `/api/v1` ke under mount hote hain.

---

## 31. Final project summary

Immify ka central business cycle yeh hai:

```text
Super Admin catalog/plans configure karta hai
  -> Vendor verify/register karta hai
  -> Vendor KYC submit karta hai
  -> Admin approve karta hai
  -> Vendor subscription/credits purchase karta hai
  -> Vendor services/jobs publish karta hai
  -> Public users discover/apply/enquire karte hain
  -> Admin leads/content/enquiries moderate karta hai
  -> Vendor leads aur applications process karta hai
  -> Notifications, payments aur ledgers activity track karte hain
```

Architecture layered hai: routes access define karte hain, validators input safe banate hain, services business rules enforce karti hain, repositories Prisma/database operations handle karte hain, aur role-based routes har actor ko uski allowed capabilities tak limit karte hain.
