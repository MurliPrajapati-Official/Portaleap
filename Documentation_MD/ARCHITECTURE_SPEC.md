# Master System Architecture & Security Specification
**Platform**: Portaleap / Omniflow Enterprise Operating System  
**Version**: 8.0.0 (Bank-Grade Audit-Verified Specification)  
**Date**: August 2026  

---

## 1. Executive System Overview & Cloudflare Shield Delegation

To prevent database crash attacks, unauthorized data access, and database billing runaway, **the Client Browser NEVER connects directly to Firebase Firestore or Firebase Storage**.

All incoming traffic passes through a **Cloudflare Edge Worker Gateway & Queue Buffer**. High-volume requests (>10 req/sec) or runaway client loops are throttled at the Cloudflare Edge before they can reach Firebase.

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                                     CLIENT BROWSER                                      │
└───────────────────────────┬─────────────────────────────────────────────┘
                                            │
                      ┌─────────────────────┴─────────────────────┐
                      │                                           │
                      ▼                                           ▼
         ┌──────────────────────────┐               ┌──────────────────────────┐
         │    CLERK AUTHENTICATION  │               │  CLOUDFLARE EDGE WORKER  │
         │ (Identity & Credentials) │               │   (API Proxy & Firewall) │
         └──────────────────────────┘               └─────────────┬────────────┘
                                                                  │
                                            ┌─────────────────────┴─────────────────────┐
                                            │  CLOUDFLARE EDGE SHIELD ENGINE            │
                                            ├───────────────────────────────────────────┤
                                            │ 1. Rate Limiter (Max 60 req/min per IP)   │
                                            │ 2. Burst Firewall (Drop 10+ req/sec loops)│
                                            │ 3. Cloudflare Queue (Buffer heavy traffic)│
                                            └─────────────────────┬─────────────────────┘
                                                                  │
                                            ┌─────────────────────┴─────────────────────┐
                                            │                                           │
                                            ▼                                           ▼
                             ┌─────────────────────────────┐             ┌─────────────────────────────┐
                             │   DATABASE LAYER            │             │   BINARY STORAGE VAULT      │
                             │    (Firebase Firestore)     │             │  (Firebase Cloud Storage)   │
                             └──────────────┬──────────────┘             └──────────────┬──────────────┘
                                            │                                           │
                                            └─────────────────────┬─────────────────────┘
                                                                  │ (Fetch Data)
                                                                  ▼
                                                    ┌───────────────────────────┐
                                                    │  CLOUDFLARE EDGE WORKER   │
                                                    └─────────────┬─────────────┘
                                                                  │ (Direct Response)
                                                                  ▼
                                                    ┌───────────────────────────┐
                                                    │      CLIENT BROWSER       │
                                                    └───────────────────────────┘
