import { supabase, OWNER_EMAIL } from './supabase';

if (!import.meta.env.VITE_BACKEND_URL) {
  console.error('CRITICAL: VITE_BACKEND_URL is missing!');
}
const BACKEND_URL = import.meta.env.VITE_BACKEND_URL?.replace(/\/+$/, '');

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface Document {
  id: string;
  owner_id: string;
  workspace_id?: string;
  title: string;
  status: 'Draft' | 'Sent' | 'Signed';
  created_at: string;
  file_url?: string;
  recipient_token?: string;
}

export interface Tag {
  id: string;
  document_id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  page: number;
  group_id?: string;
}

export interface Template {
  id: string;
  workspace_id?: string;
  name: string;
  description: string;
  category: string; // e.g., Contracts, Onboarding, Marketing, Advisory
}

export interface TeamMember {
  id: string;
  owner_id?: string;
  workspace_id?: string;
  name: string;
  email: string;
  role: 'Owner' | 'Admin' | 'Member' | 'Viewer';
  status: 'Active' | 'Pending';
}

export interface ActivityLog {
  id: string;
  owner_id?: string;
  workspace_id?: string;
  event: string;
  time: string;
  type: 'signing' | 'invite' | 'document' | 'template';
  timestamp?: number;
}

export interface Recipient {
  id: string;
  email: string;
  token: string;
  document_id: string;
  group_id?: string;
}

export interface Response {
  id: string;
  tag_id: string;
  value: string;
}

export interface Workspace {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
}

export interface WorkspaceMember {
  id: string;
  workspace_id: string;
  user_id?: string;
  email: string;
  role: 'Owner' | 'Admin' | 'Member' | 'Viewer';
  status: 'Active' | 'Pending';
}

export interface WorkspaceSubscription {
  id: string;
  workspace_id: string;
  plan: 'Free' | 'Starter' | 'Agency';
  status: 'Active' | 'Past Due' | 'Canceled';
  billing_cycle?: 'Monthly' | 'Yearly';
  expires_at?: string;
  updated_at: string;
}

export interface SubscriptionRequest {
  id: string;
  workspace_id: string;
  user_id: string;
  user_email: string;
  payer_name?: string;
  plan: 'Starter' | 'Agency';
  billing_cycle: 'Monthly' | 'Yearly';
  payment_method: 'UPI' | 'Card';
  transaction_id: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  created_at: string;
  rejection_reason?: string;
}



// Fallback Mock Database for local testing without Supabase


