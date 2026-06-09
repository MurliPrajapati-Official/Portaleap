-- Run this in your Supabase SQL Editor to upgrade your DB for Phase B SaaS Infrastructure

-- 1. Create Workspaces Table
CREATE TABLE IF NOT EXISTS workspaces (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  owner_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Create Workspace Members Table (RBAC)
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

-- 3. Create Subscriptions Table (Cache active workspace plan tier)
CREATE TABLE IF NOT EXISTS workspace_subscriptions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE UNIQUE NOT NULL,
  plan TEXT NOT NULL DEFAULT 'Free', -- 'Free', 'Starter', 'Agency'
  status TEXT NOT NULL DEFAULT 'Active', -- 'Active', 'Past Due', 'Canceled'
  expires_at TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. Create Subscription Requests Table (For Manual UPI status processing)
CREATE TABLE IF NOT EXISTS subscription_requests (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  user_email TEXT, -- Added to display requested account email in admin approvals dashboard
  payer_name TEXT, -- The name of the payer used in the transaction
  plan TEXT NOT NULL, -- 'Starter', 'Agency'
  payment_method TEXT NOT NULL, -- 'UPI'
  transaction_id TEXT NOT NULL UNIQUE, -- UTR transaction ID
  status TEXT NOT NULL DEFAULT 'Pending', -- 'Pending', 'Approved', 'Rejected'
  rejection_reason TEXT, -- Detailed explanation if request is rejected
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4b. Create System Admins Table (To store system owners dynamically without hardcoding)
CREATE TABLE IF NOT EXISTS system_admins (
  email TEXT PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 5. Add Workspace Scope to Documents & Templates
ALTER TABLE documents ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE;
ALTER TABLE templates ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE;

-- 6. Enable Row Level Security (RLS)
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_admins ENABLE ROW LEVEL SECURITY;

-- 7. RLS Policies for Workspaces

-- Clean up any potential legacy/insecure policies for Phase B SaaS tables
DROP POLICY IF EXISTS "Members can view workspaces" ON workspaces;
DROP POLICY IF EXISTS "Owners can manage workspaces" ON workspaces;
DROP POLICY IF EXISTS "Workspace members can view members list" ON workspace_members;
DROP POLICY IF EXISTS "Workspace Admins/Owners can insert members" ON workspace_members;
DROP POLICY IF EXISTS "Workspace Admins/Owners can update members" ON workspace_members;
DROP POLICY IF EXISTS "Workspace Admins/Owners can delete members" ON workspace_members;
DROP POLICY IF EXISTS "Workspace members can view subscriptions" ON workspace_subscriptions;
DROP POLICY IF EXISTS "System admins can manage workspace subscriptions" ON workspace_subscriptions;
DROP POLICY IF EXISTS "System admins can select system admins" ON system_admins;
DROP POLICY IF EXISTS "Users can submit subscription requests" ON subscription_requests;
DROP POLICY IF EXISTS "Users can view their own requests" ON subscription_requests;
DROP POLICY IF EXISTS "Site owner can manage all subscription requests" ON subscription_requests;
DROP POLICY IF EXISTS "Anyone can view workspaces" ON workspaces;
DROP POLICY IF EXISTS "Public can view workspaces" ON workspaces;
DROP POLICY IF EXISTS "Anyone can view members" ON workspace_members;
DROP POLICY IF EXISTS "Public can view members" ON workspace_members;
DROP POLICY IF EXISTS "Anyone can view subscriptions" ON workspace_subscriptions;
DROP POLICY IF EXISTS "Public can view subscriptions" ON workspace_subscriptions;

CREATE POLICY "Members can view workspaces" ON workspaces
  FOR SELECT TO authenticated USING (
    owner_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM workspace_members
      WHERE workspace_members.workspace_id = workspaces.id
      AND workspace_members.email = auth.jwt() ->> 'email'
      AND workspace_members.status = 'Active'
    )
  );

CREATE POLICY "Owners can manage workspaces" ON workspaces
  FOR ALL USING (auth.uid() = owner_id);

-- 8. RLS Policies for Workspace Members (Loop-free and highly performant)
CREATE POLICY "Workspace members can view members list" ON workspace_members
  FOR SELECT TO authenticated USING (
    email = auth.jwt() ->> 'email' OR
    workspace_id IN (
      SELECT wm.workspace_id FROM workspace_members wm 
      WHERE wm.email = auth.jwt() ->> 'email' AND wm.status = 'Active'
    ) OR EXISTS (
      SELECT 1 FROM workspaces WHERE workspaces.id = workspace_members.workspace_id AND workspaces.owner_id = auth.uid()
    )
  );

CREATE POLICY "Workspace Admins/Owners can insert members" ON workspace_members
  FOR INSERT TO authenticated WITH CHECK (
    EXISTS (
      SELECT 1 FROM workspaces 
      WHERE workspaces.id = workspace_members.workspace_id 
      AND workspaces.owner_id = auth.uid()
    )
  );

CREATE POLICY "Workspace Admins/Owners can update members" ON workspace_members
  FOR UPDATE TO authenticated USING (
    EXISTS (
      SELECT 1 FROM workspaces 
      WHERE workspaces.id = workspace_members.workspace_id 
      AND workspaces.owner_id = auth.uid()
    )
  );

CREATE POLICY "Workspace Admins/Owners can delete members" ON workspace_members
  FOR DELETE TO authenticated USING (
    EXISTS (
      SELECT 1 FROM workspaces 
      WHERE workspaces.id = workspace_members.workspace_id 
      AND workspaces.owner_id = auth.uid()
    )
  );

-- 9. RLS Policies for Workspace Subscriptions (Direct membership lookup)
CREATE POLICY "Workspace members can view subscriptions" ON workspace_subscriptions
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM workspaces
      WHERE workspaces.id = workspace_subscriptions.workspace_id
      AND (
        workspaces.owner_id = auth.uid() OR
        EXISTS (
          SELECT 1 FROM workspace_members
          WHERE workspace_members.workspace_id = workspaces.id
          AND workspace_members.email = auth.jwt() ->> 'email'
          AND workspace_members.status = 'Active'
        )
      )
    )
  );