```

---

## 2. Server Response Flow & Cost Architecture

### A. Response Routing Flow
When the Cloudflare Edge Worker fetches data from Firebase Firestore or Firebase Cloud Storage, it **immediately returns the response directly to the Client Browser**. There is **NO extra server hop**.

### B. Database Protection vs. Edge Cost Realities
1. **Database Write/Read Quota Protection**:
   - If a bug or infinite `useEffect` loop triggers 10+ requests per second, the Cloudflare Edge Worker drops the loop instantly with **`HTTP 429 Too Many Requests`**.
   - Because the runaway loop is killed at the Cloudflare Edge, **0 read/write operations touch Firebase Firestore**, protecting database availability and preventing runaway database billing.
2. **Edge Cost Transparency**:
   - Edge Worker invocations, queued requests, retries, and access logging incur minimal Cloudflare Edge compute costs during traffic spikes. Cloudflare WAF bot rules, IP rate limiters, per-tenant quotas, and queue Dead-Letter Queues (DLQs) prevent edge compute cost inflation.

---

## 3. Delegation Matrix & Technology Architecture

| Feature / Responsibility | Delegated Service | Handling Mechanism & Details |
|---|---|---|
| **User Sign-up & Login** | **Clerk Auth** | Email/Password, Magic Links, Session Management, MFA, Password Resets. |
| **User Directory & Credentials** | **Clerk Auth** | Password hashes and user session JWT tokens are stored exclusively in Clerk. |
| **Password Updates & Expiry** | **Clerk Auth** | Handled natively via Clerk Account Settings UI or forced password recovery flows. |
| **Workspaces & Team Members** | **Firebase (Firestore)** | Workspace records, RBAC memberships (`Owner`, `Admin`, `Member`, `Viewer`). |
| **Document Metadata & Drafts** | **Firebase (Firestore)** | Document titles, status (`Draft`, `Sent`, `Signed`), owner IDs, workspace mappings. |
| **Interactive E-Sign Fields** | **Firebase (Firestore)** | Tag coordinates $(x,y)$, dimensions $(w,h)$, page numbers, field types (`signature`, `date`, `text`, `checkbox`, `whiteout`, `logo`). |
| **Multi-Recipient Groups** | **Firebase (Firestore)** | Grouping signing parties into multi-recipient sign workflows (`group_id`, `token`, `email`). |
| **Completed Signer Responses** | **Firebase (Firestore)** | E-signature values, text entries, and checkbox states linked to specific tag IDs. |
| **Subscription Tier Cache** | **Firebase (Firestore)** | Workspace plan tier (`Free`, `Starter`, `Agency`), billing status, expiration. |
| **UPI & Gateway Payment Audits** | **Firebase (Firestore)** | Transaction IDs (UTR), payment status (`Pending`, `Approved`), manual UPI audit trail. |
| **Activity Logs & Audit Trails** | **Firebase (Firestore)** | System activity logs and legal e-signature compliance audit trails (IP, User-Agent, SHA-256 hash). |
| **PDF File Storage** | **Firebase Cloud Storage** | Raw uploaded contract PDFs and finalized signed document PDFs. Bucket set to `public = false`. |
| **Signed URL & Proxy Stream** | **Cloudflare Worker / Firebase Admin** | Generates temporary (15-minute) signed download URLs or direct worker stream proxies for sensitive contracts. |
| **API Edge Security & Proxy** | **Cloudflare Worker** | Validates Bearer tokens, enforces Rate Limits, blocks direct DB/Storage exploitation. |
| **Traffic Queue Buffer** | **Cloudflare Queues** | Buffers and throttles concurrent requests >10/sec before forwarding to database. |
| **Transactional Email Relay** | **Cloudflare Worker + Resend** | HTML-escaped email delivery for sign requests, document completed alerts, and team invites. |

---

## 4. Universal Identity & Interconnection Blueprint

To ensure that Clerk Auth, Firebase Firestore Database, and Firebase Storage operate as one single cohesive system, all components link together through the **Universal ID Pattern**:

```
                       [ CLERK AUTHENTICATION ]
                                  │
                       Primary ID: clerk_user_id (e.g. "user_3HP8DIJ...")
                                  │
         ┌────────────────────────┴────────────────────────┐
         │                                                 │
         ▼                                                 ▼
┌──────────────────────────────────────┐     ┌──────────────────────────────────────┐
│       DATABASE METADATA RECORD       │     │         STORAGE BUCKET PATH          │
│        (Firebase Firestore)          │     │      (Firebase Cloud Storage)        │
├──────────────────────────────────────┤     ├──────────────────────────────────────┤
│ document_id: "doc_9a8b7c6d"          │     │ Bucket: "documents"                  │
│ owner_id:    "user_3HP8DIJ..."       │ ───►│ Path:   "documents/user_3HP8DIJ/     │
│ title:       "Client Contract.pdf"   │     │          doc_9a8b7c6d.pdf"           │
│ status:      "Draft"                 │     │ Access: Private (Requires Signed URL)│
└──────────────────────────────────────┘     └──────────────────────────────────────┘
```

### Interconnection Blueprint Rules

1. **User Identity Linking**:
   - Clerk provides the immutable user identifier: `clerk_user_id`.
   - In Firebase Firestore, `workspaces.owner_id` and `documents.owner_id` match `clerk_user_id`.
   - In Firebase Storage, files are stored at: `documents/{clerk_user_id}/{document_id}.pdf`.

2. **Recipient Token Linking**:
   - Every signer is issued a high-entropy CSPRNG unique cryptographic token (UUIDv4).
   - Tokens are stored in Firestore strictly as **SHA-256 hashes** (`token_hash`).
   - `recipients` collection links `token_hash` ➔ `document_id`.
   - Unauthenticated signers access contracts **only** via `https://portaleap.pages.dev/sign?token={recipient_token}`.

