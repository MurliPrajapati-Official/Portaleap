# Production Database Architecture & Schema (`Firebase_schema_sql`)

This folder contains the complete, audit-verified database schema for Portaleap / Omniflow.

## Folder Structure

* **`Firebase_schema_sql/firebase_schema.sql`**: Consolidated DDL script containing all table definitions, foreign key constraints, B-Tree performance indexes, Security Definer functions, non-recursive RLS policies, RPC functions, storage security rules, and seed data.

---

## Key Schema Improvements & Fixes

1. **Unused / Legacy Table Removed**:
   - `team_members`: Removed legacy roster table. Collaboration is managed by `workspace_members` with RBAC roles (`Owner`, `Admin`, `Member`, `Viewer`).

2. **Added Production Tables**:
   - `document_audit_trails`: Legal e-signature audit trail (ESIGN / eIDAS) tracking IP addresses, User-Agents, SHA-256 document hashes, and timestamps.
   - `webhook_events`: Idempotency log for Razorpay payment webhooks and Clerk user sync webhooks.
   - `user_profiles`: Central identity cache linking Clerk user IDs to user names and avatars.

3. **Performance B-Tree Indexing**:
   - Added indexes on `documents(workspace_id, status)`, `recipients(token)`, `tags(document_id, page)`, `workspace_members(workspace_id, email)`, and `activity_logs(workspace_id, created_at DESC)`.

4. **Zero RLS Infinite Recursion**:
   - Uses `check_has_recipients` and `check_can_view_document` `SECURITY DEFINER` helper functions to eliminate RLS recursion loops between `documents` and `recipients`.

---

## Table Map & Relationships

```
workspaces (1) ───< workspace_members (N)
workspaces (1) ───< workspace_subscriptions (1)
workspaces (1) ───< subscription_requests (N)
workspaces (1) ───< documents (N) ───< tags (N) ───< responses (1)
                              │  └───< recipients (N)
                              └───< document_audit_trails (N)
```

---

## How to Execute

Copy the contents of `firebase_schema.sql` and run it directly in your Database SQL Editor.