CREATE POLICY "System admins can manage workspace subscriptions" ON workspace_subscriptions
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM system_admins
      WHERE system_admins.email = auth.jwt() ->> 'email'
    )
  );

-- 9b. RLS Policies for System Admins Table
CREATE POLICY "System admins can select system admins" ON system_admins
  FOR SELECT USING (
    system_admins.email = auth.jwt() ->> 'email' OR
    EXISTS (
      SELECT 1 FROM system_admins sa
      WHERE sa.email = auth.jwt() ->> 'email'
    )
  );

-- 10. RLS Policies for Subscription Requests (Manual Approval Queue)
CREATE POLICY "Users can submit subscription requests" ON subscription_requests
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own requests" ON subscription_requests
  FOR SELECT USING (auth.uid() = user_id);

-- System owners defined in the system_admins table can view and manage all subscription requests
CREATE POLICY "Site owner can manage all subscription requests" ON subscription_requests
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM system_admins
      WHERE system_admins.email = auth.jwt() ->> 'email'
    )
  );

-- 11. Update Documents RLS for Workspaces
DROP POLICY IF EXISTS "Users can manage own documents" ON documents;
DROP POLICY IF EXISTS "Workspace members can manage documents" ON documents;
CREATE POLICY "Workspace members can manage documents" ON documents
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM workspaces 
      WHERE workspaces.id = documents.workspace_id 
      AND (
        workspaces.owner_id = auth.uid() OR 
        EXISTS (
          SELECT 1 FROM workspace_members 
          WHERE workspace_members.workspace_id = workspaces.id 
          AND workspace_members.email = auth.jwt() ->> 'email' 
          AND workspace_members.status = 'Active' 
          AND workspace_members.role IN ('Owner', 'Admin', 'Member')
        )
      )
    )
  );

-- Recreate public select policies to allow anonymous clients to load sent agreements and sign them
DROP POLICY IF EXISTS "Public can view Sent documents" ON documents;
CREATE POLICY "Public can view Sent documents" ON documents 
  FOR SELECT 
  USING (status != 'Draft');

