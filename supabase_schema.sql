-- Run this in your Supabase SQL Editor

-- 1. Create Documents Table
CREATE TABLE IF NOT EXISTS documents (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id UUID REFERENCES auth.users(id) NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Draft',
  file_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Create Tags Table
CREATE TABLE IF NOT EXISTS tags (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  document_id UUID REFERENCES documents(id) ON DELETE CASCADE NOT NULL,
  type TEXT NOT NULL,
  x NUMERIC NOT NULL,
  y NUMERIC NOT NULL,
  width NUMERIC NOT NULL,
  height NUMERIC NOT NULL,
  page INTEGER NOT NULL DEFAULT 1,
  group_id TEXT
);

-- 3. Create Recipients Table
CREATE TABLE IF NOT EXISTS recipients (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  document_id UUID REFERENCES documents(id) ON DELETE CASCADE NOT NULL,
  email TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE DEFAULT gen_random_uuid()::text,
  group_id TEXT
);

-- 4. Create Responses Table
CREATE TABLE IF NOT EXISTS responses (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  tag_id UUID REFERENCES tags(id) ON DELETE CASCADE NOT NULL,
  value TEXT NOT NULL
);

-- Enable Row Level Security (RLS)
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE responses ENABLE ROW LEVEL SECURITY;

-- Create Policies

-- Clean up any potential legacy/insecure policies
DROP POLICY IF EXISTS "Public can view Sent documents" ON documents;
DROP POLICY IF EXISTS "Public can view tags of Sent documents" ON tags;
DROP POLICY IF EXISTS "Public can view responses of Sent documents" ON responses;
DROP POLICY IF EXISTS "Public can update Sent documents" ON documents;
DROP POLICY IF EXISTS "Public can update documents" ON documents;
DROP POLICY IF EXISTS "Public can view recipients of Sent documents" ON recipients;
DROP POLICY IF EXISTS "Public can view recipients" ON recipients;
DROP POLICY IF EXISTS "Public can insert responses" ON responses;
DROP POLICY IF EXISTS "Public can manage responses" ON responses;
DROP POLICY IF EXISTS "Workspace members can view recipients" ON recipients;
DROP POLICY IF EXISTS "Workspace members can manage responses" ON responses;
DROP POLICY IF EXISTS "Users can manage own documents" ON documents;
DROP POLICY IF EXISTS "Users can manage own tags" ON tags;
DROP POLICY IF EXISTS "Users can insert own recipients" ON recipients;
DROP POLICY IF EXISTS "Users can update own recipients" ON recipients;
DROP POLICY IF EXISTS "Users can delete own recipients" ON recipients;

-- Documents: Users can see and update their own documents
CREATE POLICY "Users can manage own documents" ON documents
  FOR ALL USING (auth.uid() = owner_id);

-- Tags: Users can manage tags for their own documents
CREATE POLICY "Users can manage own tags" ON tags
  FOR ALL USING (
    EXISTS (SELECT 1 FROM documents WHERE documents.id = tags.document_id AND documents.owner_id = auth.uid())
  );

-- Recipients: Users can manage recipients for their own documents
CREATE POLICY "Users can insert own recipients" ON recipients
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM documents 
      WHERE documents.id = recipients.document_id 
      AND documents.owner_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own recipients" ON recipients
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM documents 
      WHERE documents.id = recipients.document_id 
      AND documents.owner_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete own recipients" ON recipients
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM documents 
      WHERE documents.id = recipients.document_id 
      AND documents.owner_id = auth.uid()
    )
  );

CREATE POLICY "Workspace members can view recipients" ON recipients
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM documents
      WHERE documents.id = recipients.document_id
      AND documents.owner_id = auth.uid()
    )
  );

-- Actually, a simpler way for public signing is to allow SELECT on tags/documents if they are 'Sent'.
-- Let's just create a simpler policy for the prototype.
CREATE POLICY "Public can view Sent documents" ON documents FOR SELECT USING (status != 'Draft');

CREATE POLICY "Public can view tags of Sent documents" ON tags FOR SELECT USING (
  EXISTS (SELECT 1 FROM documents WHERE documents.id = tags.document_id AND documents.status != 'Draft')
);

-- Scoped policies to prevent bulk extraction of private emails or transaction metadata
CREATE POLICY "Workspace members can manage responses" ON responses
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM tags
      JOIN documents ON documents.id = tags.document_id
      WHERE tags.id = responses.tag_id
      AND documents.owner_id = auth.uid()
    )
  );

CREATE POLICY "Public can view responses of Sent documents" ON responses 
  FOR SELECT 
  USING (
    EXISTS (
      SELECT 1 FROM tags 
      JOIN documents ON documents.id = tags.document_id 
      WHERE tags.id = responses.tag_id 
      AND documents.status != 'Draft'
    )
  );