3. **Backend Proxy Execution Flow**:
   - Frontend calls Cloudflare Worker endpoint with header `Authorization: Bearer <clerk_jwt>`.
   - Worker passes Rate Limiter & Burst Firewall checks.
   - Cloudflare Worker validates `<clerk_jwt>` enforcing issuer (`clerk.portaleap.pages.dev`), audience (`azp` matching `https://portaleap.pages.dev`), and signature claims using `CLERK_SECRET_KEY`.
   - Worker verifies workspace tenant authorization server-side before querying Firestore.
   - Worker returns data directly to Frontend Browser.

---

## 5. Feature-by-Feature Operational Flow

### A. Authentication (Sign-up, Sign-in, Password Policy)
- **Sign-up & Sign-in**: Executed via Clerk UI components (`<SignIn />`, `<SignUp />`).
- **Password Policy**: Minimum 8 characters, requiring uppercase, lowercase, numbers, and special characters.
- **Password Change**: Users can change their password anytime inside the Clerk User Profile modal (`<UserButton />`).
- **Session Expiry**: Token exipries are short (15-60 minutes), automatically refreshed by Clerk SDK.

### B. Agreement Builder (Upload, Tags, Text, Shapes, Watermarks, Logos)
- **Upload PDF**: PDF uploaded via Worker proxy ➔ validated MIME `application/pdf`, magic bytes `%PDF-`, stripped JS/OpenAction streams, & max size 25MB ➔ stored in private Firebase Cloud Storage bucket.
- **Tag Placement**: Drag-and-drop interactive fields (`signature`, `date`, `text`, `checkbox`, `whiteout`, `logo`). Coordinates $(x, y, w, h)$ and page numbers saved in `tags` collection.
- **Saving as Draft**: Document status set to `'Draft'`. Drafts are strictly private to workspace owners and admins.

### C. Multi-Group & Multi-Recipient Signing Links
- **Single vs Multi-Party Links**: Workspace owner assigns single or multiple recipient emails.
- **Token Generation**: Each recipient receives a distinct CSPRNG cryptographic token stored as SHA-256 hash.
- **Sequential / Group Signing**: Group IDs (`group_id`) group signers. Notifications can be dispatched sequentially or simultaneously.
- **Public Client Signer Flow**: Recipients click email link (`https://portaleap.pages.dev/sign?token=xyz`) ➔ Token is immediately exchanged server-side for a short-lived `__Host-signer-session` HttpOnly cookie ➔ Query string is stripped from browser history (`history.replaceState`) ➔ Signer can **only** view and sign the specific assigned contract version.

### D. Workspace Collaboration & Team Permissions (RBAC)
- **Owner**: Full administrative control, billing, member deletion, document deletion.
- **Admin**: Document creation, tag placement, recipient invitations, member management. Cannot self-promote to Owner or remove last Owner.
- **Member**: Document creation, signing request generation, activity log viewing.
- **Viewer**: Read-only access to completed agreements and activity metrics.

### E. Subscription Tier System & Payments (Razorpay)
- **Free Tier**: Up to 3 active agreements, standard e-signatures, community support.
- **Starter Tier**: Unlimited agreements, custom branding, audit trail logs.
- **Agency Tier**: Unlimited agreements, multi-workspace support, team RBAC, dedicated support.
- **Payment Verification**: Razorpay Hosted Checkout ➔ Worker `/api/razorpay/verify-payment` validates raw HMAC SHA-256 payload signature with `RAZORPAY_KEY_SECRET`, binds `order_id` ➔ `workspace_id` & `amount`, and checks `webhook_events` for idempotency deduplication before upgrading subscription.

### F. Activity Logs & Legal Audit Trails
- **System Activity Logs**: Events logged for document creation, status changes, and tier upgrades. Ordered by `created_at DESC`.
- **Legal Audit Trails**: Every signing step logs explicit legal consent, IP address, browser User-Agent, recipient email, timestamp, and SHA-256 document integrity hash (ESIGN & eIDAS compliant).

---

