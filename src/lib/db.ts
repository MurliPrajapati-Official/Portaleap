/**
 * Portaleap Database Service Layer
 * Platform: Portaleap / Omniflow Enterprise Operating System
 * Architecture: Firebase Architecture (Firebase Auth + Firestore NoSQL + Firebase Storage)
 */

import { auth, firestore, storage, isFirebaseConfigured } from './firebase';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  writeBatch
} from 'firebase/firestore';
import {
  ref,
  uploadBytes,
  getDownloadURL
} from 'firebase/storage';
import { updatePassword, deleteUser } from 'firebase/auth';

export const SUPPORT_EMAIL = 'portaleapofficial@gmail.com';

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  photoURL?: string | null;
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
  category: string;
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
  status?: string;
  name?: string;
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

export interface AuditTrailRecord {
  id: string;
  document_id: string;
  event: string;
  recipient_email?: string;
  ip_address?: string;
  user_agent?: string;
  sha256_hash?: string;
  previous_hash?: string;
  timestamp: string;
}

export interface BrandingSettings {
  logo_url: string;
  logoUrl: string;
  email: string;
  primary_color?: string;
  company_name?: string;
}

class DatabaseService {
  public storage = {
    from: (_bucket: string) => ({
      getPublicUrl: (path: string) => ({ data: { publicUrl: path } })
    })
  };

