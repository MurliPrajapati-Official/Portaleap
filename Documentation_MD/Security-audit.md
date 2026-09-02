# Security Audit Findings & Resolution Index

Severity: Critical
Location: backend-worker/wrangler.toml:6-11
Category: Secret Exposure
The Issue: A live Clerk secret key is committed in [vars]. Git history, clones, CI logs, and anyone with repository access can recover it. backend-worker/.dev.vars and .wrangler runtime state are also tracked, despite being local runtime artifacts.
The Solution: Revoke and rotate the exposed Clerk secret immediately. Remove it and its Git history, configure it only with wrangler secret put CLERK_SECRET_KEY, add .dev.vars and .wrangler/ to .gitignore, and untrack existing artifacts.

Severity: Critical
Location: backend-worker/src/modules/documents/routes.ts:105-215
Category: Broken Object Authorization
The Issue: /api/documents/signed-url explicitly sets isAuthorized = true when no matching document row is found. An unauthenticated caller can therefore request a signed URL for an arbitrary R2/Supabase object path. The path is neither canonicalized nor constrained to a tenant-owned document.
The Solution: Remove the “document not found means authorized” branch. Store a canonical storage key per document, require an exact equality match, verify owner/workspace membership or a valid recipient token for that exact document, and return 404/403 otherwise. Use short-lived URLs.

Severity: Critical
Location: Supabase_schema_sql/supabase_schema.sql:332-357,424-433
Category: Supabase RLS / Data Exposure
The Issue: Every non-draft document is publicly readable, as are its tags and all submitted responses. This exposes document metadata, field definitions, signature values, names, dates, and other signer-entered PII without requiring a signing token.
The Solution: Delete the public SELECT policies for documents, tags, and responses. Serve public signing data through a narrowly scoped RPC or Worker endpoint that validates a recipient token and returns only that recipient’s permitted fields.

Severity: Critical
Location: Supabase_schema_sql/supabase_schema.sql:590-606
Category: Supabase Storage RLS
The Issue: Any authenticated Supabase user can select and delete every object in the documents bucket. Uploads are also not scoped to a user, workspace, or document. Private bucket status does not prevent authenticated cross-tenant access under these policies.
The Solution: Namespace object keys by workspace/document, such as workspace_id/document_id/object_id, and enforce ownership or membership in every storage policy. Remove the global authenticated SELECT and DELETE policies. Prefer Worker-issued, short-lived signed URLs.

Severity: Critical
Location: src/main.tsx:10-18, src/App.tsx:55-57,191-207,477-488, src/lib/db.ts:127-149, backend-worker/src/middleware/auth.ts:14-52
Category: Authentication Architecture
The Issue: Clerk and Supabase Auth are both used as primary identity systems. Clerk users are not represented by Supabase UUID-backed foreign keys, client API calls only obtain Supabase tokens, and route protection only checks a Supabase session. A Clerk-only user can be signed in in the navbar but denied dashboard access; a missing Clerk key can also cause Clerk hooks to run outside a provider.
The Solution: Select one source of truth. Either use Supabase Auth exclusively, or configure Clerk-to-Supabase third-party JWT integration and a stable user mapping. Make protected routes and Worker authentication use the same identity and claims. Do not call Clerk hooks unless a provider is guaranteed.

Severity: Critical
Location: src/pages/Home.tsx:276-308
Category: Payment / PCI DSS
The Issue: The frontend collects raw card number, expiry, CVV, and cardholder name, then does not send them to Razorpay or any payment processor. It records a synthetic transaction ID and displays a successful authorization message. Collecting CVV directly creates major PCI DSS obligations and misrepresents payment completion.
The Solution: Remove all PAN/CVV fields immediately. Use Razorpay Checkout or hosted payment pages only, create orders server-side, and activate subscriptions solely from a verified provider webhook. Never store, process, log, or inspect CVV.

Severity: Critical
Location: backend-worker/src/modules/payments/routes.ts:72-162
Category: Payment Verification
The Issue: Payment verification is skipped when RAZORPAY_KEY_SECRET is absent, yet the endpoint still upgrades a workspace. The webhook likewise accepts any payload when its secret or signature is absent. Neither route verifies workspace ownership, payment amount, currency, captured status, or that the order notes match the requested plan.
The Solution: Fail closed when payment secrets are unavailable. Validate webhook signatures unconditionally, verify payment/order details against Razorpay server-side, persist idempotent payment records, and verify that the authenticated user owns the workspace before creating an order. Do not allow browser requests to upgrade plans directly.

