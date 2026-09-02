# 📚 Master Project Documentation Index

This directory (`Documentation_MD/`) consolidates all system architecture specifications, database guidelines, developer rules, and product features for **Portaleap / Omniflow**.

---

## 🗂️ Documentation File Directory

| File Name | Description | Key Focus |
|---|---|---|
| **[ARCHITECTURE_SPEC.md](file:///c:/Users/pc/Desktop/Saas/Documentation_MD/ARCHITECTURE_SPEC.md)** | **Master System Architecture & Security Spec (v7.0.0)** | Bank-grade security specification incorporating token-to-cookie session exchange, Merkle hash-chained audit logs, PDF Content Disarm & Reconstruction (CDR), streamed proxy options, Zod API validation, explicit nonced CSP, and complete endpoint authorization matrices. |
| **[DATABASE_ARCHITECTURE.md](file:///c:/Users/pc/Desktop/Saas/Documentation_MD/DATABASE_ARCHITECTURE.md)** | **Database Schema & Storage Layout Guide** | Document collection schemas (`Firebase Firestore & Storage`), relationship maps, Firestore composite indexes, and Security Rules. |
| **[AGENTS.md](file:///c:/Users/pc/Desktop/Saas/Documentation_MD/AGENTS.md)** | **AI Assistant Security Rules & Environment Standards** | Strict Clerk environment variable naming (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` & `CLERK_SECRET_KEY`), build commands, rate limits, anti-infinite loop rules, and XSS sanitization standards. |
| **[CLAUDE.md](file:///c:/Users/pc/Desktop/Saas/Documentation_MD/CLAUDE.md)** | **Development Guidelines & Compliance Rules** | Code generation rules, dependency audit guidelines, and HTTP security header standards. |
| **[review.md](file:///c:/Users/pc/Desktop/Saas/Documentation_MD/review.md)** | **Product Specification & Feature Review** | Functional overview of pages, protected routes, pricing tiers, payment gateways (Razorpay + UPI), and agreement builder tools. |
| **[security-audit2.md](file:///c:/Users/pc/Desktop/Saas/Documentation_MD/security-audit2.md)** | **Security Audit 2 Findings & Review** | External design audit report detailing 16 critical, high, and medium risk security pointers and mitigation steps. |

---

## 🚀 Quick Commands Reference

* **TypeCheck/Compile Check**: `npx tsc -b`
* **Backend Worker Compile Check**: `cd backend-worker && npx tsc --noEmit`
* **Development Server**: `npm run dev`
* **Production Build**: `npm run build`
