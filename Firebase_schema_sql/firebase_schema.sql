-- =========================================================================
-- COMPLETE PRODUCTION DATABASE SCHEMA SCRIPT
-- Omniflow / Portaleap Enterprise SQL Schema
-- =========================================================================
-- This script contains all core database tables, foreign key constraints,
-- performance B-Tree indexes, security definer functions, RLS policies,
-- e-signature RPC functions, storage security rules, and seed data.
-- =========================================================================

-- =========================================================================
-- 1. Table Definitions (Ordered by foreign key dependencies)
-- =========================================================================

-- System Admins Table (Stores system owners dynamically)
CREATE TABLE IF NOT EXISTS system_admins (
  email TEXT PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Banned Users Table
CREATE TABLE IF NOT EXISTS banned_users (
  email TEXT PRIMARY KEY,
  banned_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- User Profiles Table (Unified identity profile cache for Clerk & auth users)
CREATE TABLE IF NOT EXISTS user_profiles (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  clerk_id TEXT UNIQUE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Workspaces Table
CREATE TABLE IF NOT EXISTS workspaces (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  owner_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Workspace Members Table (Role-Based Access Control)
CREATE TABLE IF NOT EXISTS workspace_members (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'Member', -- 'Owner', 'Admin', 'Member', 'Viewer'
  status TEXT NOT NULL DEFAULT 'Pending', -- 'Active', 'Pending'
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(workspace_id, email)
);

-- Subscriptions Table (Active plan tier cache)
CREATE TABLE IF NOT EXISTS workspace_subscriptions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE UNIQUE NOT NULL,
  plan TEXT NOT NULL DEFAULT 'Free', -- 'Free', 'Starter', 'Agency'
  status TEXT NOT NULL DEFAULT 'Active', -- 'Active', 'Past Due', 'Canceled'
  expires_at TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Subscription Requests Table (For Manual UPI status processing & admin workflow)
CREATE TABLE IF NOT EXISTS subscription_requests (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  user_email TEXT,
  payer_name TEXT,
  plan TEXT NOT NULL, -- 'Starter', 'Agency'
  billing_cycle TEXT, -- 'Monthly', 'Yearly'
  payment_method TEXT NOT NULL, -- 'UPI'
  transaction_id TEXT NOT NULL UNIQUE, -- UTR transaction ID
  status TEXT NOT NULL DEFAULT 'Pending', -- 'Pending', 'Approved', 'Rejected'
  rejection_reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Documents Table
CREATE TABLE IF NOT EXISTS documents (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id UUID REFERENCES auth.users(id) NOT NULL,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Draft', -- 'Draft', 'Sent', 'Signed'
  file_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Tags Table (Interactive PDF E-Sign Fields)
CREATE TABLE IF NOT EXISTS tags (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  document_id UUID REFERENCES documents(id) ON DELETE CASCADE NOT NULL,
  type TEXT NOT NULL, -- 'signature', 'date', 'text', 'checkbox', 'whiteout', 'logo'
  x NUMERIC NOT NULL,
  y NUMERIC NOT NULL,
  width NUMERIC NOT NULL,
  height NUMERIC NOT NULL,
  page INTEGER NOT NULL DEFAULT 1,
  group_id TEXT
);

-- Recipients Table (Signing party invitations)
CREATE TABLE IF NOT EXISTS recipients (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  document_id UUID REFERENCES documents(id) ON DELETE CASCADE NOT NULL,
  email TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE DEFAULT gen_random_uuid()::text,
  group_id TEXT
);

-- Responses Table (Completed e-signature values)
CREATE TABLE IF NOT EXISTS responses (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  tag_id UUID REFERENCES tags(id) ON DELETE CASCADE NOT NULL,
  value TEXT NOT NULL
);

-- Templates Table
CREATE TABLE IF NOT EXISTS templates (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Activity Logs Table
CREATE TABLE IF NOT EXISTS activity_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE NOT NULL,
  event TEXT NOT NULL,
  type TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Document Audit Trails Table (Legal e-signature compliance ESIGN / eIDAS audit log)
CREATE TABLE IF NOT EXISTS document_audit_trails (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  document_id UUID REFERENCES documents(id) ON DELETE CASCADE NOT NULL,
  action TEXT NOT NULL, -- 'created', 'sent', 'viewed', 'signed', 'downloaded'
  actor_email TEXT NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  document_hash TEXT, -- SHA-256 integrity hash
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Webhook Events Table (Idempotency and event log for Razorpay & Clerk webhooks)
CREATE TABLE IF NOT EXISTS webhook_events (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  provider TEXT NOT NULL, -- 'razorpay', 'clerk', 'resend'
  event_type TEXT NOT NULL,
  event_id TEXT UNIQUE,
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'Processed',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);


-- =========================================================================
-- 2. Performance B-Tree Indexes
-- =========================================================================

CREATE INDEX IF NOT EXISTS idx_documents_workspace_status ON documents(workspace_id, status);
CREATE INDEX IF NOT EXISTS idx_documents_owner ON documents(owner_id);
CREATE INDEX IF NOT EXISTS idx_tags_document_page ON tags(document_id, page);
CREATE INDEX IF NOT EXISTS idx_recipients_token ON recipients(token);
CREATE INDEX IF NOT EXISTS idx_recipients_doc_email ON recipients(document_id, email);
CREATE INDEX IF NOT EXISTS idx_workspace_members_ws_email ON workspace_members(workspace_id, email);
CREATE INDEX IF NOT EXISTS idx_activity_logs_ws_date ON activity_logs(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_trails_doc_date ON document_audit_trails(document_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_webhook_events_id ON webhook_events(event_id);


-- =========================================================================
-- 3. Security Definer Helper Functions (Bypasses RLS recursion loops)
-- =========================================================================

CREATE OR REPLACE FUNCTION public.check_workspace_membership(p_workspace_id uuid, p_email text)
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_id = p_workspace_id
    AND email = p_email
    AND status = 'Active'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.check_workspace_ownership(p_workspace_id uuid, p_user_id uuid)
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.workspaces
    WHERE id = p_workspace_id
    AND owner_id = p_user_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.check_workspace_write_permission(p_workspace_id uuid, p_email text)
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_id = p_workspace_id
    AND email = p_email
    AND status = 'Active'
    AND role IN ('Owner', 'Admin', 'Member')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.check_has_recipients(p_document_id uuid)
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.recipients
    WHERE document_id = p_document_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.check_can_view_document(p_document_id uuid, p_user_id uuid, p_email text)
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.documents
    WHERE id = p_document_id
    AND (
      owner_id = p_user_id OR
      check_workspace_write_permission(workspace_id, p_email)
    )
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- =========================================================================
-- 4. Row Level Security (RLS) Enablement & Policies
-- =========================================================================

ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE banned_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_audit_trails ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_events ENABLE ROW LEVEL SECURITY;

-- Workspaces Policies
CREATE POLICY "Members can view workspaces" ON workspaces
  FOR SELECT TO authenticated USING (
    owner_id = auth.uid() OR
    check_workspace_membership(id, auth.jwt() ->> 'email')
  );

CREATE POLICY "Owners can manage workspaces" ON workspaces
  FOR ALL USING (auth.uid() = owner_id);

-- Workspace Members Policies
CREATE POLICY "Workspace members can view members list" ON workspace_members
  FOR SELECT TO authenticated USING (
    email = auth.jwt() ->> 'email' OR
    check_workspace_membership(workspace_id, auth.jwt() ->> 'email')
  );

CREATE POLICY "Workspace Admins/Owners can insert members" ON workspace_members
  FOR INSERT TO authenticated WITH CHECK (
    check_workspace_ownership(workspace_id, auth.uid())
  );

CREATE POLICY "Workspace Admins/Owners can update members" ON workspace_members
  FOR UPDATE TO authenticated USING (
    check_workspace_ownership(workspace_id, auth.uid())
  );

CREATE POLICY "Workspace Admins/Owners can delete members" ON workspace_members
  FOR DELETE TO authenticated USING (
    check_workspace_ownership(workspace_id, auth.uid())
  );

-- Workspace Subscriptions Policies
CREATE POLICY "Workspace members can view subscriptions" ON workspace_subscriptions
  FOR SELECT TO authenticated USING (
    check_workspace_ownership(workspace_id, auth.uid()) OR
    check_workspace_membership(workspace_id, auth.jwt() ->> 'email')
  );

CREATE POLICY "System admins can manage workspace subscriptions" ON workspace_subscriptions
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM system_admins
      WHERE system_admins.email = auth.jwt() ->> 'email'
    )
  );

-- User Profiles Policies
CREATE POLICY "Users can view user profiles" ON user_profiles
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Users can update own profile" ON user_profiles
  FOR UPDATE TO authenticated USING (email = auth.jwt() ->> 'email');

-- Documents Policies
CREATE POLICY "Workspace members can manage documents" ON documents
  FOR ALL USING (
    owner_id = auth.uid() OR
    check_workspace_ownership(workspace_id, auth.uid()) OR
    check_workspace_write_permission(workspace_id, auth.jwt() ->> 'email')
  );

CREATE POLICY "Recipients can view assigned Sent documents" ON documents 
  FOR SELECT 
  USING (
    status != 'Draft' AND
    check_has_recipients(id)
  );

-- Tags Policies
CREATE POLICY "Users can manage own tags" ON tags
  FOR ALL USING (
    check_can_view_document(document_id, auth.uid(), auth.jwt() ->> 'email')
  );

CREATE POLICY "Recipients can view tags of assigned Sent documents" ON tags 
  FOR SELECT 
  USING (
    check_has_recipients(document_id)
  );

-- Recipients Policies
CREATE POLICY "Workspace members can view recipients" ON recipients
  FOR SELECT USING (
    check_can_view_document(document_id, auth.uid(), auth.jwt() ->> 'email')
  );

CREATE POLICY "Workspace members can manage recipients" ON recipients
  FOR ALL USING (
    check_can_view_document(document_id, auth.uid(), auth.jwt() ->> 'email')
  );

-- Responses Policies
CREATE POLICY "Workspace members can view responses" ON responses
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM tags 
      JOIN documents ON documents.id = tags.document_id 
      WHERE tags.id = responses.tag_id 
      AND (
        documents.owner_id = auth.uid() OR 
        check_workspace_write_permission(documents.workspace_id, auth.jwt() ->> 'email')
      )
    )
  );

CREATE POLICY "Workspace members can manage responses" ON responses
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM tags 
      JOIN documents ON documents.id = tags.document_id 
      WHERE tags.id = responses.tag_id 
      AND (
        documents.owner_id = auth.uid() OR 
        check_workspace_write_permission(documents.workspace_id, auth.jwt() ->> 'email')
      )
    )
  );

-- Templates Policies
CREATE POLICY "Workspace members can manage templates" ON templates
  FOR ALL TO authenticated
  USING (
    check_workspace_ownership(workspace_id, auth.uid()) OR
    check_workspace_write_permission(workspace_id, auth.jwt() ->> 'email')
  );

CREATE POLICY "Public read default global templates" ON templates 
  FOR SELECT USING (workspace_id IS NULL);

-- Activity Logs Policies
CREATE POLICY "Workspace members can view activity logs" ON activity_logs
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM workspaces 
      WHERE workspaces.id = activity_logs.workspace_id 
      AND (
        workspaces.owner_id = auth.uid() OR 
        check_workspace_membership(workspaces.id, auth.jwt() ->> 'email')
      )
    )
  );

CREATE POLICY "Workspace members can insert activity logs" ON activity_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM workspaces 
      WHERE workspaces.id = activity_logs.workspace_id 
      AND (
        workspaces.owner_id = auth.uid() OR 
        check_workspace_membership(workspaces.id, auth.jwt() ->> 'email')
      )
    )
  );