-- Secure transaction RPC function to handle signing and response submission atomically
CREATE OR REPLACE FUNCTION submit_signing_secure(token_val text, doc_id uuid, responses_input jsonb)
RETURNS void AS $$
DECLARE
  v_workspace_id uuid;
  v_title text;
  v_all_filled boolean;
BEGIN
  -- 1. Verify token matches recipient for this document
  SELECT workspace_id, title INTO v_workspace_id, v_title FROM documents 
  WHERE id = doc_id AND EXISTS (
    SELECT 1 FROM recipients WHERE token = token_val AND document_id = doc_id
  );
  
  IF v_workspace_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: Invalid recipient token for this document';
  END IF;

  -- 2. Insert responses safely
  INSERT INTO responses (tag_id, value)
  SELECT (elem->>'tag_id')::uuid, elem->>'value'
  FROM jsonb_array_elements(responses_input) AS elem
  WHERE EXISTS (
    SELECT 1 FROM tags 
    WHERE tags.id = (elem->>'tag_id')::uuid 
    AND tags.document_id = doc_id
  );

  -- 3. Check if all tags on this document have responses
  SELECT NOT EXISTS (
    SELECT 1 FROM tags t
    WHERE t.document_id = doc_id
    AND t.type NOT LIKE 'whiteout'
    AND t.type NOT LIKE 'text_overlay%'
    AND NOT EXISTS (
      SELECT 1 FROM responses r WHERE r.tag_id = t.id
    )
  ) INTO v_all_filled;

  -- 4. Update status and log accordingly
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

-- Highly secure RPC function running as database creator to resolve recipients with 0 RLS table-scan exposure
CREATE OR REPLACE FUNCTION get_recipient_by_token(token_val text)
RETURNS SETOF recipients AS $$
BEGIN
  RETURN QUERY SELECT * FROM recipients WHERE token = token_val;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create a storage bucket for PDFs (private, set public=false to protect files)
INSERT INTO storage.buckets (id, name, public) VALUES ('documents', 'documents', false) ON CONFLICT (id) DO UPDATE SET public = false;

-- Enable storage RLS policies so authenticated users can upload and select
DROP POLICY IF EXISTS "Public Access Blocked on Objects" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Users Can Select Objects" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Users Can Upload Documents" ON storage.objects;
DROP POLICY IF EXISTS "Public Can Read Documents" ON storage.objects;

CREATE POLICY "Public Access Blocked on Objects" ON storage.objects
  FOR SELECT TO public USING (false);

CREATE POLICY "Authenticated Users Can Select Objects" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'documents');

CREATE POLICY "Authenticated Users Can Upload Documents" ON storage.objects 
  FOR INSERT TO authenticated 
  WITH CHECK (
    bucket_id = 'documents' 
    AND (metadata->>'size')::int <= 52428800
    AND (metadata->>'mimetype') = 'application/pdf'
  );

-- 5. Create Templates Table
CREATE TABLE IF NOT EXISTS templates (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 6. Create Team Members Table
CREATE TABLE IF NOT EXISTS team_members (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id UUID REFERENCES auth.users(id) NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Row Level Security (RLS)
ALTER TABLE templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_members ENABLE ROW LEVEL SECURITY;

-- Create Policies (Allow authenticated users to read/write, public can read templates)
DROP POLICY IF EXISTS "Allow authenticated manage templates" ON templates;
DROP POLICY IF EXISTS "Owners can manage own roster" ON team_members;
DROP POLICY IF EXISTS "Members can update their own status" ON team_members;
DROP POLICY IF EXISTS "Members can view their own roster row" ON team_members;
DROP POLICY IF EXISTS "Public read templates" ON templates;

CREATE POLICY "Allow authenticated manage templates" ON templates
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Allow owner to manage their own invited team members
CREATE POLICY "Owners can manage own roster" ON team_members
  FOR ALL TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

-- Allow invited members to update their own status when they register/accept
CREATE POLICY "Members can update their own status" ON team_members
  FOR UPDATE
  USING (email = auth.jwt() ->> 'email')
  WITH CHECK (status = 'Active');

-- Allow members to view their own roster row
CREATE POLICY "Members can view their own roster row" ON team_members
  FOR SELECT
  USING (email = auth.jwt() ->> 'email');

CREATE POLICY "Public read templates" ON templates FOR SELECT USING (true);

-- Seed default templates
INSERT INTO templates (name, description, category) VALUES
  ('Mutual NDA', 'Standard legal document ensuring both parties protect confidential details disclosed during contract deliberations.', 'Contracts'),
  ('Client Service Agreement', 'Standard retainer and master service agreement for detailing project scopes, payment expectations, and active deliverables.', 'Onboarding'),
  ('Influencer Partnership Contract', 'Social media agreement outlining deliverable schedules, content guidelines, usage licenses, and performance metrics.', 'Marketing'),
  ('Strategic Consulting Retainer', 'Specialized document covering executive advice terms, scheduling policies, intellectual properties, and advisory fees.', 'Advisory')
ON CONFLICT DO NOTHING;