Severity: Critical
Location: Supabase_schema_sql/supabase_schema.sql:489-546, src/pages/Signing.tsx:97-109,195-253
Category: E-Signature Integrity
The Issue: submit_signing_secure accepts any valid recipient token to submit responses for every tag in the document. It does not enforce signer groups, identity verification, one response per recipient/tag, expiry, revocation, immutable document versions, or status transitions. Repeated submissions create duplicate responses, and one signer can complete every group.
The Solution: Model recipients, signer groups, field assignments, signing sessions, and responses explicitly. Validate that a recipient may only write assigned tags; enforce unique recipient/tag responses; lock the document version once sent; issue expiring/revocable tokens; and maintain immutable, append-only audit records.

Severity: High
Location: Supabase_schema_sql/supabase_schema.sql:325-330, src/lib/db.ts:504-507,676-703
Category: Document State Authorization
The Issue: Workspace writers can directly update document status, title, file URL, tags, and recipients after a document has been sent or signed. There is no server-enforced state machine or immutable signed version, so completed agreements can be altered or reset.
The Solution: Move document mutation into server-side commands with explicit state transitions. Lock the signed document and its tags/responses; create a new version or amendment for changes; record actor, timestamp, prior hash, and new hash.

Severity: High
Location: backend-worker/src/modules/notifications/routes.ts:11-103, backend-worker/src/modules/notifications/emailTemplates.ts:13-79
Category: Email Relay / HTML Injection
The Issue: Any authenticated caller can use the application’s Resend or FormSubmit configuration to email an arbitrary address with an arbitrary subject, action URL, recipient name, and document title. Values are interpolated into HTML without escaping. This enables spam, phishing, and malformed email HTML.
The Solution: Derive recipient, subject, document title, and action URL from an authorized server-side document action. HTML-escape all text, parse and allowlist action URL origins, remove the FormSubmit fallback, require verified sender domains, and apply user- and workspace-based email limits.

Severity: High
Location: src/pages/Signing.tsx:247-254, src/lib/email.ts:17-55
Category: Email Workflow Failure
The Issue: Signing completion sends notification email to the global OWNER_EMAIL, not the document owner. The signer is unauthenticated, so the Worker email endpoint rejects its request; the call is not awaited, making the failure invisible. This can leak document titles and viewer links to the wrong person.
The Solution: Send completion notifications from the signing RPC/Worker after a successful server-side transition. Resolve the owner from the document record, enqueue the email reliably, and expose delivery failure to the owner without leaking content.

Severity: High
Location: src/lib/db.ts:1116-1135, backend-worker/src/modules/documents/routes.ts:32-41, src/pages/Home.tsx:240-258
Category: Entitlement Bypass
The Issue: Plan enforcement is client-controlled in several paths. getUserPlan returns Starter on any error, the upload Worker trusts x-user-plan when service credentials are unavailable, and the owner bypass is implemented in browser code and localStorage. A user can alter client state or request headers.
The Solution: Resolve plans only on the server from verified subscription records. Return Free or deny access on lookup failure. Remove x-user-plan, localStorage entitlement state, and browser-side owner bypasses from authorization decisions.

Severity: High
Location: src/pages/Home.tsx:240-250, src/lib/db.ts:417-473, Supabase_schema_sql/supabase_schema.sql:290-302
Category: Subscription Authorization
The Issue: Subscription requests accept arbitrary workspace IDs and unconstrained plan values. The client-side “owner” test is based on a public email value, while no migration seeds or bootstraps system_admins. Manual approval is therefore both fragile and vulnerable to data poisoning or broken authorization.
The Solution: Create subscription requests through a Worker endpoint that verifies workspace ownership, validates plan and billing values, and records a provider or bank-verification reference. Bootstrap administrative roles through controlled deployment tooling, never a frontend email comparison.

Severity: High
Location: src/pages/Join.tsx:9-12,118-126, src/lib/db.ts:1282-1315, Supabase_schema_sql/supabase_schema.sql:258-266
Category: Invitation Security / Broken Workflow
The Issue: Invitation links contain only editable query parameters and no signed, expiring invitation token. Worse, invited users do not satisfy the RLS policy required to update their pending membership, while acceptWorkspaceInvite swallows errors. The UI can report success even though membership was never activated.
The Solution: Store a hashed, one-time invitation token with expiry and intended email. Accept it through a server-side endpoint that verifies the authenticated email, atomically activates the correct membership, and returns errors to the UI.