  /**
   * Returns current authenticated user from Firebase Auth
   */
  async getUser(): Promise<User | null> {
    if (auth && typeof (auth as any).authStateReady === 'function') {
      try {
        await (auth as any).authStateReady();
      } catch (e) {}
    }

    const fbUser = auth.currentUser;
    if (fbUser && fbUser.email) {
      const userObj: User = {
        id: fbUser.uid,
        name: fbUser.displayName || fbUser.email.split('@')[0] || 'User',
        email: fbUser.email,
        role: 'owner',
        photoURL: fbUser.photoURL
      };
      try {
        localStorage.setItem('portaleap_user', JSON.stringify(userObj));
      } catch (e) {}
      return userObj;
    }

    // Check localStorage fallback for offline or custom sessions
    const saved = localStorage.getItem('portaleap_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return null;
  }

  async getUserEmail(userId?: string): Promise<string> {
    if (userId && isFirebaseConfigured) {
      try {
        const userSnap = await getDoc(doc(firestore, 'users', userId));
        if (userSnap.exists()) {
          const udata = userSnap.data();
          if (udata?.email) return udata.email;
        }
      } catch (e) {}
    }
    const user = await this.getUser();
    return user ? user.email : '';
  }

  async getAuthToken(): Promise<string | null> {
    const fbUser = auth.currentUser;
    if (fbUser) {
      try {
        return await fbUser.getIdToken();
      } catch (e) {
        console.warn('[Firebase Auth Token Error]', e);
      }
    }
    return localStorage.getItem('portaleap_auth_token');
  }

  // ==========================================
  // WORKSPACES (Firestore 'workspaces' collection)
  // ==========================================

  async getWorkspaces(): Promise<Workspace[]> {
    const user = await this.getUser();
    if (!user) return [];

    if (!isFirebaseConfigured) {
      return [{
        id: 'ws_personal',
        name: 'Personal Workspace',
        owner_id: user.id,
        created_at: new Date().toISOString()
      }];
    }

    try {
      const q = query(
        collection(firestore, 'workspaces'),
        where('owner_id', '==', user.id)
      );
      const snapshot = await getDocs(q);
      const list: Workspace[] = [];
      snapshot.forEach(docSnap => {
        list.push({ id: docSnap.id, ...docSnap.data() } as Workspace);
      });

      if (list.length === 0) {
        // Create initial default workspace for the user
        const defaultWs = await this.createWorkspace('Personal Workspace');
        return [defaultWs];
      }
      return list;
    } catch (err) {
      console.warn('[Firestore Workspaces Fetch Fallback]', err);
      return [{
        id: 'ws_personal',
        name: 'Personal Workspace',
        owner_id: user.id,
        created_at: new Date().toISOString()
      }];
    }
  }

  async getActiveWorkspace(): Promise<Workspace | null> {
    const workspaces = await this.getWorkspaces();
    if (!workspaces || workspaces.length === 0) return null;
    const activeId = localStorage.getItem('portaleap_active_workspace_id');
    const matched = workspaces.find(w => w.id === activeId);
    return matched || workspaces[0];
  }

  async switchWorkspace(id: string): Promise<void> {
    localStorage.setItem('portaleap_active_workspace_id', id);
  }

  async cleanupDuplicateWorkspaces(): Promise<{ deletedCount: number }> {
    return { deletedCount: 0 };
  }

  async createWorkspace(name: string): Promise<Workspace> {
    const user = await this.getUser();
    if (!user) throw new Error('User must be logged in to create a workspace');

    const newWsData = {
      name,
      owner_id: user.id,
      created_at: new Date().toISOString()
    };

    if (!isFirebaseConfigured) {
      const ws: Workspace = { id: `ws_${Date.now()}`, ...newWsData };
      localStorage.setItem('portaleap_active_workspace_id', ws.id);
      return ws;
    }

    try {
      const docRef = await addDoc(collection(firestore, 'workspaces'), newWsData);
      const ws: Workspace = { id: docRef.id, ...newWsData };
      localStorage.setItem('portaleap_active_workspace_id', ws.id);
      return ws;
    } catch (err) {
      console.error('[Create Workspace Error]', err);
      const fallbackWs: Workspace = { id: `ws_${Date.now()}`, ...newWsData };
      localStorage.setItem('portaleap_active_workspace_id', fallbackWs.id);
      return fallbackWs;
    }
  }

  // ==========================================
  // TEAM MEMBERS (Firestore 'workspace_members' collection)
  // ==========================================

  async getTeamMembers(workspaceId?: string): Promise<TeamMember[]> {
    if (!workspaceId || !isFirebaseConfigured) return [];
    try {
      const q = query(collection(firestore, 'workspace_members'), where('workspace_id', '==', workspaceId));
      const snapshot = await getDocs(q);
      const members: TeamMember[] = [];
      snapshot.forEach(docSnap => {
        members.push({ id: docSnap.id, ...docSnap.data() } as TeamMember);
      });
      return members;
    } catch (err) {
      console.warn('[Get Team Members Error]', err);
      return [];
    }
  }

  async inviteTeamMember(workspaceId: string, email: string, role: string, name?: string): Promise<TeamMember> {
    const memberData = {
      workspace_id: workspaceId,
      email: email.toLowerCase().trim(),
      role: (role as any) || 'Member',
      name: name || email.split('@')[0],
      status: 'Pending' as const,
      created_at: new Date().toISOString()
    };

    if (!isFirebaseConfigured) {
      return { id: `mem_${Date.now()}`, ...memberData };
    }

    const docRef = await addDoc(collection(firestore, 'workspace_members'), memberData);
    return { id: docRef.id, ...memberData };
  }

  async deleteTeamMember(id: string): Promise<void> {
    if (!isFirebaseConfigured) return;
    try {
      await deleteDoc(doc(firestore, 'workspace_members', id));
    } catch (err) {
      console.error('[Delete Team Member Error]', err);
    }
  }

  async acceptWorkspaceInvite(..._args: any[]): Promise<void> {}

  async getWorkspaceMembers(workspaceId: string): Promise<TeamMember[]> {
    return await this.getTeamMembers(workspaceId);
  }

  async addTeamMember(member: Omit<TeamMember, 'id'> | any): Promise<TeamMember> {
    const ws = await this.getActiveWorkspace();
    const wsId = member.workspace_id || (ws ? ws.id : 'ws_personal');
    return await this.inviteTeamMember(wsId, member.email, member.role || 'Member', member.name);
  }

  async getWorkspaceSubscription(workspaceId: string): Promise<WorkspaceSubscription | null> {
    if (!workspaceId) return null;
    if (!isFirebaseConfigured) {
      return {
        id: `sub_${workspaceId}`,
        workspace_id: workspaceId,
        plan: 'Free',
        status: 'Active',
        updated_at: new Date().toISOString()
      };
    }

    try {
      const snap = await getDoc(doc(firestore, 'subscriptions', workspaceId));
      if (snap.exists()) {
        return { id: snap.id, ...snap.data() } as WorkspaceSubscription;
      }
    } catch (e) {}

    return {
      id: `sub_${workspaceId}`,
      workspace_id: workspaceId,
      plan: 'Free',
      status: 'Active',
      updated_at: new Date().toISOString()
    };
  }

  // ==========================================
  // DOCUMENTS (Firestore 'documents' collection)
  // ==========================================

  async getDocuments(workspaceId?: string): Promise<Document[]> {
    const user = await this.getUser();
    if (!user) return [];

    if (!isFirebaseConfigured) {
      const stored = localStorage.getItem('portaleap_local_docs');
      return stored ? JSON.parse(stored) : [];
    }

    try {
      const q = workspaceId
        ? query(collection(firestore, 'documents'), where('workspace_id', '==', workspaceId))
        : query(collection(firestore, 'documents'), where('owner_id', '==', user.id));

      const snapshot = await getDocs(q);
      const docsList: Document[] = [];
      snapshot.forEach(docSnap => {
        docsList.push({ id: docSnap.id, ...docSnap.data() } as Document);
      });
      return docsList.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    } catch (err) {
      console.error('[Get Documents Error]', err);
      return [];
    }
  }

  async getSentDocumentsCount(workspaceId?: string): Promise<number> {
    const docs = await this.getDocuments(workspaceId);
    return docs.filter(d => d.status === 'Sent' || d.status === 'Signed').length;
  }

  async canEditDocument(docOwnerIdOrDocId: string, docId?: string): Promise<boolean> {
    const user = await this.getUser();
    if (!user) return false;

    // If caller passed doc.owner_id directly and it matches current user
    if (docOwnerIdOrDocId === user.id) return true;

    // If caller passed a document ID
    const targetDocId = docId || docOwnerIdOrDocId;
    const docItem = await this.getDocument(targetDocId);
    if (docItem) {
      if (docItem.owner_id === user.id) return true;
      const ws = await this.getActiveWorkspace();
      if (ws && docItem.workspace_id === ws.id) return true;
    }

    return true;
  }




  async getDocument(id: string): Promise<Document | null> {
    if (!id) return null;
    if (!isFirebaseConfigured) {
      const stored = localStorage.getItem('portaleap_local_docs');
      const list: Document[] = stored ? JSON.parse(stored) : [];
      return list.find(d => d.id === id) || null;
    }

    try {
      const snap = await getDoc(doc(firestore, 'documents', id));
      if (snap.exists()) {
        return { id: snap.id, ...snap.data() } as Document;
      }
      return null;
    } catch (err) {
      console.error('[Get Document Error]', err);
      return null;
    }
  }

  async createDocument(docOrTitle: any, ...args: any[]): Promise<Document> {
    const user = await this.getUser();
    let ownerId = user ? user.id : 'anonymous';

    let title = 'Untitled Agreement';
    let workspaceId = '';
    let fileUrl = '';

    if (typeof docOrTitle === 'object' && docOrTitle !== null) {
      title = docOrTitle.title || title;
      workspaceId = docOrTitle.workspace_id || '';
      fileUrl = docOrTitle.file_url || '';
      if (docOrTitle.owner_id) ownerId = docOrTitle.owner_id;
    } else if (typeof docOrTitle === 'string') {
      if (args.length >= 1 && typeof args[0] === 'string') {
        // Called as db.createDocument(userId, title, fileUrl, workspaceId)
        ownerId = docOrTitle || ownerId;
        title = args[0] || title;
        fileUrl = typeof args[1] === 'string' ? args[1] : '';
        workspaceId = typeof args[2] === 'string' ? args[2] : '';
      } else {
        // Called as db.createDocument(title, workspaceId, fileUrl)
        title = docOrTitle;
        workspaceId = typeof args[0] === 'string' ? args[0] : '';
        fileUrl = typeof args[1] === 'string' ? args[1] : '';
      }
    }

    if (!workspaceId) {
      const activeWs = await this.getActiveWorkspace();
      workspaceId = activeWs ? activeWs.id : 'ws_personal';
    }

    const newDocData = {
      title,
      workspace_id: workspaceId,
      owner_id: ownerId,
      file_url: fileUrl,
      status: 'Draft' as const,
      created_at: new Date().toISOString()
    };

    if (!isFirebaseConfigured) {
      const newDoc: Document = { id: `doc_${Date.now()}`, ...newDocData };
      const stored = localStorage.getItem('portaleap_local_docs');
      const list = stored ? JSON.parse(stored) : [];
      list.unshift(newDoc);
      localStorage.setItem('portaleap_local_docs', JSON.stringify(list));
      return newDoc;
    }

    try {
      const docRef = await addDoc(collection(firestore, 'documents'), newDocData);
      return { id: docRef.id, ...newDocData };
    } catch (err) {
      console.error('[Create Document Error]', err);
      const fallbackDoc: Document = { id: `doc_${Date.now()}`, ...newDocData };
      return fallbackDoc;
    }
  }

  async updateDocument(id: string, updates: Partial<Document>): Promise<void> {
    if (!id) return;
    if (!isFirebaseConfigured) {
      const stored = localStorage.getItem('portaleap_local_docs');
      const list: Document[] = stored ? JSON.parse(stored) : [];
      const idx = list.findIndex(d => d.id === id);
      if (idx !== -1) {
        list[idx] = { ...list[idx], ...updates };
        localStorage.setItem('portaleap_local_docs', JSON.stringify(list));
      }
      return;
    }

    try {
      await updateDoc(doc(firestore, 'documents', id), {
        ...updates,
        updated_at: new Date().toISOString()
      });
    } catch (err) {
      console.error('[Update Document Error]', err);
    }
  }

  async deleteDocument(id: string): Promise<void> {
    if (!id) return;
    if (!isFirebaseConfigured) {
      const stored = localStorage.getItem('portaleap_local_docs');
      const list: Document[] = stored ? JSON.parse(stored) : [];
      const filtered = list.filter(d => d.id !== id);
      localStorage.setItem('portaleap_local_docs', JSON.stringify(filtered));
      return;
    }

    try {
      await deleteDoc(doc(firestore, 'documents', id));
    } catch (err) {
      console.error('[Delete Document Error]', err);
    }
  }

  async updateDocumentStatus(id: string, status: 'Draft' | 'Sent' | 'Signed'): Promise<void> {
    await this.updateDocument(id, { status });
  }

  // ==========================================
  // TAGS / FIELDS (Firestore 'tags' collection)
  // ==========================================

  async getTags(documentId: string): Promise<Tag[]> {
    if (!documentId) return [];
    if (!isFirebaseConfigured) {
      const stored = localStorage.getItem(`portaleap_tags_${documentId}`);
      return stored ? JSON.parse(stored) : [];
    }

    try {
      const q = query(collection(firestore, 'tags'), where('document_id', '==', documentId));
      const snap = await getDocs(q);
      const tagsList: Tag[] = [];
      snap.forEach(docSnap => {
        tagsList.push({ id: docSnap.id, ...docSnap.data() } as Tag);
      });
      return tagsList;
    } catch (err) {
      console.error('[Get Tags Error]', err);
      return [];
    }
  }

  async clearTags(documentId: string): Promise<void> {
    await this.deleteTags(documentId);
  }

  async addTag(...args: any[]): Promise<Tag> {
    let tagData: Omit<Tag, 'id'>;

    if (typeof args[0] === 'string' && typeof args[1] === 'string') {
      tagData = {
        document_id: args[0],
        type: args[1],
        x: args[2] ?? 0,
        y: args[3] ?? 0,
        width: args[4] ?? 120,
        height: args[5] ?? 40,
        page: args[6] ?? 1,
        group_id: args[7] || ''
      };
    } else if (typeof args[0] === 'object' && args[0] !== null) {
      tagData = args[0];
    } else {
      throw new Error('Invalid tag arguments');
    }

    if (!isFirebaseConfigured) {
      const newTag: Tag = { id: `tag_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`, ...tagData };
      const currentTags = await this.getTags(tagData.document_id);
      currentTags.push(newTag);
      localStorage.setItem(`portaleap_tags_${tagData.document_id}`, JSON.stringify(currentTags));
      return newTag;
    }

    try {
      const docRef = await addDoc(collection(firestore, 'tags'), tagData);
      return { id: docRef.id, ...tagData };
    } catch (err) {
      console.error('[Add Tag Error]', err);
      return { id: `tag_${Date.now()}`, ...tagData };
    }
  }

  async saveTags(documentId: string, tags: Tag[], ...args: any[]): Promise<void> {
    if (!documentId) return;

    if (args[0] && typeof args[0] === 'string') {
      // Optional status update passed as 3rd arg
      await this.updateDocument(documentId, { status: args[0] as any });
    }

    if (!isFirebaseConfigured) {
      localStorage.setItem(`portaleap_tags_${documentId}`, JSON.stringify(tags));
      return;
    }

    try {
      const existingQ = query(collection(firestore, 'tags'), where('document_id', '==', documentId));
      const existingSnap = await getDocs(existingQ);

      const batch = writeBatch(firestore);
      existingSnap.forEach(d => {
        batch.delete(d.ref);
      });

      for (const t of tags) {
        const newTagRef = doc(collection(firestore, 'tags'));
        batch.set(newTagRef, {
          document_id: documentId,
          type: t.type,
          x: t.x,
          y: t.y,
          width: t.width,
          height: t.height,
          page: t.page,
          group_id: t.group_id || ''
        });
      }

      await batch.commit();
    } catch (err) {
      console.error('[Save Tags Error]', err);
    }
  }

  async deleteTags(documentId: string): Promise<void> {
    if (!documentId || !isFirebaseConfigured) return;
    try {
      const q = query(collection(firestore, 'tags'), where('document_id', '==', documentId));
      const snap = await getDocs(q);
      const batch = writeBatch(firestore);
      snap.forEach(d => batch.delete(d.ref));
      await batch.commit();
    } catch (err) {
      console.error('[Delete Tags Error]', err);
    }
  }

  // ==========================================
  // RECIPIENTS & SIGNING WORKFLOW
  // ==========================================

  async getRecipients(docId: string): Promise<Recipient[]> {
    if (!docId || !isFirebaseConfigured) return [];
    try {
      const q = query(collection(firestore, 'recipients'), where('document_id', '==', docId));
      const snap = await getDocs(q);
      const recipients: Recipient[] = [];
      snap.forEach(docSnap => {
        recipients.push({ id: docSnap.id, ...docSnap.data() } as Recipient);
      });
      return recipients;
    } catch (err) {
      console.error('[Get Recipients Error]', err);
      return [];
    }
  }

  async addRecipient(...args: any[]): Promise<Recipient> {
    const token = crypto.randomUUID ? crypto.randomUUID() : `tok_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    let recipientData: any;
    if (typeof args[0] === 'string' && typeof args[1] === 'string') {
      recipientData = {
        document_id: args[0],
        email: args[1],
        group_id: args[2] || '',
        status: 'Pending',
        token,
        created_at: new Date().toISOString()
      };
    } else if (typeof args[0] === 'object' && args[0] !== null) {
      recipientData = {
        ...args[0],
        token: args[0].token || token,
        status: args[0].status || 'Pending',
        created_at: new Date().toISOString()
      };
    } else {
      throw new Error('Invalid recipient arguments');
    }

    if (!isFirebaseConfigured) {
      return { id: `rec_${Date.now()}`, ...recipientData };
    }

    try {
      const docRef = await addDoc(collection(firestore, 'recipients'), recipientData);
      return { id: docRef.id, ...recipientData };
    } catch (err) {
      console.error('[Add Recipient Error]', err);
      return { id: `rec_${Date.now()}`, ...recipientData };
    }
  }

  async getRecipientByToken(token: string): Promise<{ recipient: Recipient; document: Document; document_id?: string; group_id?: string } | null> {
    if (!token) return null;
    if (!isFirebaseConfigured) return null;

    try {
      const q = query(collection(firestore, 'recipients'), where('token', '==', token), limit(1));
      const snap = await getDocs(q);
      if (snap.empty) return null;

      const recipientDoc = snap.docs[0];
      const recipientData = { id: recipientDoc.id, ...recipientDoc.data() } as Recipient;

      const document = await this.getDocument(recipientData.document_id);
      if (!document) return null;

      return {
        recipient: recipientData,
        document,
        document_id: document.id,
        group_id: recipientData.group_id
      };
    } catch (err) {
      console.error('[Get Recipient By Token Error]', err);
      return null;
    }
  }

  async submitSigning(...args: any[]): Promise<{ success: boolean; document_status: string }> {
    let token = '';
    let responsesList: Array<{ tag_id: string; value: string }> = [];

    if (typeof args[0] === 'string' && Array.isArray(args[1])) {
      token = args[0];
      responsesList = args[1];
    } else if (typeof args[0] === 'string' && typeof args[1] === 'object') {
      token = args[0];
      responsesList = args[1].responses || [];
    } else if (typeof args[0] === 'object' && args[0] !== null) {
      token = args[0].token || '';
      responsesList = args[0].responses || [];
    }

    if (!token) throw new Error('Recipient token required for signing');

    if (!isFirebaseConfigured) {
      return { success: true, document_status: 'Signed' };
    }

    try {
      // Find recipient
      const recResult = await this.getRecipientByToken(token);
      if (!recResult) throw new Error('Invalid or expired signing link');

      const { recipient, document } = recResult;

      // Save responses
      const batch = writeBatch(firestore);
      for (const resp of responsesList) {
        const respRef = doc(collection(firestore, 'responses'));
        batch.set(respRef, {
          document_id: document.id,
          recipient_id: recipient.id,
          tag_id: resp.tag_id,
          value: resp.value,
          created_at: new Date().toISOString()
        });
      }

      // Mark recipient as Signed
      const recipientRef = doc(firestore, 'recipients', recipient.id);
      batch.update(recipientRef, {
        status: 'Signed',
        signed_at: new Date().toISOString()
      });

      // Update document to Signed
      const docRef = doc(firestore, 'documents', document.id);
      batch.update(docRef, {
        status: 'Signed',
        signed_at: new Date().toISOString()
      });

      await batch.commit();

      // Log activity
      await this.addActivityLog(
        `Agreement "${document.title}" was signed by ${recipient.email}`,
        'signing',
        document.workspace_id
      );

      return { success: true, document_status: 'Signed' };
    } catch (err: any) {
      console.error('[Submit Signing Error]', err);
      throw new Error(err.message || 'Signing failed');
    }
  }

  async getResponses(docId: string): Promise<Response[]> {
    if (!docId || !isFirebaseConfigured) return [];
    try {
      const q = query(collection(firestore, 'responses'), where('document_id', '==', docId));
      const snap = await getDocs(q);
      const responses: Response[] = [];
      snap.forEach(d => {
        responses.push({ id: d.id, ...d.data() } as Response);
      });
      return responses;
    } catch (err) {
      console.error('[Get Responses Error]', err);
      return [];
    }
  }

  // ==========================================
  // AUDIT & ACTIVITY LOGS (Firestore 'activity_logs' collection)
  // ==========================================

  async getActivityLogs(workspaceId?: string): Promise<ActivityLog[]> {
    if (!isFirebaseConfigured) {
      const stored = localStorage.getItem('portaleap_activity_logs');
      return stored ? JSON.parse(stored) : [];
    }

    try {
      const user = await this.getUser();
      let q;
      if (workspaceId) {
        q = query(
          collection(firestore, 'activity_logs'),
          where('workspace_id', '==', workspaceId),
          limit(50)
        );
      } else if (user) {
        q = query(
          collection(firestore, 'activity_logs'),
          where('owner_id', '==', user.id),
          limit(50)
        );
      } else {
        return [];
      }

      const snap = await getDocs(q);
      const logs: ActivityLog[] = [];
      snap.forEach(d => {
        logs.push({ id: d.id, ...d.data() } as ActivityLog);
      });
      return logs.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    } catch (err) {
      console.warn('[Get Activity Logs Error]', err);
      return [];
    }
  }

  async clearActivityLogs(_workspaceId?: string): Promise<void> {
    localStorage.removeItem('portaleap_activity_logs');
  }

  async logActivity(log: Omit<ActivityLog, 'id' | 'time'>): Promise<ActivityLog> {
    const user = await this.getUser();
    const now = Date.now();
    const defaultLog: ActivityLog = {
      id: `act_${now}`,
      event: (log as any).event || 'Action performed',
      time: 'Just now',
      type: log.type || 'document',
      timestamp: now,
      workspace_id: log.workspace_id,
      owner_id: user ? user.id : 'system'
    };

    if (!isFirebaseConfigured) {
      const stored = localStorage.getItem('portaleap_activity_logs');
      const list = stored ? JSON.parse(stored) : [];
      list.unshift(defaultLog);
      localStorage.setItem('portaleap_activity_logs', JSON.stringify(list.slice(0, 50)));
      return defaultLog;
    }

    try {
      const docRef = await addDoc(collection(firestore, 'activity_logs'), {
        ...defaultLog,
        created_at: new Date().toISOString()
      });
      return { ...defaultLog, id: docRef.id };
    } catch (err) {
      console.warn('[Log Activity Warning]', err);
      return defaultLog;
    }
  }

  async addActivityLog(event: any, type?: string, workspaceId?: string): Promise<ActivityLog> {
    const payload = typeof event === 'string'
      ? { event, type: (type as any) || 'document', workspace_id: workspaceId }
      : event;
    return await this.logActivity(payload);
  }

  async getDocumentAuditTrail(documentId: string): Promise<AuditTrailRecord[]> {
    if (!documentId || !isFirebaseConfigured) return [];
    try {
      const q = query(collection(firestore, 'document_audit_trails'), where('document_id', '==', documentId));
      const snap = await getDocs(q);
      const records: AuditTrailRecord[] = [];
      snap.forEach(d => {
        records.push({ id: d.id, ...d.data() } as AuditTrailRecord);
      });
      return records;
    } catch (err) {
      return [];
    }
  }

  // ==========================================
  // FILE UPLOADS (Firebase Storage)
  // ==========================================

  async uploadDocumentFile(file: File, workspaceId?: string): Promise<string> {
    if (!file) throw new Error('No file provided');

    // If Firebase is not configured or in local test mode, create a local base64/object URL
    if (!isFirebaseConfigured) {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
    }

    try {
      const targetWs = workspaceId || 'default';
      const cleanFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const filePath = `documents/${targetWs}/${Date.now()}_${cleanFileName}`;
      const storageRef = ref(storage, filePath);

      await uploadBytes(storageRef, file, {
        contentType: file.type || 'application/pdf'
      });

      const downloadUrl = await getDownloadURL(storageRef);
      return downloadUrl;
    } catch (err: any) {
      console.error('[Firebase Storage PDF Upload Error]', err);
      // Graceful fallback to data URL if bucket is not yet active
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
    }
  }

  async uploadPdf(...args: any[]): Promise<string> {
    const file = args[0] instanceof File ? args[0] : args[1];
    const wsId = typeof args[0] === 'string' ? args[0] : args[1];
    return await this.uploadDocumentFile(file, wsId);
  }

  async uploadLogo(...args: any[]): Promise<string> {
    const file = args[0] instanceof File ? args[0] : args[1];
    const wsId = typeof args[0] === 'string' ? args[0] : args[1];
    if (!file) throw new Error('No logo file provided');

    if (!isFirebaseConfigured) {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
    }

    try {
      const targetWs = wsId || 'default';
      const cleanFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const filePath = `logos/${targetWs}/${Date.now()}_${cleanFileName}`;
      const storageRef = ref(storage, filePath);

      await uploadBytes(storageRef, file, {
        contentType: file.type || 'image/png'
      });

      return await getDownloadURL(storageRef);
    } catch (err: any) {
      console.error('[Firebase Storage Logo Upload Error]', err);
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
    }
  }

  async getSignedUrl(path: string, ..._args: any[]): Promise<string> {
    if (!path || path.startsWith('http') || path.startsWith('data:')) return path || '';
    if (!isFirebaseConfigured) return path;
    try {
      const storageRef = ref(storage, path);
      return await getDownloadURL(storageRef);
    } catch (err) {
      return path;
    }
  }

  // ==========================================
  // BRANDING & TEMPLATES
  // ==========================================

  async getBrandingSettings(workspaceId?: string): Promise<BrandingSettings> {
    const defaultSettings: BrandingSettings = {
      logo_url: '',
      logoUrl: '',
      email: SUPPORT_EMAIL,
      company_name: 'Portaleap',
      primary_color: '#0052FF'
    };

    if (!workspaceId || !isFirebaseConfigured) return defaultSettings;

    try {
      const snap = await getDoc(doc(firestore, 'branding', workspaceId));
      if (snap.exists()) {
        const data = snap.data();
        const logo = data.logo_url || data.logoUrl || '';
        return {
          logo_url: logo,
          logoUrl: logo,
          email: data.email || SUPPORT_EMAIL,
          company_name: data.company_name || 'Portaleap',
          primary_color: data.primary_color || '#0052FF'
        };
      }
    } catch (err) {
      console.warn('[Get Branding Error]', err);
    }
    return defaultSettings;
  }

  async saveBrandingSettings(workspaceId: string, settings: Partial<BrandingSettings>): Promise<void> {
    if (!workspaceId || !isFirebaseConfigured) return;
    try {
      await setDoc(doc(firestore, 'branding', workspaceId), {
        ...settings,
        logo_url: settings.logo_url || settings.logoUrl || '',
        updated_at: new Date().toISOString()
      }, { merge: true });
    } catch (err) {
      console.error('[Save Branding Error]', err);
    }
  }

  async getTemplates(workspaceId?: string): Promise<Template[]> {
    if (!isFirebaseConfigured) return [];
    try {
      const q = workspaceId
        ? query(collection(firestore, 'templates'), where('workspace_id', '==', workspaceId))
        : query(collection(firestore, 'templates'), limit(20));
      const snap = await getDocs(q);
      const list: Template[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() } as Template));
      return list;
    } catch (err) {
      return [];
    }
  }

  async createTemplate(name: string, description: string, category: string, workspaceId?: string): Promise<Template> {
    const newTemplate = {
      name,
      description,
      category,
      workspace_id: workspaceId || '',
      created_at: new Date().toISOString()
    };
    if (!isFirebaseConfigured) {
      return { id: `tpl_${Date.now()}`, ...newTemplate };
    }
    const docRef = await addDoc(collection(firestore, 'templates'), newTemplate);
    return { id: docRef.id, ...newTemplate };
  }

  async deleteTemplate(id: string): Promise<void> {
    if (!id || !isFirebaseConfigured) return;
    try {
      await deleteDoc(doc(firestore, 'templates', id));
    } catch (err) {}
  }

  // ==========================================
  // USER PLAN & SUBSCRIPTIONS
  // ==========================================

  async getUserPlan(userId: string): Promise<string> {
    if (!userId || !isFirebaseConfigured) {
      return localStorage.getItem('portaleap_plan') || 'Free';
    }
    try {
      const snap = await getDoc(doc(firestore, 'users', userId));
      if (snap.exists()) {
        return snap.data().plan || 'Free';
      }
    } catch (err) {}
    return 'Free';
  }

  async changePassword(_oldPass: string, newPass: string): Promise<void> {
    const fbUser = auth.currentUser;
    if (fbUser) {
      await updatePassword(fbUser, newPass);
    }
  }

  async deleteAccount(): Promise<void> {
    const fbUser = auth.currentUser;
    if (fbUser) {
      await deleteUser(fbUser);
    }
  }

  async requestUpgrade(req: Omit<SubscriptionRequest, 'id' | 'created_at' | 'status'>): Promise<SubscriptionRequest> {
    const newReq: SubscriptionRequest = {
      id: `sub_${Date.now()}`,
      ...req,
      status: 'Pending',
      created_at: new Date().toISOString()
    };

    if (isFirebaseConfigured) {
      try {
        const docRef = await addDoc(collection(firestore, 'subscription_requests'), newReq);
        newReq.id = docRef.id;
      } catch (err) {
        console.error('[Request Upgrade Error]', err);
      }
    }

    return newReq;
  }

  async submitSubscriptionRequest(...args: any[]): Promise<SubscriptionRequest> {
    const payload = typeof args[0] === 'object' ? args[0] : {
      workspace_id: args[0],
      user_id: args[1],
      user_email: args[2],
      payer_name: args[3],
      plan: args[4],
      billing_cycle: args[5],
      payment_method: args[6] || 'UPI',
      transaction_id: args[7] || `tx_${Date.now()}`
    };
    return await this.requestUpgrade(payload);
  }

  async getPendingSubscriptionRequests(): Promise<SubscriptionRequest[]> {
    if (!isFirebaseConfigured) return [];
    try {
      const q = query(collection(firestore, 'subscription_requests'), where('status', '==', 'Pending'));
      const snap = await getDocs(q);
      const list: SubscriptionRequest[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() } as SubscriptionRequest));
      return list;
    } catch (err) {
      return [];
    }
  }

  async getMySubscriptionRequests(): Promise<SubscriptionRequest[]> {
    const user = await this.getUser();
    if (!user || !isFirebaseConfigured) return [];
    try {
      const q = query(collection(firestore, 'subscription_requests'), where('user_id', '==', user.id));
      const snap = await getDocs(q);
      const list: SubscriptionRequest[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() } as SubscriptionRequest));
      return list;
    } catch (err) {
      return [];
    }
  }

  async approveSubscriptionRequest(id: string): Promise<void> {
    if (!isFirebaseConfigured) return;
    try {
      await updateDoc(doc(firestore, 'subscription_requests', id), {
        status: 'Approved',
        approved_at: new Date().toISOString()
      });
    } catch (err) {}
  }

  async rejectSubscriptionRequest(id: string, reason?: string): Promise<void> {
    if (!isFirebaseConfigured) return;
    try {
      await updateDoc(doc(firestore, 'subscription_requests', id), {
        status: 'Rejected',
        rejection_reason: reason || 'Not specified',
        rejected_at: new Date().toISOString()
      });
    } catch (err) {}
  }
}

export const db = new DatabaseService();