-- Document Audit Trails Policies
CREATE POLICY "Workspace members can view document audit trails" ON document_audit_trails
  FOR SELECT TO authenticated
  USING (check_can_view_document(document_id, auth.uid(), auth.jwt() ->> 'email'));

-- =========================================================================
-- 5. RPC Functions & Custom Triggers
-- =========================================================================

-- submit_signing_secure: atomically updates document responses, checks completeness, and updates status
CREATE OR REPLACE FUNCTION submit_signing_secure(token_val text, doc_id uuid, responses_input jsonb)
RETURNS void AS $$
DECLARE
  v_workspace_id uuid;
  v_title text;
  v_status text;
  v_all_filled boolean;
BEGIN
  -- 1. Verify token matches recipient for this document and check status
  SELECT workspace_id, title, status INTO v_workspace_id, v_title, v_status FROM documents 
  WHERE id = doc_id AND EXISTS (
    SELECT 1 FROM recipients WHERE token = token_val AND document_id = doc_id
  );
  
  IF v_workspace_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: Invalid recipient token for this document';
  END IF;

  IF v_status = 'Signed' THEN
    RAISE EXCEPTION 'Document has already been finalized and signed.';
  END IF;

  -- 2. Clear previous responses for the submitted tags on this document to prevent duplicates
  DELETE FROM responses 
  WHERE tag_id IN (
    SELECT (elem->>'tag_id')::uuid 
    FROM jsonb_array_elements(responses_input) AS elem
  ) 
  AND EXISTS (
    SELECT 1 FROM tags 
    WHERE tags.id = responses.tag_id 
    AND tags.document_id = doc_id
  );

  -- 3. Insert fresh responses safely
  INSERT INTO responses (tag_id, value)
  SELECT (elem->>'tag_id')::uuid, elem->>'value'
  FROM jsonb_array_elements(responses_input) AS elem
  WHERE EXISTS (
    SELECT 1 FROM tags 
    WHERE tags.id = (elem->>'tag_id')::uuid 
    AND tags.document_id = doc_id
  );

  -- 4. Check if all required tags on this document have responses
  SELECT NOT EXISTS (
    SELECT 1 FROM tags t
    WHERE t.document_id = doc_id
    AND t.type NOT LIKE 'whiteout'
    AND t.type NOT LIKE 'text_overlay%'
    AND t.type NOT LIKE 'logo%'
    AND NOT EXISTS (
      SELECT 1 FROM responses r WHERE r.tag_id = t.id
    )
  ) INTO v_all_filled;

  -- 5. Update status and log accordingly
  IF v_all_filled THEN
    UPDATE documents SET status = 'Signed' WHERE id = doc_id AND status = 'Sent';
    
    INSERT INTO activity_logs (workspace_id, event, type)
    VALUES (v_workspace_id, 'Document "' || v_title || '" was completely signed by all parties', 'signing');
  ELSE
    INSERT INTO activity_logs (workspace_id, event, type)
    VALUES (v_workspace_id, 'A signer completed their portion of "' || v_title || '"', 'signing');
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- get_recipient_by_token: resolves recipients securely with 0 RLS table-scan exposure
CREATE OR REPLACE FUNCTION get_recipient_by_token(token_val text)
RETURNS SETOF recipients AS $$
BEGIN
  RETURN QUERY SELECT * FROM recipients WHERE token = token_val;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- handle_new_workspace: helper trigger function to sync owner membership and default subscription