Severity: High
Location: backend-worker/src/modules/documents/routes.ts:16-101, src/pages/Dashboard.tsx:720-764
Category: File Upload Security
The Issue: The Worker trusts client-provided file size and extension, does not inspect file bytes, does not enforce uploaded content length, does not enforce page limits, and does not scan files. A signed PUT URL can upload content that differs from the preflight declaration.
The Solution: Enforce object-size limits at the storage layer, upload to tenant-scoped quarantine storage, validate magic bytes/MIME after upload, scan files where appropriate, enforce page limits server-side, and promote only validated files to the final bucket.

Severity: High
Location: backend-worker/src/modules/documents/routes.ts:64-94,183-208, src/lib/db.ts:556-584
Category: Storage Backend Defect
The Issue: The R2 upload branch stores file_url as R2://<uuid>, but the download branch uses that entire string as the R2 object key. The uploaded key is only <uuid>, so downloads fail when R2 is configured. Supabase private-bucket objects are also represented with getPublicUrl, which is misleading.
The Solution: Persist a canonical storage key and storage provider separately, such as {provider: "r2", key: "<uuid>"}. Use that key consistently for signed reads and writes. Never use public URLs as private object identifiers.

Severity: High
Location: Supabase_schema_sql/supabase_schema.sql:436-440
Category: Supabase RLS
The Issue: Every authenticated user can create, update, and delete every template because the policy is USING (true) WITH CHECK (true). Public users can read all templates.
The Solution: Scope template read/write policies to global templates intentionally published by administrators or to a workspace where the caller is an authorized member. Add ownership metadata and server-side validation.

Severity: High
Location: backend-worker/src/middleware/rateLimit.ts:4-22, backend-worker/src/modules/payments/routes.ts:129-162, src/lib/db.ts:591-642
Category: Rate Limiting / DDoS
The Issue: Rate limiting is optional and fails open on binding errors. The payment webhook has no limiter, direct Supabase authentication/RPC/storage calls bypass Worker limits, and document listing is unpaginated. Several expensive operations can be repeatedly triggered by a user or recipient token.
The Solution: Make rate-limit bindings mandatory in production and fail closed for protected operations. Add separate limits for uploads, signing, email, payment, and authentication. Paginate all collections, cap RPC payloads, and add query indexes and bounded result sizes.

Severity: High
Location: package.json:26, package-lock.json
Category: Dependency Vulnerability
The Issue: npm audit --omit=dev reports a High-severity advisory for react-router-dom@7.18.2 / react-router (GHSA-qwww-vcr4-c8h2). The reported issue concerns an RSC-mode CSRF bypass; this SPA does not appear to use RSC actions, but the installed dependency is in the flagged range.
The Solution: Upgrade or pin to the vendor-fixed compatible release after reviewing the advisory and testing routing. Add CI dependency auditing and avoid relying on a vulnerable range.

Severity: Medium
Location: backend-worker/src/middleware/errorHandler.ts:7-14, backend-worker/src/modules/payments/routes.ts:65,122, backend-worker/src/modules/workspaces/routes.ts:61-63
Category: Error Disclosure
The Issue: Unhandled errors and external provider errors are returned to clients via err.message. This can expose database details, provider response bodies, configuration failures, and internal implementation information.
The Solution: Return generic error codes/messages to clients, log sanitized diagnostic context privately, and map known validation failures to safe 4xx responses.

Severity: Medium
Location: src/pages/Signing.tsx:70-138, src/pages/Home.tsx:174-187, src/pages/Dashboard.tsx:1058-1104, src/lib/db.ts:153-166
Category: API Robustness
The Issue: Multiple asynchronous paths have no rejection handler, including initial signing data loads, Home plan loads, and invitation writes. Fetch calls have no timeout, cancellation, retry policy, or idempotency key. Failures are often silently converted into fallback behavior or apparent success.
The Solution: Use awaited calls with explicit error states, AbortController timeouts, bounded retries for idempotent reads, idempotency keys for writes, and a consistent API error contract.

Severity: Medium
Location: src/pages/Dashboard.tsx:351-400, src/lib/db.ts:948-1050, src/lib/supabase.ts:8
Category: Client-Side Data Exposure
The Issue: Workspace document metadata, team email addresses, and activity logs are persisted in browser localStorage without user scoping or expiry. Supabase client sessions also use browser storage by default. This increases impact from XSS, shared browsers, and stale data after logout.
The Solution: Avoid caching sensitive tenant data in localStorage. Scope and expire any non-sensitive cache by user and workspace, clear it on logout/account deletion, and use an httpOnly-cookie/BFF session approach for high-value sessions.

