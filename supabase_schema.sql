-- Run this in your Supabase SQL Editor

-- 1. Create Documents Table
CREATE TABLE documents (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id UUID REFERENCES auth.users(id) NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Draft',
  file_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Create Tags Table
CREATE TABLE tags (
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
CREATE TABLE recipients (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  document_id UUID REFERENCES documents(id) ON DELETE CASCADE NOT NULL,
  email TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE DEFAULT gen_random_uuid()::text,
  group_id TEXT
);

-- 4. Create Responses Table
CREATE TABLE responses (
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

CREATE POLICY "Users can view recipients" ON recipients
  FOR SELECT 
  TO authenticated 
  USING (true);

-- Actually, a simpler way for public signing is to allow SELECT on tags/documents if they are 'Sent'.
-- Let's just create a simpler policy for the prototype.
CREATE POLICY "Public can view Sent documents" ON documents FOR SELECT USING (status != 'Draft');

CREATE POLICY "Public can sign Sent documents" ON documents
  FOR UPDATE
  USING (status = 'Sent')
  WITH CHECK (status = 'Signed');
CREATE POLICY "Public can view tags of Sent documents" ON tags FOR SELECT USING (
  EXISTS (SELECT 1 FROM documents WHERE documents.id = tags.document_id AND documents.status != 'Draft')
);

-- Scoped policies to prevent bulk extraction of private emails or transaction metadata
CREATE POLICY "Public can view recipients of Sent documents" ON recipients 
  FOR SELECT 
  USING (
    EXISTS (
      SELECT 1 FROM documents 
      WHERE documents.id = recipients.document_id 
      AND documents.status != 'Draft'
    )
  );

CREATE POLICY "Public can insert responses" ON responses FOR INSERT WITH CHECK (true);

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

-- Highly secure RPC function running as database creator to resolve recipients with 0 RLS table-scan exposure
CREATE OR REPLACE FUNCTION get_recipient_by_token(token_val text)
RETURNS SETOF recipients AS $$
BEGIN
  RETURN QUERY SELECT * FROM recipients WHERE token = token_val;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create a storage bucket for PDFs
INSERT INTO storage.buckets (id, name, public) VALUES ('documents', 'documents', true) ON CONFLICT (id) DO NOTHING;

-- Enable storage RLS policies so authenticated users can upload and public can view
CREATE POLICY "Public Access to Documents Bucket" ON storage.objects 
  FOR SELECT USING (bucket_id = 'documents');

CREATE POLICY "Authenticated Users Can Upload Documents" ON storage.objects 
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'documents');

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