## 6. Route Navigation & Access Protection Matrix

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          PORTALEAP ROUTE MAP                                │
├───────────────────────────────┼───────────────────────────────┼─────────────┤
│ PUBLIC ROUTES                 │ PROTECTED WORKSPACE ROUTES    │ SIGNER FLOW │
│ (Accessible to Anyone)        │ (Requires Clerk Auth)         │ (Tokenized) │
├───────────────────────────────┼───────────────────────────────┼─────────────┤
│ /                             │ /dashboard                    │ /sign?token=│
│ /features                     │ /builder/:id                  │ /view/:id   │
│ /how-it-works                 │ /settings                     │             │
│ /#pricing                     │                               │             │
│ /about                        │                               │             │
│ /contact                      │                               │             │
│ /privacy, /terms              │                               │             │
└───────────────────────────────┴───────────────────────────────┴─────────────┘
```

| Route Path | Access Level | Unauthenticated Access Allowed? | Protection Mechanism |
|---|---|:---:|---|
| `/` | Public | Yes | None |
| `/features` | Public | Yes | None |
| `/how-it-works` | Public | Yes | None |
| `/about`, `/contact` | Public | Yes | None |
| `/privacy`, `/terms` | Public | Yes | None |
| `/sign?token={token}` | Signer Flow | **Yes (Tokenized)** | Scoped token resolver exchanges `token_hash` for `__Host-signer-session` HttpOnly cookie. |
| `/view/{id}` | Signer / Public | **Yes (Tokenized)** | Read-only view for completed signed agreements via valid token session or document owner session. |
| `/dashboard` | **Protected** | **NO** | Guarded by `effectiveLoggedIn` (`Clerk.isSignedIn`). Unauthenticated users redirected to Clerk login modal. |
| `/builder/*` | **Protected** | **NO** | Guarded by `effectiveLoggedIn` + Workspace RBAC write permission check. |

---

## 7. Security Architecture, Anti-DDoS & Attack Mitigation

> [!CAUTION]
> **CRITICAL SECURITY REQUIREMENT**: Direct client database and storage access must be blocked. Attackers must NOT be able to open Network Tabs, copy credentials, and execute 40,000,000 requests/min or leak private drafts.

```
ATTACKER ATTEMPT: Direct Firebase Firestore / Storage Scraping or Runaway Loop
[ Network Tab ] ───► Copy Config ───► Execute 40M Requests/Min 
                                              │
                                              ▼
                                   [ BLOCKED BY CLOUDFLARE EDGE SHIELD ]
                                   1. Burst Firewall: Drop 10+ req/sec loops
                                   2. Rate Limiter: Max 60 req/min per IP
                                   3. Cloudflare Queue: Buffer heavy spikes
                                   4. Firebase DB Access: 0 Requests Passed!
```

### A. Direct Database & Storage Attack Mitigation
1. **Cloudflare Edge Verification Gate**:
   - **Every single incoming request** MUST first be verified and processed by the Cloudflare Worker Edge server.
   - The client browser NEVER talks directly to Firebase Firestore or Firebase Storage.
2. **Public Firebase Configuration Clarity**:
   - Firebase web configuration identifiers (API Key, App ID, Project ID) are public by design.
   - Security relies strictly on deny-by-default Firestore/Storage rules, Cloudflare Worker proxy authorization, least-privilege Admin SDK credentials, and tenant quotas.
3. **Private Storage Buckets (`rules_version = '2'`)**:
   - Firebase Storage bucket `documents` is configured with `allow read, write: if false;` for default public access.
   - Direct HTTP GET requests to raw file URLs return `403 Forbidden`. Access is allowed exclusively via 15-minute encrypted Signed URLs or worker stream proxying.
4. **Fail-Closed Firestore Security Rules**:
   - Collections (`documents`, `tags`, `recipients`, `responses`, `templates`) have fail-closed security rules.
   - If an attacker attempts to bypass Cloudflare and query Firebase directly, Firestore returns `Permission Denied`.
5. **No Unsaved Draft Leakage**:
   - `documents` collection rules strictly require `status != 'Draft'` for recipient access. Drafts cannot be enumerated or viewed by signers or external users.

### B. Cloudflare Edge Rate Limiting & Burst Protection
1. **Worker Rate Limiting (`MY_RATE_LIMITER`)**:
   - All API requests passing through Cloudflare Worker are rate-limited:
     - **General API Calls**: Max **60 requests per minute per IP**.
     - **Auth & Payment Verification**: Max **5 attempts per 15 minutes per IP**.
     - **AI & Heavy Operations**: Max **10 operations per minute per user**.
     - **Burst Firewall**: Drops any client burst exceeding **10 requests per second** instantly with `HTTP 429 Too Many Requests`.
2. **Signer Link Rate Limiting**:
   - Unauthenticated signing requests (`/sign?token=xyz`) are rate-limited to **10 requests per minute per IP** to prevent brute-force token scanning.

### C. Webhook Signature Verification
- **Razorpay Webhooks**: Validates HMAC SHA-256 signature header (`x-razorpay-signature`) using `RAZORPAY_WEBHOOK_SECRET`. Unauthenticated webhooks return `401 Unauthorized`.
- **Clerk Webhooks**: Validates Svix signature headers using `CLERK_WEBHOOK_SECRET`.

### D. Input Sanitization & HTML Escaping (XSS Prevention)
- All transactional email parameters (`docTitle`, `recipientName`, `actionUrl`) pass through `escapeHtml` and `sanitizeUrl` in [emailTemplates.ts](file:///c:/Users/pc/Desktop/Saas/backend-worker/src/modules/notifications/emailTemplates.ts) before template rendering.
- Action URLs are restricted strictly to `http://` and `https://` schemas (preventing `javascript:` URI execution).

### E. CORS Whitelisting & HTTP Security Headers
- **CORS**: `ALLOWED_ORIGIN` is pinned strictly to `https://portaleap.pages.dev`. Wildcard `*` CORS is prohibited.
- **HTTP Security Headers**:
  - `Content-Security-Policy`: Standard strict script/frame policies.
  - `X-Frame-Options`: `DENY` (prevents clickjacking on workspace screens).
  - `X-Content-Type-Options`: `nosniff`.
  - `Strict-Transport-Security`: `max-age=31536000; includeSubDomains`.

---

## 8. Bank-Grade Security Controls (Resolving Security Audit 2 Gaps)

### 8.1 Signer Token-to-Cookie Exchange & URL Redaction
- **Instant Token Exchange**: When a signer opens `https://portaleap.pages.dev/sign?token=xyz`, the Worker verifies `SHA-256(token)` against `recipients` collection and immediately issues a short-lived `__Host-signer-session` `HttpOnly`, `SameSite=Strict`, `Secure` session cookie (1-hour expiry).
- **URL Sanitization**: The frontend immediately strips the `?token=` parameter from the URL using `window.history.replaceState({}, '', '/sign')`.
- **Zero Query-String Logging**: Cloudflare Worker and analytics access logs strip query parameters from logged request URLs.

### 8.2 Tamper-Evident Merkle Audit Trail
- **Cryptographic Hash Chaining**: Every audit trail entry includes a `previous_hash` field referencing the SHA-256 digest of the preceding audit record:
  $$\text{hash}_n = \text{SHA256}(\text{hash}_{n-1} \parallel \text{event\_data}_n \parallel \text{timestamp}_n)$$
- **WORM Storage Scoping**: Audit log documents are stored in an append-only collection where update and delete permissions are blocked at the GCP IAM and Firestore rule layers.
- **Trusted Timestamps**: Audit timestamps are recorded using RFC 3161 compliant server time.

### 8.3 Advanced PDF Content Disarm & Reconstruction (CDR)
- **Deep Stream Inspection**: Upload pipeline inspects raw PDF byte streams for:
  - Magic bytes (`%PDF-`).
  - Active execution triggers (`/JS`, `/JavaScript`, `/OpenAction`, `/Launch`, `/EmbeddedFiles`, `/XFA`).
  - Decompression bombs (enforcing a maximum 50MB uncompressed stream ratio limit).
- **Isolated Rendering Sandbox**: PDF rendering in the browser operates inside a WebAssembly sandboxed worker instance with zero network or DOM access.

### 8.4 Service Account Scoping & Credential Isolation
- **Environment Separation**: Staging and Production utilize completely isolated Firebase projects (`portaleap-stage` vs `portaleap-prod`).
- **Least-Privilege GCP IAM**: Cloudflare Worker credentials utilize scoped GCP IAM roles (`roles/datastore.user` bounded to workspace namespaces) rather than project owner rights.
- **Secret Management & Alerts**: Credentials are rotated every 90 days via GCP Secret Manager. GCP anomaly detection alerts trigger automatically on unusual read or storage download spikes.

### 8.5 Payment Gateway Integrity & Raw Payload Signature Verification
- **Raw Webhook Verification**: Razorpay webhooks validate the raw unparsed request payload signature (`x-razorpay-signature`) before JSON deserialization.
- **Server-Side Order Binding**: The server binds `order_id` ➔ `workspace_id`, `amount`, `currency`, and `plan_tier`. Webhook updates must match the exact pre-registered server order.
- **Atomic Idempotency Writes**: Webhook deduplication (`webhook_events`) and workspace plan updates execute inside a single atomic Firestore transaction.

### 8.6 Multi-Tier Quotas & Cloudflare Queue Concurrency Safeguards
- **Multi-Layered Rate Limits**:
  - **IP Rate Limit**: Max 60 req/min per IP.
  - **User/Workspace Quotas**: Max 100 document operations per workspace per hour.
  - **Token Quotas**: Max 5 sign link access attempts per token per 15 minutes.
- **Cloudflare Queue Circuit Breaker**: Cloudflare Queues enforce max 3 retries per message and route failed messages to a Dead-Letter Queue (DLQ). Max request body size is capped at 25MB for uploads and 100KB for JSON APIs.

### 8.7 Comprehensive Endpoint Authorization Policy Matrix

Every backend API endpoint requires explicit server-side authorization enforcement:

| API Route Category | Endpoint Path | Authentication Required | Authorization Policy Check |
|---|---|---|---|
| **Document Management** | `/api/documents/*` | Clerk Bearer Token | `workspace_members` membership + RBAC check (`Owner`, `Admin`, `Member`) |
| **File Uploads** | `/api/uploads/*` | Clerk Bearer Token | `workspace_members` write access check |
| **Signed URLs** | `/api/signed-urls/*` | Clerk JWT / Signer Cookie | Scoped document ownership or verified `__Host-signer-session` cookie |
| **Templates** | `/api/templates/*` | Clerk Bearer Token | `workspace_members` workspace ID matching |
| **Team Invitations** | `/api/invites/*` | Clerk Bearer Token | `workspace_members` role check (`Owner` or `Admin` only) |
| **Billing & Payments** | `/api/billing/*`, `/api/payments/*` | Clerk Bearer Token | `workspace_members` role check (`Owner` only) |
| **Member Management** | `/api/team/*` | Clerk Bearer Token | `workspace_members` role check (`Owner` or `Admin` only) |
| **Admin Operations** | `/api/admin/*` | Clerk Bearer Token | `system_admins` collection validation |

### 8.8 Streamed PDF Proxy Option for High-Confidentiality Agreements
- For sensitive contracts, workspace owners can enable **Streamed Proxy Mode**.
- Instead of issuing short-lived Google Cloud Storage URLs, the Cloudflare Worker streams PDF chunks directly through the worker using `__Host-signer-session` authentication, ensuring raw storage URLs are never exposed.

### 8.9 Server-Side Payload Schema Validation (Zod Schemas)
- Every API endpoint validates incoming JSON payloads using strict Zod schemas:
  - **Tag Coordinates**: $x, y \in [0, 1000]$, $w, h \in [1, 1000]$.
  - **Page Numbers**: Integer $\ge 1$.
  - **Email Addresses**: Validated RFC 5322 email regex.
  - **String Input**: Stripped of control characters, max length 500 chars (titles) / 5000 chars (responses).

### 8.10 Account-Takeover & Admin Defenses
- **MFA Enforcement**: Workspace Owners and Admins are required to enable MFA via Clerk.
- **Breached-Password Protection**: Clerk checks passwords against HaveIBeenPwned database on user registration and password reset.
- **Bot Protection**: Cloudflare Turnstile bot defense enforced on public contact, sign-in, and signer link endpoints.
- **Security Alerts**: Email alerts dispatched automatically on sensitive events (workspace ownership transfer, payment method changes, member deletion).

### 8.11 Explicit Nonced Content-Security-Policy (CSP) & Security Headers
- Server responses emit nonced Content-Security-Policy headers:
  ```http
  Content-Security-Policy: default-src 'none'; script-src 'self' 'nonce-RANDOM_NONCE' https://clerk.portaleap.pages.dev; connect-src 'self' https://clerk.portaleap.pages.dev; img-src 'self' data: blob: https:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; frame-ancestors 'none'; form-action 'self'; base-uri 'none'; object-src 'none';
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  Referrer-Policy: no-referrer
  ```

### 8.12 Data Privacy, Retention, Encrypted Backups & Incident SLA
- **Data Retention**: Audit logs retained for 7 years to meet compliance guidelines. User workspace data deleted within 30 days upon workspace termination (GDPR right to erasure).
- **Encrypted Backups**: Automated GCP Firestore Point-in-Time Recovery (PITR) backups enabled with Customer-Managed Encryption Keys (CMEK).
- **Breach Notification SLA**: In the event of a verified security incident, affected customers are notified within 72 hours in compliance with GDPR/CCPA standards.

---

## 9. Advanced Audit Solutions & Refinements (Addressing Follow-up Audit 2 Review)

> [!IMPORTANT]
> **Bank-Grade Architecture Solutions (v8.0.0)**: The following 11 advanced controls address the specific technical refinements and wording corrections from the auditor's follow-up review.

### 9.1 Firestore IAM & Tenant Isolation Scope Clarification
- **Project-Level IAM Boundary**: GCP IAM roles (`roles/datastore.user`) operate at the Google Cloud Project level, not per workspace folder. 
- **Enforced Worker Tenant Isolation**: Tenant isolation (preventing User A from reading User B's documents) is enforced **100% inside Cloudflare Worker authorization middleware** (`verifyTenantAccess`). Worker credentials use a custom GCP IAM role restricted strictly to entity CRUD operations without project administrative rights.

### 9.2 WORM Storage & Dedicated Audit Logger Pipeline
- **Audit Storage Separation**: Audit log events are written to an isolated Google Cloud Storage bucket configured with **Bucket Lock (WORM - Write Once Read Many)** in Compliance Mode (7-year retention).
- **Restricted Creator Identity**: The Cloudflare Worker identity is granted `roles/storage.objectCreator` ONLY (can append new audit logs, but is strictly blocked from modifying, overwriting, or deleting existing objects).

### 9.3 Linear Cryptographic Hash Chain & RFC 3161 TSA Timestamp Tokens
- **Linear Hash Chain Specification**: Audit records form an append-only linear hash chain:
  $$H_n = \text{SHA256}(H_{n-1} \parallel \text{Event}_n \parallel \text{Timestamp}_n)$$
- **Trusted Time Stamping Authority (TSA)**: For final e-signature certification, the Cloudflare Worker requests an independently signed timestamp token (`.tsr`) from an external RFC 3161 Time Stamping Authority (DigiCert TSA / Entrust TSA) and embeds the signed TSA token into the audit record.

### 9.4 Cookie Session Hardening & CSRF Double-Submit Validation
- **Cookie Attributes**: Signer cookies strictly set `Set-Cookie: __Host-signer-session=<session_id>; Path=/; Secure; HttpOnly; SameSite=Strict`.
- **Session Lookup**: The `session_id` maps to a server-side session in Firestore `signer_sessions` bound to `(recipient_id, document_id, document_version, ip, user_agent, expires_at)`.
- **CSRF & Origin Enforcement**: All state-changing endpoints (`POST`, `PUT`, `DELETE`) authenticated by signer cookies validate `Origin: https://portaleap.pages.dev` and verify a per-session double-submit CSRF token.

### 9.5 Server-Side PDF CDR Pipeline & Rendering Subdomain Isolation
- **Server CDR Pipeline**: PDF uploads undergo server-side Content Disarm & Reconstruction:
  1. Malware scanning via ClamAV / GCP Virus Scanning.
  2. Disarming `/OpenAction`, `/Launch`, `/JS`, `/JavaScript`, `/EmbeddedFiles`, `/SubmitForm`, and XFA form streams via server `qpdf` / `pdf-lib`.
  3. Enforcing max 50MB uncompressed stream ratio limit, max 100 pages, max 5,000 PDF objects, and max 30s rendering timeout.
- **Isolated Viewer Subdomain**: PDF page previews are rendered into static PNG/WebP images served from an isolated subdomain origin (`https://viewer.portaleap.pages.dev`).

### 9.6 Clean Content-Security-Policy (`connect-src`)
- `https://*.firebase.io` is removed from `connect-src` because the browser NEVER connects directly to Firebase.
- `connect-src` is restricted strictly to `'self'` and `https://clerk.portaleap.pages.dev`. Includes `base-uri 'none'` and `form-action 'self'`.

### 9.7 Default PDF Proxy Streaming for Sensitive Agreements
- For high-confidentiality contracts, **Streamed Proxy Mode** is the default routing path.
- The Cloudflare Worker streams binary PDF file bytes directly from Firebase Storage server-to-server to the authenticated browser session (`__Host-signer-session`), ensuring raw storage signed URLs are never exposed.

### 9.8 Queue Consumer Re-Authorization & Idempotency
- Cloudflare Queue consumers reload current authorization and document status from Firestore upon receiving a message:
  1. Verify message `idempotency_key` against `webhook_events` / `queue_idempotency`.
  2. Re-verify user workspace membership in `workspace_members` and document status. If user access was revoked while the message was queued, abort execution and log a security audit event.
  3. Execute queue operation in an atomic Firestore transaction.

### 9.9 Complete Route Authorization Policy Matrix
Every backend endpoint enforces explicit server-side authorization:
- `POST /api/documents` ➔ Workspace write role (`Owner`, `Admin`, `Member`).
- `GET /api/documents/:id` ➔ Tenant membership match.
- `POST /api/documents/:id/sign` ➔ Verified `__Host-signer-session` cookie matching recipient ID.
- `GET /api/documents/:id/audit/export` ➔ Document Owner or verified signer session.
- `POST /api/uploads` ➔ Workspace write access + PDF CDR validation.
- `POST /api/webhooks/razorpay` ➔ Raw payload HMAC signature check + idempotency deduplication.
- `DELETE /api/documents/:id` ➔ Workspace `Owner` or `Admin` role check.

### 9.10 Zod Payload Validation & Account Takeover (ATO) Controls
- Server enforces Zod schemas for all payload fields ($x,y \in [0, 1000]$, $w,h \in [1, 1000]$, page $\ge 1$, valid RFC 5322 emails, string length bounds).
- Account Takeover Defenses: Mandatory Clerk MFA for Owners/Admins, HaveIBeenPwned password checks, Cloudflare Turnstile bot defense on public endpoints, session revocation API (`/api/auth/revoke-all`), and instant email security alerts when sensitive workspace settings change.

### 9.11 Legal Compliance, Retention & GDPR Incident SLA
- Audit logs retained for 7 years to meet ESIGN/eIDAS compliance. Account deletion under GDPR anonymizes/deletes data except where an active **Legal Hold** or compliance retention exception applies.
- Security incidents are reported to competent Supervisory Authorities within **72 hours** under GDPR Article 33. Affected customers are notified without undue delay under GDPR Article 34.

---

## 10. Comprehensive Security Checklist

- [x] Clerk JWT Token verification enforcing issuer (`clerk.portaleap.pages.dev`) and azp (`https://portaleap.pages.dev`).
- [x] Signer token-to-cookie exchange issuing `__Host-signer-session` HttpOnly cookie & `history.replaceState` URL redaction.
- [x] Linear cryptographic hash-chained audit trails ($H_n = \text{SHA256}(H_{n-1} \parallel \text{Event}_n \parallel \text{Timestamp}_n)$) with RFC 3161 TSA tokens.
- [x] WORM storage audit logging (`roles/storage.objectCreator` only).
- [x] Complete server-side authorization policy matrix across all resource routes.
- [x] Queue consumer re-authorization & idempotency checks.
- [x] Atomic Firestore transactions for signature submissions and state transitions.
- [x] Server-side PDF CDR pipeline (magic bytes `%PDF-`, ClamAV scan, stripping `/JS`, `/OpenAction`, `/Launch`, uncompressed stream caps).
- [x] Isolated preview subdomain (`https://viewer.portaleap.pages.dev`).
- [x] Default streamed PDF proxy mode for confidential contracts.
- [x] Public Firebase configuration clarity & fail-closed Firestore rules.
- [x] Multi-tier rate limiting (per-IP, per-user, per-workspace, per-token) & Cloudflare Queue DLQ.
- [x] Webhook raw payload HMAC validation & event deduplication (`webhook_events`).
- [x] Transactional email host pinning (`https://portaleap.pages.dev`).
- [x] RBAC hierarchy safeguards (owner protection & self-promotion blocks).
- [x] Server-side Zod payload schema validation.
- [x] MFA enforcement & Turnstile bot defense.
- [x] Explicit nonced CSP headers (`connect-src 'self' https://clerk.portaleap.pages.dev; base-uri 'none'; form-action 'self'`).
- [x] Privacy retention policy, legal hold exceptions, PITR backups, and 72-hour breach SLA.
- [x] Zero hardcoded secrets in frontend build assets.
