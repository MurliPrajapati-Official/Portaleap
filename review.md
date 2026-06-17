# Portaleap - Website Review & Feature Overview

## 🌟 Overview
**Portaleap** is a comprehensive, frictionless client onboarding and e-signature infrastructure platform designed specifically for modern digital agencies and freelancers. It offers a premium, white-labeled experience that simplifies sending contracts, collecting signatures, and managing client documents in one secure workspace.

---

## 🛠️ Tech Stack & Technologies
- **Frontend Framework**: React 18 with Vite, TypeScript.
- **Styling & UI**: Tailwind CSS for utility-first styling, Lucide React for iconography, Radix UI primitives, and Framer Motion for micro-animations.
- **Authentication & Database**: Supabase for secure user authentication (with mock fallbacks) and PostgreSQL database handling.
- **Payments & Billing**: PayPal integration (`@paypal/react-paypal-js`).
- **Document & PDF Processing**: `pdfjs-dist` for PDF rendering, `react-signature-canvas` for drawing signatures, `jspdf` and `html2canvas` for PDF generation.
- **Backend / Routing**: Express.js handling server-side API requirements, `nodemailer` for email communications, and `react-router-dom` for client-side routing.

---

## 📄 Pages and Core Functionality

### 1. Home (`/`)
- The primary landing page that showcases Portaleap's core value proposition.
- Contains marketing features, highlights, and the pricing section.
- Provides immediate access to sign-up and login modals.

### 2. Dashboard (`/dashboard`)
- **Access Control**: Protected route; requires authentication.
- **Functionality**: The central hub for agency owners. Users can manage their client documents, team rosters, custom branding, and track contract completion pipelines.

### 3. Contract Builder (`/builder`, `/builder/:id`)
- **Access Control**: Protected route.
- **Functionality**: A robust drag-and-drop interactive editor. Users can upload raw PDF contracts and visually place signature fields, date fields, and text inputs exactly where they need clients to interact.

### 4. Client Signing Portal (`/sign`)
- **Access Control**: Public-facing (usually accessed via a secure tokenized link).
- **Functionality**: The secure portal where end-clients review the prepared contract and legally e-sign it. Includes SSL encryption and compliance features. 

### 5. Document Viewer (`/view/:id`)
- **Access Control**: Public or restricted based on document sharing settings.
- **Functionality**: A read-only vault for completed documents. Users can inspect certified document records, view signature audits, and trace document activity histories.

### 6. Authentication & User Management
- **Modals & Pages**: Includes sign-up and sign-in modals triggered from the navigation bar. Includes a dedicated Reset Password page (`/reset-password`).
- **Team Invitations (`/join`)**: A specialized flow for team members to accept agency invitations and join an existing workspace.
- **Roles & Tiers**: Supports role-based access (e.g., an "Owner" badge) and tiered subscription plans (Free, Starter, Agency, etc.).

### 7. Informational Pages
- **About Us (`/about`)**: The story behind Portaleap, highlighting its origins by agency founders.
- **FAQ (`/faq`)**: Common questions and troubleshooting for users.
- **Contact (`/contact`)**: Support forms and contact details for the platform.

### 8. Legal & Compliance
- **Privacy Policy (`/privacy`)**: Details on document security, encryption, and data sovereignty.
- **Terms of Service (`/terms`)**: Subscription rules, usage limits, and legal terms.
- **Cookie Policy (`/cookies`)**: Information regarding web tracking and cookie usage.
- **Not Found (`/404`, `*`)**: Standard fallback for unrecognized routes.

---

## 🎨 UI/UX Features
- **Dynamic SEO Metadata**: Document titles and meta descriptions automatically adapt based on the active route to improve search engine visibility and link sharing context.
- **Responsive Navigation**: A clean top navigation bar that collapses into a highly accessible mobile drawer.
- **Mock Auth Fallback**: The platform is robust enough to provide a seamless "mock" authentication flow if Supabase backend credentials are missing or failing, allowing local testing without disruption.
- **Premium Aesthetics**: Utilizes dark modes, glassmorphism (`backdrop-filter: blur`), subtle borders, and smooth transitions to create an immersive, high-end feel.