CREATE OR REPLACE FUNCTION public.handle_new_workspace()
RETURNS TRIGGER AS $$
BEGIN
  -- Insert owner as member
  INSERT INTO public.workspace_members (workspace_id, user_id, email, role, status)
  VALUES (
    NEW.id, 
    NEW.owner_id, 
    (SELECT email FROM auth.users WHERE id = NEW.owner_id),
    'Owner',
    'Active'
  );

  -- Create free subscription default
  INSERT INTO public.workspace_subscriptions (workspace_id, plan, status)
  VALUES (NEW.id, 'Free', 'Active');
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger definition for workspaces
DROP TRIGGER IF EXISTS on_workspace_created ON public.workspaces;
CREATE TRIGGER on_workspace_created
  After INSERT ON public.workspaces
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_workspace();


-- =========================================================================
-- 6. Storage Bucket & Bucket Policies
-- =========================================================================

INSERT INTO storage.buckets (id, name, public) 
VALUES ('documents', 'documents', false) 
ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS "Public Access Blocked on Objects" ON storage.objects;
DROP POLICY IF EXISTS "Workspace Members Can Select Bucket Objects" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Users Can Upload Documents" ON storage.objects;
DROP POLICY IF EXISTS "Workspace Members Can Delete Bucket Objects" ON storage.objects;

