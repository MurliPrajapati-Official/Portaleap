# Portaleap - Product Specification & Feature Review
**Platform**: Portaleap / Omniflow Enterprise Client Onboarding & E-Signature Operating System  
**Version**: 4.0.0  
**Updated**: August 2026  

---

## 🌟 Overview

**Portaleap** is a frictionless, enterprise-grade client onboarding and e-signature infrastructure platform built for modern digital agencies, legal teams, and freelancers. It provides a premium, white-labeled experience for uploading contracts, placing drag-and-drop signature tags, sending sequential or simultaneous multi-recipient signing requests, and managing signed agreements in one secure workspace.

---

## 🛠️ Technology Stack & System Delegation

* **Frontend Engine**: React 18, Vite, TypeScript, Tailwind CSS, Lucide React, Framer Motion.
* **Authentication Provider**: **Clerk Auth** (`@clerk/clerk-react` & `@clerk/backend`).
* **Environment Variables**:
  - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (Public Frontend Publishable Key)
  - `CLERK_SECRET_KEY` (Private Server Secret Key)
* **Backend API Edge**: Cloudflare Worker Hono API (`backend-worker`).
* **Database Layer**: **Firebase Firestore** handling workspaces, workspace members, subscription plan caches, document tags, completed responses, activity logs, and legal audit trails.
* **Binary PDF Vault**: **Firebase Cloud Storage** (Private bucket `documents`, `public = false`, 15-minute temporary signed download URLs via Firebase Admin SDK).
* **Payment Gateways**: Razorpay Hosted Checkout (`@razorpay/checkout`) & manual UPI flow (`VITE_UPI_ID`).
* **Document Engine**: `pdfjs-dist` for PDF rendering, `react-signature-canvas` for drawing signatures, `jspdf` and `html2canvas` for client export.

---

## 📄 Pages and Core Functionality

### 1. Landing Page (`/`)
- Marketing platform overview, interactive feature showcases, trust center highlights, and live pricing calculator.
- Direct integration with Clerk sign-in and sign-up modals via `clerk.openSignIn()` and `clerk.openSignUp()`.

### 2. Dashboard (`/dashboard`)
- **Access Level**: Protected route (guarded by Clerk authentication).
- **Features**: Central command center for agency owners and admins.
  - Document status overview (`Draft`, `Sent`, `Signed`).
  - Active workspace selector & workspace creation.
  - Team member roster management (`Owner`, `Admin`, `Member`, `Viewer`).
  - Real-time activity logs and subscription plan status.

### 3. Agreement Builder (`/builder`, `/builder/:id`)
- **Access Level**: Protected route (requires Clerk auth + workspace write permissions).
- **Features**: Interactive PDF document builder.
  - Drag-and-drop tag placement: `signature`, `date`, `text`, `checkbox`, `whiteout`, `logo`.
  - Recipient management: Assign single or multi-recipient group signers.
  - Saving as Draft vs Publishing & sending via email.

### 4. Client Signing Portal (`/sign?token={token}`)
- **Access Level**: Public-facing (tokenized signer access flow).
- **Features**: Zero-login signing portal for end clients.
  - Cryptographic token resolution (`get_recipient_by_token`).
  - Clients can ONLY view and sign the specific assigned contract. Drafts and other workspace documents remain 100% protected.

### 5. Document Vault & Audit Viewer (`/view/:id`)
- **Access Level**: Tokenized / Workspace Member protected.
- **Features**: Certified document viewer featuring legal audit logs (IP address, browser User-Agent, SHA-256 document hash, completion timestamps).

### 6. Team Invitations (`/join`)
- Accepts invitation tokens to join existing agency workspaces cleanly.

---

## 🎨 Design & Security Standards
- **Standardized Environment Variables**: Enforces `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` without hardcoded fallbacks.
- **Edge Rate Limiting**: All API requests pass through Cloudflare Rate Limiter (`MY_RATE_LIMITER` - 60 req/min).
- **XSS & HTML Escaping**: Transactional emails sanitize all input variables (`escapeHtml`, `sanitizeUrl`).
- **Fail-Closed Security**: Firebase Firestore and Firebase Storage security rules deny access by default.