Severity: Medium
Location: src/lib/db.ts:1054-1085
Category: Multi-Tenant Data Deletion
The Issue: clearActivityLogs attempts to delete every activity log using .neq('id', '00000000-0000-0000-0000-000000000000'). Current RLS may block it, but any policy regression or privileged client context could erase every tenant’s logs.
The Solution: Delete only by the verified active workspace on the server. Require authorization, verify affected-row counts, and never suppress database failures as successful UI actions.

Severity: Medium
Location: backend-worker/src/middleware/cors.ts:4-24, public/_redirects
Category: CORS / Security Headers
The Issue: Production CORS accepts any http://localhost:* origin and enables credentials unnecessarily. The Worker applies headers only to API responses; no static hosting header configuration establishes a frontend CSP, HSTS, or explicit frame policy.
The Solution: Permit localhost origins only in development, remove credential support unless needed, and configure security headers at the static host/CDN with a tested CSP, HSTS, frame-ancestors, nosniff, and referrer policy.

Severity: Medium
Location: src/lib/db.ts:762-778, backend-worker/src/app/router.ts:9-12
Category: Broken Internal Connection
The Issue: The frontend calls DELETE /api/documents/:id, but no such Worker route exists. The request always fails and falls back to direct browser-side Supabase deletion, defeating the intended centralized API path.
The Solution: Either implement an authorized server-side delete route with storage cleanup and audit logging, or remove the dead API call and make the supported path explicit.

Severity: Medium
Location: backend-worker/src/modules/payments/routes.ts:19-127, src/lib/db.ts:1318-1336, src/pages/Home.tsx:276-343
Category: Dead Payment Integration
The Issue: Secure Razorpay create-order and verify-payment methods exist but are not used by the checkout UI. The active UI instead uses manual requests, a direct generic payment link, and simulated card authorization.
The Solution: Delete the simulated payment implementation and wire the UI solely to the verified Worker order/payment flow. Add integration tests for successful, failed, replayed, and forged payments.

Severity: Medium
Location: backend-worker/wrangler.toml, .env.example, package.json:7-12, review.md
Category: Configuration and Documentation Drift
The Issue: Root scripts reference a nonexistent server.js; the Worker has no build/test script; .env.example omits Worker secrets such as Clerk, Razorpay, and R2 bindings; and review.md describes PayPal, Express, Nodemailer, and a reset-password route that do not match the codebase.
The Solution: Remove obsolete scripts and dependencies, document the actual Cloudflare Worker deployment, include redacted placeholders for every required binding, and maintain one authoritative architecture/runbook document.

Severity: Medium
Location: supabase_logs.json
Category: Production Reliability / Sensitive Artifacts
The Issue: A tracked Supabase log export contains 1,000 edge events, including 235 HTTP 500 responses: 159 subscription-request queries and 76 subscription queries. It also exposes project URLs, request paths, timestamps, UUIDs, and user-agent data.
The Solution: Remove operational logs from version control, retain them in controlled observability tooling, investigate the recurring 500s, and alert on error-rate thresholds.

Severity: High
Location: src/components/DocumentJourneyModal.tsx:17-71, src/pages/TrustCenter.tsx:108-112, src/pages/Features.tsx:39-48,210-215
Category: Compliance / Misleading Security Claims
The Issue: The “audit journey” fabricates event times from created_at; the code does not record signer IPs, identity verification, view events, cryptographic hashes, PDF certificates, or immutable audit records. Marketing claims ESIGN/eIDAS compliance and non-repudiation that the implementation cannot substantiate.
The Solution: Remove unsupported claims immediately. Obtain legal/compliance review and implement a real append-only audit model, signed document hashes, versioned PDFs, consent evidence, signer identity controls, and retention controls before making such claims.

Severity: Medium
Location: src/pages/Contact.tsx:11-21, src/pages/Dashboard.tsx:1082-1104,2286
Category: Misleading Workflow
The Issue: The contact form only waits 800 ms and reports success without submitting anything. Team invitations are described as sent, but only a browser-generated link is created; no email delivery occurs.
The Solution: Either label these features as demos or implement authenticated, rate-limited server-side delivery with durable success/failure status.

Severity: Low
Location: src/pages/ResetPassword.tsx, src/components/DefaultDocumentContent.tsx, src/lib/db.ts:355-378,737-739,920-930,1252-1280,1318-1336, test_json.js
Category: Dead Code
The Issue: The reset-password page is a removed placeholder and has no route. DefaultDocumentContent, several database methods, ban-user logic, unused Razorpay client methods, and test_json.js are unreferenced. Legacy team_members is only referenced for account deletion.
The Solution: Remove obsolete files and methods, or add tested routes and callers. Replace test_json.js with a real test suite and add a CI test command.