CREATE POLICY "Public Access Blocked on Objects" ON storage.objects
  FOR SELECT TO public USING (false);

CREATE POLICY "Workspace Members Can Select Bucket Objects" ON storage.objects
  FOR SELECT TO authenticated 
  USING (
    bucket_id = 'documents' 
    AND (
      (storage.foldername(name))[1] = auth.uid()::text 
      OR EXISTS (
        SELECT 1 FROM workspace_members 
        WHERE workspace_members.email = (auth.jwt() ->> 'email')
        AND workspace_members.status = 'Active'
      )
    )
  );

CREATE POLICY "Authenticated Users Can Upload Documents" ON storage.objects 
  FOR INSERT TO authenticated 
  WITH CHECK (
    bucket_id = 'documents' 
    AND (metadata->>'size')::int <= 52428800
    AND (metadata->>'mimetype') = 'application/pdf'
  );

CREATE POLICY "Workspace Members Can Delete Bucket Objects" ON storage.objects 
  FOR DELETE TO authenticated 
  USING (
    bucket_id = 'documents' 
    AND (
      (storage.foldername(name))[1] = auth.uid()::text 
      OR EXISTS (
        SELECT 1 FROM workspace_members 
        WHERE workspace_members.email = (auth.jwt() ->> 'email')
        AND workspace_members.role = 'Owner'
        AND workspace_members.status = 'Active'
      )
    )
  );


-- =========================================================================
-- 7. Seed Default Data
-- =========================================================================

INSERT INTO templates (name, description, category) VALUES
  ('Mutual NDA', 'Standard legal document ensuring both parties protect confidential details disclosed during contract deliberations.', 'Contracts'),
  ('Client Service Agreement', 'Standard retainer and master service agreement for detailing project scopes, payment expectations, and active deliverables.', 'Onboarding'),
  ('Influencer Partnership Contract', 'Social media agreement outlining deliverable schedules, content guidelines, usage licenses, and performance metrics.', 'Marketing'),
  ('Strategic Consulting Retainer', 'Specialized document covering executive advice terms, scheduling policies, intellectual properties, and advisory fees.', 'Advisory')
ON CONFLICT DO NOTHING;
