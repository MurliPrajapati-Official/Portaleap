-- Run this in your Supabase SQL Editor to add support for Role-based Signer Groups

-- Add group_id to tags table
ALTER TABLE tags ADD COLUMN IF NOT EXISTS group_id TEXT;

-- Add group_id to recipients table
ALTER TABLE recipients ADD COLUMN IF NOT EXISTS group_id TEXT;