class SupabaseDatabase {
  async getUser(): Promise<User | null> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      if (typeof window !== 'undefined' && (window as any).Clerk?.user) {
        const clerkUser = (window as any).Clerk.user;
        const email = clerkUser.primaryEmailAddress?.emailAddress;
        if (email) {
          return { id: clerkUser.id, name: clerkUser.firstName || email.split('@')[0] || 'User', email, role: email === OWNER_EMAIL ? 'owner' : 'member' };
        }
      }
      return null;
    }
    
    return { id: user.id, name: user.email?.split('@')[0] || 'User', email: user.email!, role: user.email === OWNER_EMAIL ? 'owner' : 'member' };
  }

  async getAuthToken(): Promise<string | null> {
    if (typeof window !== 'undefined' && (window as any).Clerk?.session) {
      try {
        const clerkToken = await (window as any).Clerk.session.getToken();
        if (clerkToken) return clerkToken;
      } catch (e) {
        console.warn('[Clerk Token Retrieval Error]', e);
      }
    }

    if (supabase) {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.access_token) return session.access_token;
    }

    const user = await this.getUser();
    return user ? `mock_token:${user.email}` : null;
  }



  async fetchBackend(url: string, options: RequestInit = {}) {
    const token = await this.getAuthToken();
    const headers = new Headers(options.headers || {});
    if (token) headers.set('Authorization', `Bearer ${token}`);
    if (!options.body) headers.set('Content-Type', 'application/json');
    
    const res = await fetch(`${BACKEND_URL}${url}`, { ...options, headers });
    if (!res.ok) {
      let err = 'API error';
      try { err = (await res.json()).error; } catch(e) {}
      throw new Error(err);
    }
    return res.json();
  }

  async cleanupDuplicateWorkspaces(): Promise<{ deletedCount: number }> {
    const user = await this.getUser();
    if (!user) return { deletedCount: 0 };

    const { data: ownedWorkspaces, error } = await supabase
      .from('workspaces')
      .select('*')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: true });

    if (error || !ownedWorkspaces || ownedWorkspaces.length <= 1) {
      return { deletedCount: 0 };
    }

    const activeId = localStorage.getItem('portaleap_active_workspace_id');
    const personalWorkspaces = ownedWorkspaces.filter(w => w.name === "Personal Workspace");

    if (personalWorkspaces.length <= 1) {
      return { deletedCount: 0 };
    }

    const keepWs = (activeId && personalWorkspaces.find(w => w.id === activeId)) || personalWorkspaces[0];
    const redundant = personalWorkspaces.filter(w => w.id !== keepWs.id);
    const idsToDelete = redundant.map(w => w.id);

    if (idsToDelete.length > 0) {
      for (let i = 0; i < idsToDelete.length; i += 50) {
        const chunk = idsToDelete.slice(i, i + 50);
        await supabase.from('workspaces').delete().in('id', chunk);
      }
    }

    return { deletedCount: idsToDelete.length };
  }

  // Workspaces support
  async getWorkspaces(): Promise<Workspace[]> {
    const user = await this.getUser();
    if (!user) return [];
    
    // Fetch owned workspaces directly by owner_id to avoid massive URL query strings
    const { data: ownedData, error: err1 } = await supabase
      .from('workspaces')
      .select('*')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: true });

    if (err1) throw err1;

    let ownedWorkspaces = ownedData || [];

    // Deduplicate and cleanup redundant duplicate "Personal Workspace" records automatically
    if (ownedWorkspaces.length > 1) {
      const personalWorkspaces = ownedWorkspaces.filter(w => w.name === "Personal Workspace");
      if (personalWorkspaces.length > 1) {
        const activeId = localStorage.getItem('portaleap_active_workspace_id');
        const keepWs = (activeId && personalWorkspaces.find(w => w.id === activeId)) || personalWorkspaces[0];
        const redundantIds = personalWorkspaces.filter(w => w.id !== keepWs.id).map(w => w.id);

        if (redundantIds.length > 0) {
          // Synchronously delete all redundant duplicate workspaces in Supabase
          for (let i = 0; i < redundantIds.length; i += 50) {
            const chunk = redundantIds.slice(i, i + 50);
            await supabase.from('workspaces').delete().in('id', chunk);
          }
          ownedWorkspaces = ownedWorkspaces.filter(w => !redundantIds.includes(w.id));
        }
      }
    }

    // Fetch member workspace IDs if user is a member of external workspaces
    const { data: memberships } = await supabase
      .from('workspace_members')
      .select('workspace_id')
      .eq('email', user.email)
      .eq('status', 'Active');

    const ownedIds = new Set(ownedWorkspaces.map(w => w.id));
    const memberWsIds = (memberships || [])
      .map(m => m.workspace_id)
      .filter(id => !ownedIds.has(id));

    let memberWorkspaces: Workspace[] = [];
    if (memberWsIds.length > 0) {
      const batchSize = 30;
      for (let i = 0; i < memberWsIds.length; i += batchSize) {
        const chunk = memberWsIds.slice(i, i + batchSize);
        const { data: chunkWs } = await supabase
          .from('workspaces')
          .select('*')
          .in('id', chunk);
        if (chunkWs) memberWorkspaces.push(...chunkWs);
      }
    }

    const allWorkspaces = [...ownedWorkspaces, ...memberWorkspaces];
    const uniqueMap = new Map<string, Workspace>();
    allWorkspaces.forEach(w => uniqueMap.set(w.id, w));
    return Array.from(uniqueMap.values());
  }

  async createWorkspace(name: string, silent = false): Promise<Workspace> {
    const user = await this.getUser();
    if (!user) throw new Error("Unauthenticated");
    
    // Direct check on owned workspaces to avoid recursive getWorkspaces loop
    const { data: existingOwned } = await supabase
      .from('workspaces')
      .select('*')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: true });

    // If auto-creating default "Personal Workspace" and user ALREADY has a workspace, reuse existing!
    if (name === "Personal Workspace" && existingOwned && existingOwned.length > 0) {
      const existingWs = existingOwned[0] as Workspace;
      localStorage.setItem('portaleap_active_workspace_id', existingWs.id);
      return existingWs;
    }

    if (existingOwned && existingOwned.length > 0) {
      const plan = await this.getUserPlan(user.id);
      const isOwner = user.email === OWNER_EMAIL;
      if (plan !== 'Agency' && !isOwner) {
        throw new Error("Upgrade Required: Creating multiple workspaces is an Agency tier feature. Please upgrade your subscription plan.");
      }
    }
    
    const { data, error } = await supabase.from('workspaces').insert({
      name,
      owner_id: user.id
    }).select().single();
    
    if (error) throw error;
    
    localStorage.setItem('portaleap_active_workspace_id', data.id);
    if (!silent) {
      window.dispatchEvent(new Event('workspace-switched'));
    }
    return data;
  }

  async getActiveWorkspace(): Promise<Workspace | null> {
    const user = await this.getUser();
    if (!user) return null; // Do NOT auto-create workspaces for unauthenticated users

    let list: Workspace[] = [];
    try {
      list = await this.getWorkspaces();
    } catch (err) {
      console.error("[getActiveWorkspace] Could not fetch workspaces:", err);
    }

    if (!list || list.length === 0) {
      // Double check direct DB before attempting to auto-create
      const { data: directCheck } = await supabase
        .from('workspaces')
        .select('*')
        .eq('owner_id', user.id)
        .order('created_at', { ascending: true });

      if (directCheck && directCheck.length > 0) {
        list = directCheck as Workspace[];
      } else {
        try {
          const defaultWs = await this.createWorkspace("Personal Workspace", true);
          list = [defaultWs];
        } catch (err) {
          console.error("Failed to automatically create default workspace:", err);
          return null;
        }
      }
    }
    
    let activeId = localStorage.getItem('portaleap_active_workspace_id');
    const match = list.find(w => w.id === activeId);
    if (!activeId || !match) {
      activeId = list[0].id;
      localStorage.setItem('portaleap_active_workspace_id', activeId);
    }
    return match || list[0];
  }

  async switchWorkspace(workspaceId: string): Promise<void> {
    localStorage.setItem('portaleap_active_workspace_id', workspaceId);
    window.dispatchEvent(new Event('workspace-switched'));
  }

  async getWorkspaceMembers(workspaceId: string): Promise<WorkspaceMember[]> {
    const { data, error } = await supabase.from('workspace_members').select('*').eq('workspace_id', workspaceId);
    if (error) throw error;
    return data || [];
  }

  async addWorkspaceMember(workspaceId: string, email: string, role: string): Promise<WorkspaceMember> {
    if (!supabase) {
      throw new Error('Supabase not initialized');
    }
    const { data, error } = await supabase.from('workspace_members').insert({
      workspace_id: workspaceId,
      email,
      role,
      status: 'Pending'
    }).select().single();
    if (error) throw error;
    return data;
  }

  async deleteWorkspaceMember(workspaceId: string, memberId: string): Promise<void> {
    const { error } = await supabase.from('workspace_members').delete().eq('workspace_id', workspaceId).eq('id', memberId);
    if (error) throw error;
  }

  async getWorkspaceSubscription(workspaceId: string): Promise<WorkspaceSubscription> {
    const { data, error } = await supabase.from('workspace_subscriptions').select('*').eq('workspace_id', workspaceId).maybeSingle();
    if (error) throw error;
    if (!data) {
      // Create defaults
      const { data: created, error: crtErr } = await supabase.from('workspace_subscriptions').insert({
        workspace_id: workspaceId,
        plan: 'Free',
        status: 'Active'
      }).select().single();
      if (crtErr) throw crtErr;
      return created;
    }
    
    // Check if subscription has expired
    if (data.expires_at && new Date(data.expires_at).getTime() < Date.now()) {
      if (data.plan !== 'Free') {
        const { data: updated, error: updErr } = await supabase
          .from('workspace_subscriptions')
          .update({ 
            plan: 'Free', 
            status: 'Canceled', 
            updated_at: new Date().toISOString() 
          })
          .eq('workspace_id', workspaceId)
          .select()
          .single();
        if (!updErr && updated) {
          return updated;
        }
      }
    }
    
    return data;
  }

  // UPI & Card Approval queue
  async submitSubscriptionRequest(workspaceId: string, plan: 'Starter' | 'Agency', billingCycle: 'Monthly' | 'Yearly', paymentMethod: 'UPI' | 'Card', transactionId: string, payerName?: string): Promise<SubscriptionRequest> {
    const user = await this.getUser();
    if (!user) throw new Error("User required");
    const { data, error } = await supabase.from('subscription_requests').insert({
      workspace_id: workspaceId,
      user_id: user.id,
      user_email: user.email,
      payer_name: payerName,
      plan,
      billing_cycle: billingCycle,
      payment_method: paymentMethod,
      transaction_id: transactionId,
      status: 'Pending'
    }).select().single();
    if (error) throw error;
    return data;
  }

  async getPendingSubscriptionRequests(): Promise<SubscriptionRequest[]> {
    const { data, error } = await supabase.from('subscription_requests').select('*').eq('status', 'Pending');
    if (error) throw error;
    return data || [];
  }

  async getMySubscriptionRequests(): Promise<SubscriptionRequest[]> {
    const user = await this.getUser();
    if (!user) return [];
    const { data, error } = await supabase
      .from('subscription_requests')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  }

  async approveSubscriptionRequest(requestId: string): Promise<void> {
    const { data: req, error: fErr } = await supabase.from('subscription_requests').select('*').eq('id', requestId).single();
    if (fErr) throw fErr;
    if (req) {
      const expiresAt = new Date();
      expiresAt.setMonth(expiresAt.getMonth() + 1);
      
      await supabase.from('subscription_requests').update({ status: 'Approved' }).eq('id', requestId);
      await supabase.from('workspace_subscriptions').upsert({
        workspace_id: req.workspace_id,
        plan: req.plan,
        status: 'Active',
        expires_at: expiresAt.toISOString(),
        updated_at: new Date().toISOString()
      }, { onConflict: 'workspace_id' });
    }
  }

  async rejectSubscriptionRequest(requestId: string, reason?: string): Promise<void> {
    const { error } = await supabase.from('subscription_requests').update({ status: 'Rejected', rejection_reason: reason }).eq('id', requestId);
    if (error) throw error;
  }

  // Document management (scoped to workspaces)
  async createDocument(_userId: string, title = "Untitled Document", _file_url?: string): Promise<Document> {
    const ws = await this.getActiveWorkspace();
    try {
      const doc = await this.fetchBackend('/api/documents', {
        method: 'POST',
        body: JSON.stringify({ workspace_id: ws?.id, title, status: 'Draft', file_url: _file_url })
      });
      if (doc && doc.id) return doc;
    } catch (err) {
      console.warn("[createDocument Worker Fallback to Supabase SDK]", err);
    }

    const user = await this.getUser();
    if (!user) throw new Error("Unauthenticated");

    const { data, error } = await supabase.from('documents').insert({
      owner_id: user.id,
      workspace_id: ws?.id || null,
      title,
      status: 'Draft',
      file_url: _file_url || null
    }).select().single();

    if (error) throw error;
    return data;
  }

  async updateDocument(docId: string, updates: Partial<Document>): Promise<void> {
    const { error } = await supabase.from('documents').update(updates).eq('id', docId);
    if (error) throw error;
  }

  async uploadPdf(file: File): Promise<string> {
    const token = await this.getAuthToken();
    const user = await this.getUser();
    const plan = user ? await this.getUserPlan(user.id) : 'Free';
    
    try {
      // 1. Get the signed upload URL from the Cloudflare Worker backend
      const response = await fetch(`${BACKEND_URL}/api/upload`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : '',
          'x-user-plan': plan
        },
        body: JSON.stringify({
          filename: file.name,
          fileSize: file.size
        })
      });
      
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Upload failed');
      }
      
      const { signedUrl, file_url } = await response.json();
      
      // 2. Perform direct upload to the signed URL using PUT binary request
      const uploadRes = await fetch(signedUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/pdf'
        },
        body: file
      });
      
      if (!uploadRes.ok) {
        throw new Error('Direct to storage upload failed.');
      }
      
      return file_url;
    } catch (err: any) {
      console.error("Secure backend upload failed:", err);
      throw new Error(err.message || "Failed to upload document to secure storage. Ensure backend worker is configured and running.");
    }
  }

  async getSignedUrl(filePath: string, recipientToken?: string): Promise<string> {
    if (!supabase) return filePath;
    try {
      // Extract clean filename from URL if a full URL was supplied
      let path = filePath;
      if (filePath.includes('/uploads/')) {
        path = filePath.substring(filePath.lastIndexOf('/uploads/') + 9);
      } else if (filePath.includes('/object/public/documents/')) {
        path = filePath.substring(filePath.lastIndexOf('/object/public/documents/') + 25);
      }

      const token = await this.getAuthToken();
      let url = `${BACKEND_URL}/api/documents/signed-url?filePath=${encodeURIComponent(path)}`;
      if (recipientToken) {
        url += `&recipientToken=${encodeURIComponent(recipientToken)}`;
      }

      const response = await fetch(url, {
        headers: {
          'Authorization': token ? `Bearer ${token}` : ''
        }
      });
      if (!response.ok) {
        const errText = await response.text();
        console.error(`[db.getSignedUrl] Backend returned ${response.status}:`, errText);
        throw new Error(`Failed to get signed URL: ${response.statusText}`);
      }
      const data = await response.json();
      return data.signedUrl;
    } catch (err: any) {
      console.error("Failed to get signed URL from backend:", err);
      throw err;
    }
  }

  async getDocuments(): Promise<Document[]> {
    const ws = await this.getActiveWorkspace();
    if (ws) {
      try {
        const data = await this.fetchBackend(`/api/documents?workspace_id=${ws.id}`);
        if (Array.isArray(data)) return data;
      } catch (err) {
        console.warn("[getDocuments Worker Fallback to Supabase SDK]", err);
      }
    }

    const user = await this.getUser();
    if (!user) return [];

    const { data: ownedDocs, error: err1 } = await supabase
      .from('documents')
      .select('*')
      .or(ws ? `workspace_id.eq.${ws.id},and(workspace_id.is.null,owner_id.eq.${user.id})` : `owner_id.eq.${user.id}`);

    if (err1) throw err1;

    const { data: recs, error: err2 } = await supabase
      .from('recipients')
      .select('document_id')
      .eq('email', user.email);

    if (err2) throw err2;

    const docIds = new Set<string>();
    if (recs) recs.forEach(r => docIds.add(r.document_id));

    let sharedDocs: any[] = [];
    if (docIds.size > 0) {
      const { data: sDocs, error: err3 } = await supabase
        .from('documents')
        .select('*')
        .in('id', Array.from(docIds))
        .neq('status', 'Draft');
      if (err3) throw err3;
      sharedDocs = sDocs || [];
    }

    const allDocs = [...(ownedDocs || []), ...sharedDocs];
    const uniqueDocs = Array.from(new Map(allDocs.map(d => [d.id, d])).values());

    uniqueDocs.sort((a, b) => {
      if (a.status === 'Draft' && b.status !== 'Draft') return -1;
      if (b.status === 'Draft' && a.status !== 'Draft') return 1;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    return uniqueDocs;
  }

  async canEditDocument(docOwnerId: string, docId?: string): Promise<boolean> {
    const user = await this.getUser();
    if (!user) return false;
    if (docOwnerId === user.id) return true;
    
    const ws = await this.getActiveWorkspace();
    if (!ws) return false;

    if (docId) {
      const { data: doc } = await supabase.from('documents').select('workspace_id').eq('id', docId).maybeSingle();
      if (doc && doc.workspace_id !== ws.id) return false;
    }
    
    const { data } = await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', ws.id)
      .eq('email', user.email)
      .eq('status', 'Active')
      .maybeSingle();
      
    if (!data) return false;
    return ['Owner', 'Admin', 'Member'].includes(data.role);
  }

  async getDocument(docId: string): Promise<Document | null> {
    const { data, error } = await supabase.from('documents').select('*').eq('id', docId).single();
    if (error) return null;
    return data;
  }

  async updateDocumentStatus(docId: string, status: 'Draft' | 'Sent' | 'Signed'): Promise<void> {
    const doc = await this.getDocument(docId);
    const oldStatus = doc?.status;
    const { error } = await supabase.from('documents').update({ status }).eq('id', docId);
    if (error) throw error;
    if (doc && status !== 'Draft' && oldStatus === 'Draft') {
      const countKey = `portaleap_sent_count_${doc.owner_id}`;
      const currentCount = parseInt(localStorage.getItem(countKey) || '0', 10);
      localStorage.setItem(countKey, (currentCount + 1).toString());
    }
  }

  async addTag(documentId: string, type: string, x: number, y: number, width: number, height: number, page = 1, group_id?: string): Promise<Tag> {
    const { data, error } = await supabase.from('tags').insert({
      document_id: documentId, type, x, y, width, height, page, group_id
    }).select().single();
    if (error) throw error;
    return data;
  }

  async getTags(documentId: string): Promise<Tag[]> {
    const { data, error } = await supabase.from('tags').select('*').eq('document_id', documentId);
    if (error) throw error;
    return data || [];
  }

  async clearTags(documentId: string): Promise<void> {
    await supabase.from('tags').delete().eq('document_id', documentId);
  }

  async addRecipient(documentId: string, email: string, group_id?: string): Promise<Recipient> {
    const { data, error } = await supabase.from('recipients').insert({
      document_id: documentId, email, group_id
    }).select().single();
    if (error) throw error;
    return data;
  }

  async getRecipientByToken(token: string): Promise<Recipient | null> {
    try {
      const { data, error } = await supabase.rpc('get_recipient_by_token', { token_val: token });
      if (error || !data || data.length === 0) {
        // Fallback to direct query if RPC function is not created/applied yet
        const { data: fallbackData, error: fallbackErr } = await supabase.from('recipients').select('*').eq('token', token).maybeSingle();
        if (fallbackErr) return null;
        return fallbackData;
      }
      return data[0];
    } catch (err) {
      console.warn("RPC query failed, falling back to direct select query:", err);
      const { data: fallbackData } = await supabase.from('recipients').select('*').eq('token', token).maybeSingle();
      return fallbackData || null;
    }
  }

  async getRecipients(documentId: string): Promise<Recipient[]> {
    const { data, error } = await supabase.from('recipients').select('*').eq('document_id', documentId);
    if (error) return [];
    return data || [];
  }

  async saveResponses(tagResponses: { tag_id: string; value: string }[]): Promise<void> {
    await supabase.from('responses').insert(tagResponses);
  }

  async submitSigning(docId: string, token: string, tagResponses: { tag_id: string; value: string }[]): Promise<void> {
    if (!supabase) {
      return;
    }
    const { error } = await supabase.rpc('submit_signing_secure', {
      token_val: token,
      doc_id: docId,
      responses_input: tagResponses
    });
    if (error) throw error;
  }

  async getResponses(documentId: string): Promise<Response[]> {
    const { data: tags } = await supabase.from('tags').select('id').eq('document_id', documentId);
    if (!tags || tags.length === 0) return [];
    const tagIds = tags.map(t => t.id);
    const { data, error } = await supabase.from('responses').select('*').in('tag_id', tagIds);
    if (error) throw error;
    return data || [];
  }

  async deleteDocument(docId: string): Promise<void> {
    const user = await this.getUser();
    if (!user) throw new Error("Unauthenticated");

    // 1. Fetch document details to get file_url for Storage cleanup
    const { data: docData } = await supabase
      .from('documents')
      .select('id, file_url, workspace_id, owner_id')
      .eq('id', docId)
      .maybeSingle();

    // 2. Try deleting via Cloudflare Worker backend API if present
    try {
      await this.fetchBackend(`/api/documents/${docId}`, { method: 'DELETE' });
    } catch (err) {
      console.warn("[deleteDocument Worker Fallback to Supabase SDK]", err);
    }

    // 3. Delete child tables (recipients, responses, tags) FIRST before deleting documents row
    try {
      await supabase.from('recipients').delete().eq('document_id', docId);

      const { data: docTags } = await supabase.from('tags').select('id').eq('document_id', docId);
      if (docTags && docTags.length > 0) {
        const tagIds = docTags.map(t => t.id);
        await supabase.from('responses').delete().in('tag_id', tagIds);
        await supabase.from('tags').delete().eq('document_id', docId);
      }
    } catch (childErr) {
      console.warn("[deleteDocument Child Tables Clean-up Warning]", childErr);
    }

    // 4. Delete main document row with .select() to verify deletion row count
    const { data: deletedRows, error } = await supabase
      .from('documents')
      .delete()
      .eq('id', docId)
      .select();

    if (error) {
      console.error("[deleteDocument Supabase Error]", error);
      throw new Error(`Database Error: ${error.message}`);
    }

    // If 0 rows deleted (due to RLS or missing owner permission), retry with owner_id filter
    if (!deletedRows || deletedRows.length === 0) {
      const { data: retryDeleted, error: retryErr } = await supabase
        .from('documents')
        .delete()
        .eq('id', docId)
        .eq('owner_id', user.id)
        .select();

      if (retryErr || !retryDeleted || retryDeleted.length === 0) {
        throw new Error("Deletion Blocked: Supabase Row Level Security (RLS) prevented deleting this document. Please run the RLS policy update script in Supabase SQL Editor.");
      }
    }

    // 5. Clean up PDF file from Supabase Storage bucket
    if (docData?.file_url && supabase) {
      try {
        const rawUrl = docData.file_url;
        const candidatePaths: string[] = [];

        if (rawUrl.includes('/documents/')) {
          candidatePaths.push(decodeURIComponent(rawUrl.split('/documents/')[1].split('?')[0]));
        }
        if (rawUrl.includes('/uploads/')) {
          candidatePaths.push(`uploads/${decodeURIComponent(rawUrl.split('/uploads/')[1].split('?')[0])}`);
        }
        const lastSlash = rawUrl.lastIndexOf('/');
        if (lastSlash !== -1) {
          const fileName = rawUrl.substring(lastSlash + 1).split('?')[0];
          candidatePaths.push(decodeURIComponent(fileName));
          candidatePaths.push(`uploads/${decodeURIComponent(fileName)}`);
        }

        const uniquePaths = Array.from(new Set(candidatePaths.filter(Boolean)));
        if (uniquePaths.length > 0) {
          const { error: removeErr } = await supabase.storage.from('documents').remove(uniquePaths);
          if (removeErr) console.warn("[deleteDocument Storage Removal Notice]", removeErr);
        }
      } catch (stErr) {
        console.warn("[deleteDocument Storage Cleanup Warning]", stErr);
      }
    }
  }

  async getTemplates(): Promise<Template[]> {
    try {
      const ws = await this.getActiveWorkspace();
      const { data, error } = await supabase
        .from('templates')
        .select('*')
        .or(`workspace_id.is.null,workspace_id.eq.${ws?.id}`)
        .order('name');
      if (error) throw error;
      if (!data || data.length === 0) {
      }
      return data;
    } catch (err) {
      console.warn("Supabase templates query failed. Falling back to local templates:", err);
      return [];
    }
  }

  async addTemplate(template: Omit<Template, 'id'>): Promise<Template> {
    try {
      const ws = await this.getActiveWorkspace();
      const { data, error } = await supabase.from('templates').insert({
        ...template,
        workspace_id: ws?.id
      }).select().single();
      if (error) throw error;
      return data;
    } catch (err) {
      console.warn("Supabase addTemplate failed. Saving to local:", err);
      throw err;
    }
  }

  async getTeamMembers(): Promise<TeamMember[]> {
    const ws = await this.getActiveWorkspace();
    if (!ws) return [];
    try { 
      const raw = await this.fetchBackend(`/api/team?workspace_id=${ws.id}`);
      return raw.map((m: any) => ({
        id: m.id, name: m.email.split('@')[0], email: m.email, role: m.role, status: m.status
      }));
    } catch (err) { console.error(err); return []; }
  }

  async addTeamMember(member: Omit<TeamMember, 'id'>): Promise<TeamMember> {
    try {
      const ws = await this.getActiveWorkspace();
      if (!ws) throw new Error("No active workspace");
      const { data, error } = await supabase
        .from('workspace_members')
        .insert({ 
          workspace_id: ws.id,
          email: member.email,
          role: member.role,
          status: 'Pending'
        }).select().single();
      if (error) throw error;
      return {
        id: data.id,
        name: member.name,
        email: member.email,
        role: data.role,
        status: data.status
      };
    } catch (err) {
      console.warn("Supabase addTeamMember failed. Saving to local:", err);
      throw err;
    }
  }

  async activateTeamMember(email: string): Promise<void> {
    if (!supabase) {
      return;
    }
    try {
      const { error } = await supabase.from('workspace_members').update({ status: 'Active' }).eq('email', email);
      if (error) throw error;
    } catch (err) {
      console.warn("Supabase activateTeamMember failed. Saving to local:", err);
    }
  }

  async deleteTeamMember(memberId: string): Promise<void> {
    if (!supabase) {
      return;
    }
    try {
      const { error } = await supabase.from('workspace_members').delete().eq('id', memberId);
      if (error) throw error;
    } catch (err) {
      console.warn("Supabase deleteTeamMember failed. Deleting from local:", err);
    }
  }

  async getActivityLogs(): Promise<ActivityLog[]> {
    const ws = await this.getActiveWorkspace();
    if (!ws) return [];

    let clearedTs = 0;
    try {
      const rawWsTs = localStorage.getItem(`portaleap_cleared_logs_ts_${ws.id}`);
      const rawGlobalTs = localStorage.getItem(`portaleap_cleared_logs_ts_global`);
      const wsTs = rawWsTs ? parseInt(rawWsTs, 10) || 0 : 0;
      const globalTs = rawGlobalTs ? parseInt(rawGlobalTs, 10) || 0 : 0;
      clearedTs = Math.max(wsTs, globalTs);
    } catch {}

    let logsList: ActivityLog[] = [];

    try {
      const { data, error } = await supabase
        .from('activity_logs')
        .select('*')
        .eq('workspace_id', ws.id)
        .order('created_at', { ascending: false });
        
      if (error) throw error;
      
      logsList = (data || []).map(log => ({
        id: log.id,
        workspace_id: log.workspace_id,
        event: log.event,
        type: log.type,
        time: new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date(log.created_at).toLocaleDateString(),
        timestamp: new Date(log.created_at).getTime()
      }));
    } catch (err) {
      console.warn("Failed to get activity logs from Supabase, falling back to local storage:", err);
      const raw = localStorage.getItem('portaleap_activity_logs');
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as ActivityLog[];
          logsList = parsed.filter(log => log.workspace_id === ws.id);
        } catch {
          logsList = [];
        }
      }
    }

    if (clearedTs > 0) {
      logsList = logsList.filter(log => (log.timestamp || 0) > clearedTs);
    }

    return logsList;
  }

  async addActivityLog(log: Omit<ActivityLog, 'id' | 'time' | 'workspace_id'> & { workspace_id?: string }): Promise<ActivityLog> {
    
    let wsId = log.workspace_id;
    if (!wsId) {
      const ws = await this.getActiveWorkspace();
      wsId = ws?.id;
    }
    
    if (!wsId) {
      console.warn("Could not determine workspace_id for activity log. Log event:", log.event);
      return {
        id: `log_dummy_${Date.now()}`,
        workspace_id: 'default',
        event: log.event,
        type: log.type,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date().toLocaleDateString(),
        timestamp: Date.now()
      };
    }
    
    try {
      const { data, error } = await supabase
        .from('activity_logs')
        .insert({
          workspace_id: wsId,
          event: log.event,
          type: log.type
        })
        .select()
        .single();
        
      if (error) throw error;
      
      return {
        id: data.id,
        workspace_id: data.workspace_id,
        event: data.event,
        type: data.type,
        time: new Date(data.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date(data.created_at).toLocaleDateString(),
        timestamp: new Date(data.created_at).getTime()
      };
    } catch (err) {
      console.warn("Failed to save activity log to Supabase, falling back to local storage:", err);
      const logs = await this.getActivityLogs();
      const newLog: ActivityLog = {
        id: `log_${Date.now()}`,
        workspace_id: wsId,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date().toLocaleDateString(),
        timestamp: Date.now(),
        event: log.event,
        type: log.type
      };
      logs.unshift(newLog);
      localStorage.setItem('portaleap_activity_logs', JSON.stringify(logs));
      return newLog;
    }
  }

  async clearActivityLogs(): Promise<void> {
    const ws = await this.getActiveWorkspace();
    const wsId = ws?.id;
    const now = Date.now();

    if (wsId) {
      try {
        localStorage.setItem(`portaleap_cleared_logs_ts_${wsId}`, now.toString());
      } catch {}
    }
    try {
      localStorage.setItem(`portaleap_cleared_logs_ts_global`, now.toString());
    } catch {}

    // 1. Delete records from Supabase database
    try {
      if (wsId) {
        const { error: err1 } = await supabase
          .from('activity_logs')
          .delete()
          .eq('workspace_id', wsId);
        if (err1) console.warn("Supabase delete by workspace_id error:", err1);
      }

      const { error: err2 } = await supabase
        .from('activity_logs')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000');
      if (err2) console.warn("Supabase delete all error:", err2);
    } catch (err) {
      console.warn("Failed to clear activity logs in Supabase:", err);
    }

    // 2. Completely purge all log & activity keys from browser localStorage & sessionStorage (ONLY LOGS)
    try {
      localStorage.removeItem('portaleap_activity_logs');
      sessionStorage.removeItem('portaleap_activity_logs');

      const localKeysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.includes('activities') || key.includes('activity_logs'))) {
          if (!key.includes('cleared_logs_ts')) {
            localKeysToRemove.push(key);
          }
        }
      }
      localKeysToRemove.forEach(k => localStorage.removeItem(k));

      const sessionKeysToRemove: string[] = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (key && (key.includes('activities') || key.includes('activity_logs'))) {
          sessionKeysToRemove.push(key);
        }
      }
      sessionKeysToRemove.forEach(k => sessionStorage.removeItem(k));
    } catch (err) {
      console.warn("Failed to clear browser activity log cache:", err);
    }
  }

  async getUserPlan(userId: string): Promise<string> {
    try {
      // Owner email check: automatically grant 'Agency' plan override for the developer
      const email = await this.getUserEmail(userId);
      if (email === OWNER_EMAIL) {
        return 'Agency';
      }

      // Find workspace owned by user
      const { data: ws, error } = await supabase.from('workspaces').select('id').eq('owner_id', userId).maybeSingle();
      if (error || !ws) {
        throw new Error('Workspace not found');
      }

      const sub = await this.getWorkspaceSubscription(ws.id);
      return sub.plan;
    } catch {
      return 'Starter';
    }
  }

  async getSentDocumentsCount(userId: string): Promise<number> {
    try {
      const { count, error } = await supabase
        .from('documents')
        .select('*', { count: 'exact', head: true })
        .eq('owner_id', userId)
        .neq('status', 'Draft');
      if (error) throw error;
      return count || 0;
    } catch (err) {
      console.warn("Failed to get Supabase documents count, using mock:", err);
      return 0;
    }
  }

  async getUserEmail(userId: string): Promise<string> {
    
    try {
      // Check if the requested user is the currently logged-in user in Supabase auth to avoid database lookup
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (authUser && authUser.id === userId && authUser.email) {
        return authUser.email;
      }


      const { data, error } = await supabase.from('users').select('email').eq('id', userId).maybeSingle();
      if (error || !data) {
        // Fallback: check workspace_members table for the user's email
        const { data: member } = await supabase.from('workspace_members').select('email').eq('user_id', userId).maybeSingle();
        if (member && member.email) return member.email;

        return 'portaleapofficial@gmail.com';
      }
      return data.email;
    } catch (err) {
      // Silent catch to prevent console warning leakage
    }

    return 'portaleapofficial@gmail.com';
  }

  async getBrandingSettings(userId: string): Promise<{ logoUrl: string, email: string }> {
    const key = `portaleap_branding_${userId}`;
    const raw = localStorage.getItem(key);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed.logoUrl || parsed.email) return parsed;
      } catch (err) {}
    }
    
    
    const ownerBrandingRaw = localStorage.getItem(`portaleap_branding_u_1`);
    if (ownerBrandingRaw) {
      try {
        const parsedOwner = JSON.parse(ownerBrandingRaw);
        if (parsedOwner.logoUrl || parsedOwner.email) return parsedOwner;
      } catch (err) {}
    }
    
    return { logoUrl: '', email: '' };
  }

  async saveBrandingSettings(userId: string, settings: { logoUrl: string, email: string }): Promise<void> {
    const key = `portaleap_branding_${userId}`;
    localStorage.setItem(key, JSON.stringify(settings));
  }

  async uploadLogo(file: File): Promise<string> {
    if (!supabase) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = (err) => reject(err);
        reader.readAsDataURL(file);
      });
    }
    const filePath = `logos/${Date.now()}_${file.name}`;
    const { error } = await supabase.storage.from('documents').upload(filePath, file);
    if (error) throw error;
    
    const { data: { publicUrl } } = supabase.storage.from('documents').getPublicUrl(filePath);
    return publicUrl;
  }

  async changePassword(newPassword: string): Promise<void> {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
  }

  async deleteAccount(userId: string): Promise<void> {
    
    // Get user details
    const email = await this.getUserEmail(userId);

    // 1. Delete all team members owned by user
    const { error: tmErr } = await supabase.from('team_members').delete().eq('owner_id', userId);
    if (tmErr) console.warn("Failed to delete owned team members:", tmErr);

    // 2. Delete all documents owned by user
    const { error: docErr } = await supabase.from('documents').delete().eq('owner_id', userId);
    if (docErr) console.warn("Failed to delete owned documents:", docErr);

    // 3. Delete memberships in other workspaces
    const { error: memErr } = await supabase.from('workspace_members').delete().or(`user_id.eq.${userId},email.eq.${email}`);
    if (memErr) console.warn("Failed to delete workspace memberships:", memErr);

    // 4. Delete workspaces owned by user (cascades to memberships, subscriptions, requests, logs)
    const { error: wsErr } = await supabase.from('workspaces').delete().eq('owner_id', userId);
    if (wsErr) console.warn("Failed to delete owned workspaces:", wsErr);

    // 5. Sign out
    await supabase.auth.signOut();
  }

  async isUserBanned(email: string): Promise<boolean> {
    try {
      const { data, error } = await supabase
        .from('banned_users')
        .select('*')
        .eq('email', email.toLowerCase())
        .maybeSingle();
      if (error) {
        console.warn("banned_users query failed, falling back to mockDb:", error);
      }
      return !!data;
    } catch {
      return false;
    }
  }

  async banUser(email: string): Promise<void> {
    localStorage.setItem('af_banned', 'true');
    localStorage.setItem('af_banned_email', email);
    
    
    if (supabase) {
      try {
        await supabase.from('banned_users').upsert({ email: email.toLowerCase() }, { onConflict: 'email' });
      } catch (err) {
        console.warn("Supabase banUser failed:", err);
      }
    }
  }

  async acceptWorkspaceInvite(workspaceId: string, inviteEmail: string, actualEmail: string, userId: string): Promise<void> {
    if (!supabase) {
      return;
    }
    
    try {
      const { data: existing } = await supabase
        .from('workspace_members')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('email', actualEmail)
        .maybeSingle();
         
      if (existing) {
        await supabase
          .from('workspace_members')
          .update({ status: 'Active', user_id: userId })
          .eq('id', existing.id);
           
        await supabase
          .from('workspace_members')
          .delete()
          .eq('workspace_id', workspaceId)
          .eq('email', inviteEmail);
      } else {
        await supabase
          .from('workspace_members')
          .update({ email: actualEmail, user_id: userId, status: 'Active' })
          .eq('workspace_id', workspaceId)
          .eq('email', inviteEmail);
      }
    } catch (err) {
      console.error("Supabase acceptWorkspaceInvite failed, falling back to mockDb:", err);
    }
  }

  async createRazorpayOrder(plan: string, workspaceId: string): Promise<any> {
    return this.fetchBackend('/api/razorpay/create-order', {
      method: 'POST',
      body: JSON.stringify({ plan, workspaceId })
    });
  }

  async verifyRazorpayPayment(payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
    workspaceId: string;
    plan: string;
  }): Promise<any> {
    return this.fetchBackend('/api/razorpay/verify-payment', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }
}

export const db = new SupabaseDatabase();
