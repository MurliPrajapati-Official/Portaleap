import { supabase, OWNER_EMAIL } from './supabase';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3001';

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
  payment_method: 'UPI';
  transaction_id: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  created_at: string;
  rejection_reason?: string;
}

const DB_KEY = 'portaleap_db';

// Fallback Mock Database for local testing without Supabase
class MockDatabase {
  private data: any;

  constructor() {
    const raw = localStorage.getItem(DB_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    
    if (!localStorage.getItem('portaleap_logs_wiped_final_v5')) {
      parsed.activityLogs = [];
      localStorage.removeItem('portaleap_activity_logs');
      localStorage.setItem('portaleap_logs_wiped_final_v5', 'true');
    }

    this.data = {
      users: parsed.users || [{ id: 'u_1', name: 'Murli Prajapati', email: OWNER_EMAIL, role: 'agency_owner' }],
      documents: parsed.documents || [],
      tags: parsed.tags || [],
      recipients: parsed.recipients || [],
      responses: parsed.responses || [],
      templates: parsed.templates || [
        { id: 'tmpl_1', name: 'Mutual NDA', description: 'Standard legal document ensuring both parties protect confidential details disclosed during contract deliberations.', category: 'Contracts' },
        { id: 'tmpl_2', name: 'Client Service Agreement', description: 'Standard retainer and master service agreement for detailing project scopes, payment expectations, and active deliverables.', category: 'Onboarding' },
        { id: 'tmpl_3', name: 'Influencer Partnership Contract', description: 'Social media agreement outlining deliverable schedules, content guidelines, usage licenses, and performance metrics.', category: 'Marketing' },
        { id: 'tmpl_4', name: 'Strategic Consulting Retainer', description: 'Specialized document covering executive advice terms, scheduling policies, intellectual properties, and advisory fees.', category: 'Advisory' }
      ],
      teamMembers: parsed.teamMembers || [],
      activityLogs: parsed.activityLogs || [],
      workspaces: parsed.workspaces || [],
      workspaceMembers: parsed.workspaceMembers || [],
      workspaceSubscriptions: parsed.workspaceSubscriptions || [],
      subscriptionRequests: parsed.subscriptionRequests || [],
      bannedUsers: parsed.bannedUsers || []
    };

    this.data.teamMembers = this.data.teamMembers.filter((m: any) => 
      m.email !== 'sarah@portaleap.com' && 
      m.email !== 'marcus@portaleap.com' && 
      m.email !== 'david@portaleap.com'
    );
    this.save();
  }

  private save() {
    localStorage.setItem(DB_KEY, JSON.stringify(this.data));
  }

  private genId(prefix: string) {
    return `${prefix}_${Math.random().toString(36).substring(2, 11)}`;
  }

  async getUser(): Promise<User | null> {
    const email = localStorage.getItem('mock_user_email') || OWNER_EMAIL;
    let user = this.data.users.find((u: any) => u.email === email);
    if (!user) {
      user = { id: this.genId('usr'), name: email.split('@')[0], email, role: 'agency_owner' };
      this.data.users.push(user);
      this.save();
    }
    
    // Ensure default workspace exists
    await this.ensureDefaultWorkspace(user);
    
    const countKey = `portaleap_sent_count_${user.id}`;
    if (localStorage.getItem(countKey) === null) {
      const nonDraftCount = this.data.documents.filter((d: any) => d.owner_id === user.id && d.status !== 'Draft').length;
      localStorage.setItem(countKey, nonDraftCount.toString());
    }
    return user;
  }

  private async ensureDefaultWorkspace(user: User): Promise<string> {
    const myMemberships = this.data.workspaceMembers.filter((m: any) => m.email.toLowerCase() === user.email.toLowerCase() && m.status === 'Active');
    if (myMemberships.length === 0) {
      const wsId = this.genId('ws');
      const ws: Workspace = {
        id: wsId,
        name: 'Personal Workspace',
        owner_id: user.id,
        created_at: new Date().toISOString()
      };
      this.data.workspaces.push(ws);
      this.data.workspaceMembers.push({
        id: this.genId('wsm'),
        workspace_id: wsId,
        user_id: user.id,
        email: user.email,
        role: 'Owner',
        status: 'Active'
      });
      this.data.workspaceSubscriptions.push({
        id: this.genId('wss'),
        workspace_id: wsId,
        plan: 'Free',
        status: 'Active',
        updated_at: new Date().toISOString()
      });
      this.save();
      localStorage.setItem('portaleap_active_workspace_id', wsId);
      return wsId;
    }
    
    let activeId = localStorage.getItem('portaleap_active_workspace_id');
    const isMemberOfActive = myMemberships.some((m: any) => m.workspace_id === activeId);
    if (!activeId || !isMemberOfActive) {
      activeId = myMemberships[0].workspace_id;
      localStorage.setItem('portaleap_active_workspace_id', activeId!);
    }
    return activeId!;
  }

  async getWorkspaces(): Promise<Workspace[]> {
    const user = await this.getUser();
    if (!user) return [];
    const myMemberships = this.data.workspaceMembers.filter((m: any) => m.email.toLowerCase() === user.email.toLowerCase() && m.status === 'Active');
    const wsIds = myMemberships.map((m: any) => m.workspace_id);
    return this.data.workspaces.filter((w: any) => wsIds.includes(w.id));
  }

  async createWorkspace(name: string): Promise<Workspace> {
    const user = await this.getUser();
    if (!user) throw new Error("Unauthenticated");
    
    // Enforce workspace creation limit: must be on Agency plan to create additional workspaces
    const myOwnedWorkspaces = this.data.workspaces.filter((w: any) => w.owner_id === user.id);
    if (myOwnedWorkspaces.length > 0) {
      const plan = await this.getUserPlan(user.id);
      const isOwner = user.email === OWNER_EMAIL;
      if (plan !== 'Agency' && !isOwner) {
        throw new Error("Upgrade Required: Creating multiple workspaces is an Agency tier feature. Please upgrade your subscription plan.");
      }
    }

    const wsId = this.genId('ws');
    const ws: Workspace = {
      id: wsId,
      name,
      owner_id: user.id,
      created_at: new Date().toISOString()
    };
    this.data.workspaces.push(ws);
    this.data.workspaceMembers.push({
      id: this.genId('wsm'),
      workspace_id: wsId,
      user_id: user.id,
      email: user.email,
      role: 'Owner',
      status: 'Active'
    });
    this.data.workspaceSubscriptions.push({
      id: this.genId('wss'),
      workspace_id: wsId,
      plan: 'Free',
      status: 'Active',
      updated_at: new Date().toISOString()
    });
    this.save();
    localStorage.setItem('portaleap_active_workspace_id', wsId);
    window.dispatchEvent(new Event('workspace-switched'));
    return ws;
  }

  async getActiveWorkspace(): Promise<Workspace | null> {
    const user = await this.getUser();
    if (!user) return null;
    const activeId = await this.ensureDefaultWorkspace(user);
    return this.data.workspaces.find((w: any) => w.id === activeId) || null;
  }

  async switchWorkspace(workspaceId: string): Promise<void> {
    localStorage.setItem('portaleap_active_workspace_id', workspaceId);
    window.dispatchEvent(new Event('workspace-switched'));
  }

  async getWorkspaceMembers(workspaceId: string): Promise<WorkspaceMember[]> {
    return this.data.workspaceMembers.filter((m: any) => m.workspace_id === workspaceId);
  }

  async addWorkspaceMember(workspaceId: string, email: string, role: 'Owner' | 'Admin' | 'Member' | 'Viewer'): Promise<WorkspaceMember> {
    const existing = this.data.workspaceMembers.find((m: any) => m.workspace_id === workspaceId && m.email.toLowerCase() === email.toLowerCase());
    if (existing) return existing;
    const member: WorkspaceMember = {
      id: this.genId('wsm'),
      workspace_id: workspaceId,
      email,
      role,
      status: 'Pending'
    };
    this.data.workspaceMembers.push(member);
    this.save();
    return member;
  }

  async deleteWorkspaceMember(workspaceId: string, memberId: string): Promise<void> {
    this.data.workspaceMembers = this.data.workspaceMembers.filter((m: any) => !(m.workspace_id === workspaceId && m.id === memberId));
    this.save();
  }

  // Document CRUD with workspace scoping
  async createDocument(userId: string, title: string, file_url?: string): Promise<Document> {
    const ws = await this.getActiveWorkspace();
    const doc: Document = { 
      id: this.genId('doc'), 
      owner_id: userId, 
      workspace_id: ws?.id,
      title, 
      status: 'Draft', 
      created_at: new Date().toISOString(), 
      file_url 
    };
    this.data.documents.push(doc); 
    this.save(); 
    return doc;
  }
  
  async getDocuments(): Promise<Document[]> {
    const user = await this.getUser();
    if (!user) return [];
    
    const ws = await this.getActiveWorkspace();
    if (!ws) return [];
    
    // Filter workspace documents
    const ownedDocs = this.data.documents.filter(
      (d: any) => d.workspace_id === ws.id || (!d.workspace_id && d.owner_id === user.id)
    );
    
    // Filter documents where the user is a recipient and document is sent/signed
    const recipientDocIds = this.data.recipients
      .filter((r: any) => r.email.toLowerCase() === user.email.toLowerCase())
      .map((r: any) => r.document_id);
      
    const receivedDocs = this.data.documents
      .filter((d: any) => recipientDocIds.includes(d.id) && d.status !== 'Draft')
      .map((d: any) => {
        const recMatch = this.data.recipients.find((r: any) => r.document_id === d.id && r.email.toLowerCase() === user.email.toLowerCase());
        return {
          ...d,
          recipient_token: recMatch?.token
        };
      });
      
    const allDocs = [...ownedDocs, ...receivedDocs];
    const uniqueDocs = allDocs.filter((value, index, self) =>
      self.findIndex(t => t.id === value.id) === index
    );
    
    return uniqueDocs.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  async canEditDocument(docOwnerId: string, docId?: string): Promise<boolean> {
    const user = await this.getUser();
    if (!user) return false;
    if (docOwnerId === user.id) return true;

    // Check if doc belongs to current workspace and user is Admin/Owner/Member
    const ws = await this.getActiveWorkspace();
    if (!ws) return false;

    if (docId) {
      const doc = this.data.documents.find((d: any) => d.id === docId);
      if (doc && doc.workspace_id !== ws.id) return false;
    }

    const member = this.data.workspaceMembers.find(
      (m: any) => m.workspace_id === ws.id && m.email.toLowerCase() === user.email.toLowerCase() && m.status === 'Active'
    );
    
    if (!member) return false;
    return ['Owner', 'Admin', 'Member'].includes(member.role);
  }
  
  async getDocument(docId: string): Promise<Document | null> { 
    return this.data.documents.find((d: any) => d.id === docId) || null; 
  }
  
  async updateDocumentStatus(docId: string, status: any): Promise<void> {
    const doc = this.data.documents.find((d: any) => d.id === docId);
    if (doc) {
      const oldStatus = doc.status;
      doc.status = status;
      this.save();
      if (status !== 'Draft' && oldStatus === 'Draft') {
        const countKey = `portaleap_sent_count_${doc.owner_id}`;
        const currentCount = parseInt(localStorage.getItem(countKey) || '0', 10);
        localStorage.setItem(countKey, (currentCount + 1).toString());
      }
    }
  }
  
  async addTag(documentId: string, type: string, x: number, y: number, width: number, height: number, page: number, group_id?: string): Promise<Tag> {
    const tag: Tag = { id: this.genId('tag'), document_id: documentId, type, x, y, width, height, page, group_id };
    this.data.tags.push(tag); 
    this.save(); 
    return tag;
  }
  
  async getTags(documentId: string): Promise<Tag[]> { 
    return this.data.tags.filter((t: any) => t.document_id === documentId); 
  }
  
  async deleteDocument(docId: string): Promise<void> {
    this.data.documents = this.data.documents.filter((d: any) => d.id !== docId);
    this.data.tags = this.data.tags.filter((t: any) => t.document_id !== docId);
    this.data.recipients = this.data.recipients.filter((r: any) => r.document_id !== docId);
    this.data.responses = this.data.responses.filter((r: any) => {
      const tag = this.data.tags.find((t: any) => t.id === r.tag_id);
      return tag && tag.document_id !== docId;
    });
    this.save();
  }
  
  async clearTags(documentId: string): Promise<void> {
    this.data.tags = this.data.tags.filter((t: any) => t.document_id !== documentId); 
    this.save();
  }
  
  async addRecipient(documentId: string, email: string, group_id?: string): Promise<Recipient> {
    const rec: Recipient = { id: this.genId('rec'), email, token: this.genId('token'), document_id: documentId, group_id };
    this.data.recipients.push(rec); 
    this.save(); 
    return rec;
  }
  
  async getRecipientByToken(token: string): Promise<Recipient | null> { 
    let rec = this.data.recipients.find((r: any) => r.token === token);
    
    // Developer Experience (DX) helper: Auto-seed a temporary recipient/document if a mock token is loaded in an empty incognito localStorage DB
    if (!rec && token && (token.startsWith('token_') || token.startsWith('rec_') || token.length > 5)) {
      console.log(`[Mock DB DX] Incognito/Cross-browser testing detected. Auto-seeding mock document and recipient for token: ${token}`);
      
      let doc = this.data.documents[0];
      if (!doc) {
        doc = {
          id: 'doc_mock_dx',
          owner_id: 'u_1',
          workspace_id: 'ws_default',
          title: 'Agreement Sample',
          status: 'Sent',
          created_at: new Date().toISOString(),
          file_url: 'https://raw.githubusercontent.com/mozilla/pdf.js/master/web/compressed.tracemonkey-pldi-09.pdf'
        };
        this.data.documents.push(doc);
        
        // Add default mock tags so fields are renderable on the signing canvas
        this.data.tags.push({
          id: 'tag_mock_dx',
          document_id: doc.id,
          type: 'Signature',
          x: 200,
          y: 400,
          width: 150,
          height: 50,
          page: 1
        });
      }
      
      rec = {
        id: `rec_${token}`,
        email: 'client@example.com',
        token: token,
        document_id: doc.id
      };
      this.data.recipients.push(rec);
      this.save();
    }
    
    return rec || null; 
  }
  
  async getRecipients(documentId: string): Promise<Recipient[]> {
    return this.data.recipients.filter((r: any) => r.document_id === documentId);
  }
  
  async saveResponses(tagResponses: any[]): Promise<void> {
    tagResponses.forEach((tr: any) => this.data.responses.push({ id: this.genId('resp'), tag_id: tr.tag_id, value: tr.value }));
    this.save();
  }

  async getResponses(documentId: string): Promise<Response[]> {
    const docTags = this.data.tags.filter((t: any) => t.document_id === documentId);
    const tagIds = docTags.map((t: any) => t.id);
    return this.data.responses.filter((r: any) => tagIds.includes(r.tag_id));
  }

  async getTemplates(): Promise<Template[]> {
    const ws = await this.getActiveWorkspace();
    return this.data.templates.filter((t: any) => !t.workspace_id || t.workspace_id === ws?.id);
  }

  async addTemplate(template: Omit<Template, 'id'>): Promise<Template> {
    const ws = await this.getActiveWorkspace();
    const newTemplate: Template = { id: this.genId('tmpl'), workspace_id: ws?.id, ...template };
    this.data.templates.push(newTemplate);
    this.save();
    return newTemplate;
  }

  async getTeamMembers(): Promise<TeamMember[]> {
    const ws = await this.getActiveWorkspace();
    if (!ws) return [];
    return this.data.workspaceMembers
      .filter((m: any) => m.workspace_id === ws.id)
      .map((m: any) => ({
        id: m.id,
        name: m.email.split('@')[0],
        email: m.email,
        role: m.role,
        status: m.status
      }));
  }

  async addTeamMember(member: Omit<TeamMember, 'id'>): Promise<TeamMember> {
    const ws = await this.getActiveWorkspace();
    if (!ws) throw new Error("No active workspace");
    const m = await this.addWorkspaceMember(ws.id, member.email, member.role);
    return {
      id: m.id,
      name: member.name,
      email: member.email,
      role: member.role,
      status: m.status
    };
  }

  async activateTeamMember(email: string): Promise<void> {
    const member = this.data.workspaceMembers.find((m: any) => m.email.toLowerCase() === email.toLowerCase());
    if (member) {
      member.status = 'Active';
      this.save();
    }
  }

  async isUserBanned(email: string): Promise<boolean> {
    return this.data.bannedUsers.some((u: any) => u.email.toLowerCase() === email.toLowerCase());
  }

  async banUser(email: string): Promise<void> {
    if (!this.data.bannedUsers.some((u: any) => u.email.toLowerCase() === email.toLowerCase())) {
      this.data.bannedUsers.push({ email: email.toLowerCase(), banned_at: new Date().toISOString() });
      this.save();
    }
  }

  async acceptWorkspaceInvite(workspaceId: string, inviteEmail: string, actualEmail: string, userId: string): Promise<void> {
    const memberIdx = this.data.workspaceMembers.findIndex((m: any) => m.workspace_id === workspaceId && m.email.toLowerCase() === inviteEmail.toLowerCase());
    if (memberIdx !== -1) {
      this.data.workspaceMembers[memberIdx].email = actualEmail;
      this.data.workspaceMembers[memberIdx].user_id = userId;
      this.data.workspaceMembers[memberIdx].status = 'Active';
      this.save();
    }
  }

  async deleteTeamMember(memberId: string): Promise<void> {
    const ws = await this.getActiveWorkspace();
    if (ws) {
      await this.deleteWorkspaceMember(ws.id, memberId);
    }
  }

  async getActivityLogs(): Promise<ActivityLog[]> {
    const ws = await this.getActiveWorkspace();
    if (!ws) return [];
    return this.data.activityLogs.filter((log: any) => log.workspace_id === ws.id);
  }

  async addActivityLog(log: Omit<ActivityLog, 'id' | 'time' | 'workspace_id'> & { workspace_id?: string }): Promise<ActivityLog> {
    const ws = await this.getActiveWorkspace();
    const wsId = log.workspace_id || ws?.id || 'default';
    const newLog: ActivityLog = {
      id: `log_${Date.now()}`,
      workspace_id: wsId,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date().toLocaleDateString(),
      timestamp: Date.now(),
      event: log.event,
      type: log.type
    };
    this.data.activityLogs.unshift(newLog);
    this.save();
    return newLog;
  }

  async getWorkspaceSubscription(workspaceId: string): Promise<WorkspaceSubscription> {
    let sub = this.data.workspaceSubscriptions.find((s: any) => s.workspace_id === workspaceId);
    if (!sub) {
      sub = {
        id: this.genId('wss'),
        workspace_id: workspaceId,
        plan: 'Free',
        status: 'Active',
        billing_cycle: 'Monthly',
        updated_at: new Date().toISOString()
      };
      this.data.workspaceSubscriptions.push(sub);
      this.save();
    }
    
    // Check if subscription has expired
    if (sub.expires_at && new Date(sub.expires_at).getTime() < Date.now()) {
      if (sub.plan !== 'Free') {
        sub.plan = 'Free';
        sub.status = 'Canceled';
        sub.updated_at = new Date().toISOString();
        this.save();
      }
    }
    
    return sub;
  }

  async getUserPlan(userId: string): Promise<string> {
    const user = this.data.users.find((u: any) => u.id === userId);
    if (!user) return 'Free';
    
    // Check if user is the owner -> automatically grant Agency plan override for the developer
    if (user.email === OWNER_EMAIL) {
      return 'Agency';
    }

    // Get active workspace subscription
    const ws = this.data.workspaces.find((w: any) => w.owner_id === userId);
    if (ws) {
      const sub = await this.getWorkspaceSubscription(ws.id);
      return sub.plan;
    }
    
    // Try localStorage overrides for testing legacy buttons
    const globalPlan = localStorage.getItem('portaleap_plan');
    if (globalPlan && globalPlan !== 'Free') return globalPlan;
    
    return localStorage.getItem('portaleap_plan_' + userId) || 'Free';
  }

  async getSentDocumentsCount(userId: string): Promise<number> {
    const user = this.data.users.find((u: any) => u.id === userId);
    if (!user) return 0;
    const ws = this.data.workspaces.find((w: any) => w.owner_id === user.id);
    if (!ws) return 0;
    return this.data.documents.filter((d: any) => d.workspace_id === ws.id && d.status !== 'Draft').length;
  }

  async getUserEmail(userId: string): Promise<string> {
    const user = this.data.users.find((u: any) => u.id === userId);
    return user ? user.email : 'portaleapofficial@gmail.com';
  }

  async submitSubscriptionRequest(workspaceId: string, plan: 'Starter' | 'Agency', billingCycle: 'Monthly' | 'Yearly', paymentMethod: 'UPI', transactionId: string, payerName?: string): Promise<SubscriptionRequest> {
    const user = await this.getUser();
    const req: SubscriptionRequest = {
      id: this.genId('req'),
      workspace_id: workspaceId,
      user_id: user?.id || 'unknown',
      user_email: user?.email || 'portaleapofficial@gmail.com',
      payer_name: payerName,
      plan,
      billing_cycle: billingCycle,
      payment_method: paymentMethod,
      transaction_id: transactionId,
      status: 'Pending',
      created_at: new Date().toISOString()
    };
    this.data.subscriptionRequests.push(req);
    this.save();
    return req;
  }

  async getPendingSubscriptionRequests(): Promise<SubscriptionRequest[]> {
    return this.data.subscriptionRequests.filter((r: any) => r.status === 'Pending');
  }

  async getMySubscriptionRequests(): Promise<SubscriptionRequest[]> {
    const user = await this.getUser();
    if (!user) return [];
    return this.data.subscriptionRequests
      .filter((r: any) => r.user_id === user.id)
      .sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  async approveSubscriptionRequest(requestId: string): Promise<void> {
    const req = this.data.subscriptionRequests.find((r: any) => r.id === requestId);
    if (req) {
      req.status = 'Approved';
      // Upgrade workspace subscription
      let sub = this.data.workspaceSubscriptions.find((s: any) => s.workspace_id === req.workspace_id);
      const expiresAt = new Date();
      if (req.billing_cycle === 'Yearly') {
        expiresAt.setFullYear(expiresAt.getFullYear() + 1);
      } else {
        expiresAt.setMonth(expiresAt.getMonth() + 1);
      }
      
      if (!sub) {
        sub = { 
          id: this.genId('wss'), 
          workspace_id: req.workspace_id, 
          plan: req.plan, 
          status: 'Active',
          billing_cycle: req.billing_cycle,
          expires_at: expiresAt.toISOString(),
          updated_at: new Date().toISOString() 
        };
        this.data.workspaceSubscriptions.push(sub);
      } else {
        sub.plan = req.plan;
        sub.status = 'Active';
        sub.billing_cycle = req.billing_cycle;
        sub.expires_at = expiresAt.toISOString();
        sub.updated_at = new Date().toISOString();
      }
      // Trigger notification/log
      this.data.activityLogs.unshift({
        id: `log_${Date.now()}`,
        workspace_id: req.workspace_id,
        event: `Workspace plan upgraded to ${req.plan} (UPI Verified)`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date().toLocaleDateString(),
        timestamp: Date.now(),
        type: 'invite'
      });
      this.save();
    }
  }

  async rejectSubscriptionRequest(requestId: string, reason?: string): Promise<void> {
    const req = this.data.subscriptionRequests.find((r: any) => r.id === requestId);
    if (req) {
      req.status = 'Rejected';
      req.rejection_reason = reason;
      this.save();
    }
  }

  async changePassword(newPassword: string): Promise<void> {
    console.log(`[Mock DB] Simulated password update to: ${newPassword}`);
    return Promise.resolve();
  }

  async deleteAccount(userId: string): Promise<void> {
    const user = this.data.users.find((u: any) => u.id === userId);
    const email = user ? user.email : '';

    // Delete workspaces owned by user
    const ownedWs = this.data.workspaces.filter((w: any) => w.owner_id === userId);
    const ownedWsIds = ownedWs.map((w: any) => w.id);

    this.data.workspaces = this.data.workspaces.filter((w: any) => w.owner_id !== userId);
    this.data.workspaceMembers = this.data.workspaceMembers.filter((m: any) => !ownedWsIds.includes(m.workspace_id) && m.user_id !== userId && m.email.toLowerCase() !== email.toLowerCase());
    this.data.workspaceSubscriptions = this.data.workspaceSubscriptions.filter((s: any) => !ownedWsIds.includes(s.workspace_id));
    this.data.subscriptionRequests = this.data.subscriptionRequests.filter((r: any) => !ownedWsIds.includes(r.workspace_id));
    this.data.activityLogs = this.data.activityLogs.filter((log: any) => !ownedWsIds.includes(log.workspace_id));

    // Delete documents owned by user or in owned workspaces
    const ownedDocIds = this.data.documents
      .filter((d: any) => d.owner_id === userId || ownedWsIds.includes(d.workspace_id))
      .map((d: any) => d.id);

    this.data.documents = this.data.documents.filter((d: any) => !ownedDocIds.includes(d.id));
    this.data.tags = this.data.tags.filter((t: any) => !ownedDocIds.includes(t.document_id));
    this.data.recipients = this.data.recipients.filter((r: any) => !ownedDocIds.includes(r.document_id));
    this.data.responses = this.data.responses.filter((r: any) => {
      const tag = this.data.tags.find((t: any) => t.id === r.tag_id);
      return tag && !ownedDocIds.includes(tag.document_id);
    });

    // Delete team members owned by user
    this.data.teamMembers = this.data.teamMembers.filter((tm: any) => tm.owner_id !== userId);

    // Delete user
    this.data.users = this.data.users.filter((u: any) => u.id !== userId);

    this.save();

    // Clear local storage auth
    localStorage.removeItem('mock_is_logged_in');
    localStorage.removeItem('mock_user_email');
    localStorage.removeItem('portaleap_active_workspace_id');
    localStorage.removeItem('portaleap_plan');
    localStorage.removeItem(`portaleap_sent_count_${userId}`);
    localStorage.removeItem(`portaleap_branding_${userId}`);
  }
}

const mockDb = new MockDatabase();

class SupabaseDatabase {
  async getUser(): Promise<User | null> {
    if (!supabase) return mockDb.getUser();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    
    return { id: user.id, name: user.email?.split('@')[0] || 'User', email: user.email!, role: user.email === OWNER_EMAIL ? 'owner' : 'member' };
  }

  async getAuthToken(): Promise<string | null> {
    if (!supabase) {
      const user = await this.getUser();
      return user ? `mock_token:${user.email}` : null;
    }
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token || null;
  }

  // Workspaces support
  async getWorkspaces(): Promise<Workspace[]> {
    if (!supabase) return mockDb.getWorkspaces();
    const user = await this.getUser();
    if (!user) return [];

    // Query workspaces where the user is an active member
    const { data: memberships, error: err1 } = await supabase
      .from('workspace_members')
      .select('workspace_id')
      .eq('email', user.email)
      .eq('status', 'Active');

    if (err1) throw err1;

    const wsIds = new Set<string>();
    if (memberships) {
      memberships.forEach((m: any) => wsIds.add(m.workspace_id));
    }

    // Also include workspaces owned by the user
    const { data: owned, error: err2 } = await supabase
      .from('workspaces')
      .select('id')
      .eq('owner_id', user.id);

    if (err2) throw err2;
    
    if (owned) {
      owned.forEach((w: any) => wsIds.add(w.id));
    }

    if (wsIds.size === 0) return [];

    // Fetch the workspaces corresponding to those IDs
    const { data, error } = await supabase
      .from('workspaces')
      .select('*')
      .in('id', Array.from(wsIds));

    if (error) throw error;
    return data || [];
  }

  async createWorkspace(name: string): Promise<Workspace> {
    if (!supabase) return mockDb.createWorkspace(name);
    const user = await this.getUser();
    if (!user) throw new Error("Unauthenticated");
    
    // Enforce workspace creation limit: must be on Agency plan to create additional workspaces
    const wsList = await this.getWorkspaces();
    const myOwnedWorkspaces = wsList.filter(w => w.owner_id === user.id);
    if (myOwnedWorkspaces.length > 0) {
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
    window.dispatchEvent(new Event('workspace-switched'));
    return data;
  }

  async getActiveWorkspace(): Promise<Workspace | null> {
    if (!supabase) return mockDb.getActiveWorkspace();
    let list = await this.getWorkspaces();
    if (list.length === 0) {
      try {
        const defaultWs = await this.createWorkspace("Personal Workspace");
        list = [defaultWs];
      } catch (err) {
        console.error("Failed to automatically create default workspace:", err);
        return null;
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
    if (!supabase) return mockDb.switchWorkspace(workspaceId);
    localStorage.setItem('portaleap_active_workspace_id', workspaceId);
    window.dispatchEvent(new Event('workspace-switched'));
  }

  async getWorkspaceMembers(workspaceId: string): Promise<WorkspaceMember[]> {
    if (!supabase) return mockDb.getWorkspaceMembers(workspaceId);
    const { data, error } = await supabase.from('workspace_members').select('*').eq('workspace_id', workspaceId);
    if (error) throw error;
    return data || [];
  }

  async addWorkspaceMember(workspaceId: string, email: string, role: string): Promise<WorkspaceMember> {
    if (!supabase) {
      const res = await mockDb.addWorkspaceMember(workspaceId, email, role as any);
      return res;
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
    if (!supabase) return mockDb.deleteWorkspaceMember(workspaceId, memberId);
    const { error } = await supabase.from('workspace_members').delete().eq('workspace_id', workspaceId).eq('id', memberId);
    if (error) throw error;
  }

  async getWorkspaceSubscription(workspaceId: string): Promise<WorkspaceSubscription> {
    if (!supabase) return mockDb.getWorkspaceSubscription(workspaceId);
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

  // UPI Approval queue
  async submitSubscriptionRequest(workspaceId: string, plan: 'Starter' | 'Agency', billingCycle: 'Monthly' | 'Yearly', paymentMethod: 'UPI', transactionId: string, payerName?: string): Promise<SubscriptionRequest> {
    if (!supabase) return mockDb.submitSubscriptionRequest(workspaceId, plan, billingCycle, paymentMethod, transactionId, payerName);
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
    if (!supabase) return mockDb.getPendingSubscriptionRequests();
    const { data, error } = await supabase.from('subscription_requests').select('*').eq('status', 'Pending');
    if (error) throw error;
    return data || [];
  }

  async getMySubscriptionRequests(): Promise<SubscriptionRequest[]> {
    if (!supabase) return mockDb.getMySubscriptionRequests();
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
    if (!supabase) return mockDb.approveSubscriptionRequest(requestId);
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
    if (!supabase) return mockDb.rejectSubscriptionRequest(requestId, reason);
    const { error } = await supabase.from('subscription_requests').update({ status: 'Rejected', rejection_reason: reason }).eq('id', requestId);
    if (error) throw error;
  }

  // Document management (scoped to workspaces)
  async createDocument(userId: string, title = "Untitled Document", file_url?: string): Promise<Document> {
    if (!supabase) return mockDb.createDocument(userId, title, file_url);
    const ws = await this.getActiveWorkspace();
    
    const { data, error } = await supabase.from('documents').insert({
      owner_id: userId, 
      workspace_id: ws?.id,
      title, 
      status: 'Draft', 
      file_url
    }).select().single();
    if (error) throw error;
    return data;
  }

  async uploadPdf(file: File): Promise<string> {
    const token = await this.getAuthToken();
    const user = await this.getUser();
    const plan = user ? await this.getUserPlan(user.id) : 'Free';
    
    try {
      // 1. Get the signed upload URL from the Cloudflare Worker backend
      const response = await fetch(`${BACKEND_URL}/api/upload-pdf`, {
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
      console.warn("Secure backend upload failed, falling back to local URL:", err);
      // Fallback object URL so testing still functions if Node server is temporarily offline
      return URL.createObjectURL(file);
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
      if (!response.ok) throw new Error("Failed to get signed URL");
      const data = await response.json();
      return data.signedUrl;
    } catch (err) {
      console.warn("Failed to get signed URL from backend, using raw path:", err);
      return filePath;
    }
  }

  async getDocuments(): Promise<Document[]> {
    if (!supabase) return mockDb.getDocuments();
    const user = await this.getUser();
    if (!user) return [];
    
    const ws = await this.getActiveWorkspace();
    if (!ws) return [];
    
    // Fetch documents owned by the active workspace OR orphaned documents owned by the user (workspace_id IS NULL)
    const { data: ownedDocs, error: err1 } = await supabase
      .from('documents')
      .select('*')
      .or(`workspace_id.eq.${ws.id},and(workspace_id.is.null,owner_id.eq.${user.id})`);
      
    if (err1) throw err1;
      
    // Fetch documents where the user is a recipient and document is not a draft
    const { data: recs, error: err2 } = await supabase
      .from('recipients')
      .select('document_id, token')
      .eq('email', user.email);
      
    if (err2) throw err2;
      
    let receivedDocs: Document[] = [];
    if (recs && recs.length > 0) {
      const docIds = recs.map(r => r.document_id);
      const { data: rDocs, error: err3 } = await supabase
        .from('documents')
        .select('*')
        .in('id', docIds)
        .neq('status', 'Draft');
        
      if (err3) throw err3;
      
      if (rDocs) {
        receivedDocs = rDocs.map(d => {
          const recMatch = recs.find(r => r.document_id === d.id);
          return {
            ...d,
            recipient_token: recMatch?.token
          };
        });
      }
    }
    
    const allDocs = [...(ownedDocs || []), ...receivedDocs];
    const uniqueDocs = allDocs.filter((value, index, self) =>
      self.findIndex(t => t.id === value.id) === index
    );
    
    return uniqueDocs.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  async canEditDocument(docOwnerId: string, docId?: string): Promise<boolean> {
    if (!supabase) return mockDb.canEditDocument(docOwnerId, docId);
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
    if (!supabase) return mockDb.getDocument(docId);
    const { data, error } = await supabase.from('documents').select('*').eq('id', docId).single();
    if (error) return null;
    return data;
  }

  async updateDocumentStatus(docId: string, status: 'Draft' | 'Sent' | 'Signed'): Promise<void> {
    if (!supabase) return mockDb.updateDocumentStatus(docId, status);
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
    if (!supabase) return mockDb.addTag(documentId, type, x, y, width, height, page, group_id);
    const { data, error } = await supabase.from('tags').insert({
      document_id: documentId, type, x, y, width, height, page, group_id
    }).select().single();
    if (error) throw error;
    return data;
  }

  async getTags(documentId: string): Promise<Tag[]> {
    if (!supabase) return mockDb.getTags(documentId);
    const { data, error } = await supabase.from('tags').select('*').eq('document_id', documentId);
    if (error) throw error;
    return data || [];
  }

  async clearTags(documentId: string): Promise<void> {
    if (!supabase) return mockDb.clearTags(documentId);
    await supabase.from('tags').delete().eq('document_id', documentId);
  }

  async addRecipient(documentId: string, email: string, group_id?: string): Promise<Recipient> {
    if (!supabase) return mockDb.addRecipient(documentId, email, group_id);
    const { data, error } = await supabase.from('recipients').insert({
      document_id: documentId, email, group_id
    }).select().single();
    if (error) throw error;
    return data;
  }

  async getRecipientByToken(token: string): Promise<Recipient | null> {
    if (!supabase) return mockDb.getRecipientByToken(token);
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
    if (!supabase) return mockDb.getRecipients(documentId);
    const { data, error } = await supabase.from('recipients').select('*').eq('document_id', documentId);
    if (error) return [];
    return data || [];
  }

  async saveResponses(tagResponses: { tag_id: string; value: string }[]): Promise<void> {
    if (!supabase) return mockDb.saveResponses(tagResponses);
    await supabase.from('responses').insert(tagResponses);
  }

  async submitSigning(docId: string, token: string, tagResponses: { tag_id: string; value: string }[]): Promise<void> {
    if (!supabase) {
      await mockDb.saveResponses(tagResponses);
      await mockDb.updateDocumentStatus(docId, 'Signed');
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
    if (!supabase) return mockDb.getResponses(documentId);
    const { data: tags } = await supabase.from('tags').select('id').eq('document_id', documentId);
    if (!tags || tags.length === 0) return [];
    const tagIds = tags.map(t => t.id);
    const { data, error } = await supabase.from('responses').select('*').in('tag_id', tagIds);
    if (error) throw error;
    return data || [];
  }

  async deleteDocument(docId: string): Promise<void> {
    if (!supabase) return mockDb.deleteDocument(docId);
    await supabase.from('documents').delete().eq('id', docId);
    await this.clearTags(docId);
    await supabase.from('recipients').delete().eq('document_id', docId);
  }

  async getTemplates(): Promise<Template[]> {
    if (!supabase) return mockDb.getTemplates();
    try {
      const ws = await this.getActiveWorkspace();
      const { data, error } = await supabase
        .from('templates')
        .select('*')
        .or(`workspace_id.is.null,workspace_id.eq.${ws?.id}`)
        .order('name');
      if (error) throw error;
      if (!data || data.length === 0) {
        return mockDb.getTemplates();
      }
      return data;
    } catch (err) {
      console.warn("Supabase templates query failed. Falling back to local templates:", err);
      return mockDb.getTemplates();
    }
  }

  async addTemplate(template: Omit<Template, 'id'>): Promise<Template> {
    if (!supabase) return mockDb.addTemplate(template);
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
      return mockDb.addTemplate(template);
    }
  }

  async getTeamMembers(): Promise<TeamMember[]> {
    if (!supabase) return mockDb.getTeamMembers();
    try {
      const ws = await this.getActiveWorkspace();
      if (!ws) return [];
      const { data, error } = await supabase
        .from('workspace_members')
        .select('*')
        .eq('workspace_id', ws.id)
        .order('email');
      if (error) throw error;
      if (!data || data.length === 0) {
        return mockDb.getTeamMembers();
      }
      return data.map((m: any) => ({
        id: m.id,
        name: m.email.split('@')[0],
        email: m.email,
        role: m.role,
        status: m.status
      }));
    } catch (err) {
      console.warn("Supabase team members query failed. Falling back to local roster:", err);
      return mockDb.getTeamMembers();
    }
  }

  async addTeamMember(member: Omit<TeamMember, 'id'>): Promise<TeamMember> {
    if (!supabase) return mockDb.addTeamMember(member);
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
      return mockDb.addTeamMember(member);
    }
  }

  async activateTeamMember(email: string): Promise<void> {
    if (!supabase) {
      await mockDb.activateTeamMember(email);
      return;
    }
    try {
      const { error } = await supabase.from('workspace_members').update({ status: 'Active' }).eq('email', email);
      if (error) throw error;
    } catch (err) {
      console.warn("Supabase activateTeamMember failed. Saving to local:", err);
      await mockDb.activateTeamMember(email);
    }
  }

  async deleteTeamMember(memberId: string): Promise<void> {
    if (!supabase) {
      await mockDb.deleteTeamMember(memberId);
      return;
    }
    try {
      const { error } = await supabase.from('workspace_members').delete().eq('id', memberId);
      if (error) throw error;
    } catch (err) {
      console.warn("Supabase deleteTeamMember failed. Deleting from local:", err);
      await mockDb.deleteTeamMember(memberId);
    }
  }

  async getActivityLogs(): Promise<ActivityLog[]> {
    if (!supabase) return mockDb.getActivityLogs();
    const ws = await this.getActiveWorkspace();
    if (!ws) return [];

    try {
      const { data, error } = await supabase
        .from('activity_logs')
        .select('*')
        .eq('workspace_id', ws.id)
        .order('created_at', { ascending: false });
        
      if (error) throw error;
      
      return (data || []).map(log => ({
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
      if (!raw) return [];
      try {
        const parsed = JSON.parse(raw) as ActivityLog[];
        return parsed.filter(log => log.workspace_id === ws.id);
      } catch {
        return [];
      }
    }
  }

  async addActivityLog(log: Omit<ActivityLog, 'id' | 'time' | 'workspace_id'> & { workspace_id?: string }): Promise<ActivityLog> {
    if (!supabase) return mockDb.addActivityLog(log);
    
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

  async getUserPlan(userId: string): Promise<string> {
    if (!supabase) return mockDb.getUserPlan(userId);
    try {
      // Owner email check: automatically grant 'Agency' plan override for the developer
      const email = await this.getUserEmail(userId);
      if (email === OWNER_EMAIL) {
        return 'Agency';
      }

      // Find workspace owned by user
      const { data: ws, error } = await supabase.from('workspaces').select('id').eq('owner_id', userId).maybeSingle();
      if (error || !ws) {
        return mockDb.getUserPlan(userId);
      }

      const sub = await this.getWorkspaceSubscription(ws.id);
      return sub.plan;
    } catch {
      return mockDb.getUserPlan(userId);
    }
  }

  async getSentDocumentsCount(userId: string): Promise<number> {
    if (!supabase) return mockDb.getSentDocumentsCount(userId);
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
      return mockDb.getSentDocumentsCount(userId);
    }
  }

  async getUserEmail(userId: string): Promise<string> {
    if (!supabase) return mockDb.getUserEmail(userId);
    
    try {
      // Check if the requested user is the currently logged-in user in Supabase auth to avoid database lookup
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (authUser && authUser.id === userId && authUser.email) {
        return authUser.email;
      }

      const mockUser = mockDb['data'].users.find((u: any) => u.id === userId);
      if (mockUser) return mockUser.email;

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
    
    const mockEmail = localStorage.getItem('mock_user_email') || OWNER_EMAIL;
    const activeMockUser = mockDb['data'].users.find((u: any) => u.email === mockEmail);
    if (activeMockUser) {
      const fallbackKey = `portaleap_branding_${activeMockUser.id}`;
      const fallbackRaw = localStorage.getItem(fallbackKey);
      if (fallbackRaw) {
        try {
          const parsedFallback = JSON.parse(fallbackRaw);
          if (parsedFallback.logoUrl || parsedFallback.email) return parsedFallback;
        } catch (err) {}
      }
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
    if (!supabase) return mockDb.changePassword(newPassword);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
  }

  async deleteAccount(userId: string): Promise<void> {
    if (!supabase) return mockDb.deleteAccount(userId);
    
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
    if (!supabase) return mockDb.isUserBanned(email);
    try {
      const { data, error } = await supabase
        .from('banned_users')
        .select('*')
        .eq('email', email.toLowerCase())
        .maybeSingle();
      if (error) {
        console.warn("banned_users query failed, falling back to mockDb:", error);
        return mockDb.isUserBanned(email);
      }
      return !!data;
    } catch {
      return mockDb.isUserBanned(email);
    }
  }

  async banUser(email: string): Promise<void> {
    localStorage.setItem('af_banned', 'true');
    localStorage.setItem('af_banned_email', email);
    
    await mockDb.banUser(email);
    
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
      await mockDb.acceptWorkspaceInvite(workspaceId, inviteEmail, actualEmail, userId);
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
      await mockDb.acceptWorkspaceInvite(workspaceId, inviteEmail, actualEmail, userId);
    }
  }
}

export const db = new SupabaseDatabase();
