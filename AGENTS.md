# Security Rules and Build Commands for AI Assistants

This file outlines the core build, test, and security rules for this repository. Every interaction must comply with the guidelines listed below.

---

## 🏗️ Build and Check Commands

* **TypeCheck/Compile Check**: `npx tsc -b`
* **Development Server**: `npm run dev`
* **Production Build**: `npm run build`

---

## 🔒 Security Rules for Code Generation

Always adhere to these security rules when modifying or generating code:

### 1. Secrets and Environment Variables
* Never hardcode API keys, credentials, or private URLs.
* Store all secrets in `.env.local` or equivalent env configurations.
* Ensure frontend code has **no** access to private backend secrets. Prefix public-facing variables exactly (e.g. `VITE_` or `NEXT_PUBLIC_`).
* Keep `.env.example` updated with the placeholders of all required keys.

### 2. Rate Limiting
* Protect every public endpoint from brute-force, costs, or traffic spikes.
* Keep authentication attempts capped (5 per 15 mins per IP), general API calls capped (60 per min per IP), and AI operations capped (10 per min per user).
* Return standard `429 Too Many Requests` responses with `Retry-After` headers.

### 3. Input Validation & Sanitization
* Never trust client data. Always perform server-side validation using robust schemas (e.g. `Zod`, `Joi`, or `Pydantic`).
* Use strictly parameterized database queries or ORM helper parameters. Never interpolate user strings into raw queries.
* Validate uploaded file sizes, extensions, and MIME types on the server.

### 4. Authentication and Authorization
* Use established auth wrappers (e.g., Clerk, Supabase Auth, NextAuth.js) rather than writing custom systems.
* Securely hash passwords (e.g., `bcrypt` with cost >= 12, or `argon2`).
* Sign JWTs with high-entropy keys. Access token expiries must be short (15-60 mins). Keep refresh tokens in secure, `httpOnly` cookies.
* Verify authorization/ownership of the target resource on **every** request.

### 5. SQL & Database Security
* Use parameterized query builders or ORMs (e.g., Prisma, Drizzle, SQLAlchemy).
* Restrict db users to the absolute minimum necessary privileges.
* Do not return verbose SQL exception logs or structure layouts to the client.

### 6. CORS Configuration
* Never use wildcard `*` CORS settings in production. Use explicit allowed origin whitelists.

### 7. HTTP Security Headers
* Set key security headers (CSP, X-Frame-Options: DENY, X-Content-Type-Options: nosniff, HSTS) using `helmet` or framework middlewares.
* Remove `X-Powered-By` tags.

### 8. File Upload Security
* Validate, rename uploads to secure UUIDs immediately, and save them in dedicated, isolated folders or buckets (e.g. AWS S3). Never execute client-uploaded files.

### 9. Logging & Errors
* Provide generic error messages to client interfaces. Log comprehensive stack traces and context securely on the server (using platforms like Sentry).

### 10. Dependency Management
* Run package audits (`npm audit`) on package installations, pin production dependencies, and clean out abandoned libraries.

### 11. XSS Prevention
* Render no dynamic client input inside dangerously evaluated zones (e.g. `dangerouslySetInnerHTML` in React or `innerHTML`) unless completely sanitized using libraries like `DOMPurify`. Avoid inline script tags.

### 12. AI and LLM Specifics
* Sanitize all prompts to block injection vectors.
* Explicitly pass constraints like `max_tokens` to prevent runtime inflation or runaways.
* Perform all LLM calls on the server; keep keys away from the client browser.
* Budget tokens per session or per user to prevent high charges.
* Treat LLM-returned text as unsanitized client inputs (requires XSS filtering).

### 13. Anti-Infinite Loop & Infinite Server Request Protection
* **Rule**: NEVER write code that can trigger infinite loops, recursive trigger cascades, or infinite client-server polling loops.
* **Requirements**:
  * **Frontend Effect Loops**: All `useEffect` hooks, event listeners, and state updates must have explicit dependency arrays and termination conditions to prevent infinite client-server request loops.
  * **Database & RLS Recursion Safeguard**: Avoid recursive functions or policy triggers where a query on Collection/Table A triggers a lookup on Collection/Table A/B, causing infinite database recursion. Use non-recursive functions or atomic queries.
  * **Polling & Retry Backoff**: Never write unbounded `while(true)` loops, unthrottled `setInterval` polling, or recursive API retries without exponential backoff and a strict maximum retry limit (e.g. max 5 retries).
  * **Edge Rate Limiting Circuit Breaker**: Ensure the Cloudflare Edge Rate Limiter (`MY_RATE_LIMITER` - 60 req/min) acts as a hard circuit breaker to automatically drop runaway client loops with `429 Too Many Requests` before they reach the database or cause billing spikes.