DROP POLICY IF EXISTS "Public can view recipients of Sent documents" ON recipients;
DROP POLICY IF EXISTS "Workspace members can view recipients" ON recipients;
CREATE POLICY "Workspace members can view recipients" ON recipients
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM documents
      WHERE documents.id = recipients.document_id
      AND (
        documents.owner_id = auth.uid() OR
        EXISTS (
          SELECT 1 FROM workspace_members 
          WHERE workspace_members.workspace_id = documents.workspace_id 
          AND workspace_members.email = auth.jwt() ->> 'email' 
          AND workspace_members.status = 'Active'
        )
      )
    )
  );

DROP POLICY IF EXISTS "Public can view responses of Sent documents" ON responses;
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

-- Helper triggers to automatically sync workspace creation with owner membership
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

CREATE OR REPLACE TRIGGER on_workspace_created
  AFTER INSERT ON public.workspaces
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_workspace();

-- 12. Create Activity Logs Table for persistent storage
CREATE TABLE IF NOT EXISTS activity_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE NOT NULL,
  event TEXT NOT NULL,
  type TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;

-- Scoped policies for activity logs
DROP POLICY IF EXISTS "Workspace members can view activity logs" ON activity_logs;
DROP POLICY IF EXISTS "Workspace members can insert activity logs" ON activity_logs;
DROP POLICY IF EXISTS "Anyone can view activity logs" ON activity_logs;
DROP POLICY IF EXISTS "Anyone can insert activity logs" ON activity_logs;
DROP POLICY IF EXISTS "Public can view activity logs" ON activity_logs;
DROP POLICY IF EXISTS "Public can insert activity logs" ON activity_logs;

CREATE POLICY "Workspace members can view activity logs" ON activity_logs
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM workspaces 
      WHERE workspaces.id = activity_logs.workspace_id 
      AND (
        workspaces.owner_id = auth.uid() OR 
        EXISTS (
          SELECT 1 FROM workspace_members 
          WHERE workspace_members.workspace_id = workspaces.id 
          AND workspace_members.email = auth.jwt() ->> 'email' 
          AND workspace_members.status = 'Active'
        )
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
        EXISTS (
          SELECT 1 FROM workspace_members 
          WHERE workspace_members.workspace_id = workspaces.id 
          AND workspace_members.email = auth.jwt() ->> 'email' 
          AND workspace_members.status = 'Active'
        )
      )
    )
  );

-- Ensure user_email column exists on existing databases
ALTER TABLE subscription_requests ADD COLUMN IF NOT EXISTS user_email TEXT;

-- Ensure payer_name column exists on existing databases
ALTER TABLE subscription_requests ADD COLUMN IF NOT EXISTS payer_name TEXT;

-- Ensure rejection_reason column exists on existing databases
ALTER TABLE subscription_requests ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

-- 13. Create Banned Users Table
CREATE TABLE IF NOT EXISTS banned_users (
  email TEXT PRIMARY KEY,
  banned_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS for banned_users
ALTER TABLE banned_users ENABLE ROW LEVEL SECURITY;

-- Secure policies for banned users
DROP POLICY IF EXISTS "Users can check if they are banned" ON banned_users;
DROP POLICY IF EXISTS "System admins can view banned users" ON banned_users;
DROP POLICY IF EXISTS "System admins can manage banned users" ON banned_users;
DROP POLICY IF EXISTS "Anyone can read ban list" ON banned_users;
DROP POLICY IF EXISTS "Anyone can ban users" ON banned_users;
DROP POLICY IF EXISTS "Public can view banned users" ON banned_users;
DROP POLICY IF EXISTS "Public can insert banned users" ON banned_users;

CREATE POLICY "Users can check if they are banned" ON banned_users
  FOR SELECT USING (email = auth.jwt() ->> 'email');

CREATE POLICY "System admins can view banned users" ON banned_users
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM system_admins
      WHERE system_admins.email = auth.jwt() ->> 'email'
    )
  );

CREATE POLICY "System admins can manage banned users" ON banned_users
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM system_admins
      WHERE system_admins.email = auth.jwt() ->> 'email'
    )
  );

ALTER TABLE subscription_requests ADD COLUMN IF NOT EXISTS billing_cycle TEXT;
