import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDropzone } from 'react-dropzone';
import { db, User, Document, Template, TeamMember, ActivityLog } from '../lib/db';
import { supabase, OWNER_EMAIL, SUPPORT_EMAIL } from '../lib/supabase';
import { generateSignature } from '../lib/utils';
import { EmailContactModal } from '../components/EmailContactModal';
import { DocumentJourneyModal } from '../components/DocumentJourneyModal';
import { TemplatePreviewModal, TemplatePreviewData } from '../components/TemplatePreviewModal';
import { DocumentCardSkeleton } from '../components/ui/skeleton-loading';
import {
  FileText,
  CheckCircle,
  Clock,
  UploadCloud,
  Layers,
  Users,
  Activity,
  UserPlus,
  Trash2,
  X,
  Palette,
  User as UserIcon,
  Lock,
  Shield,
  Eye,
  EyeOff,
  Menu,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  LogOut,
  CreditCard,
  Plus,
  AlertCircle,
  TrendingUp,
  Star,
  AlertTriangle,
  PenTool,
  Settings,
  Mail,
  Sliders,
  Sun,
  Moon,
  Monitor
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import { jsPDF } from 'jspdf';

// Use exact matching unpkg worker for the installed pdfjs-dist version
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

export default function Dashboard() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const [docs, setDocs] = useState<Document[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [showAppealModal, setShowAppealModal] = useState(false);
  const [selectedAppealReq, setSelectedAppealReq] = useState<any>(null);
  const [showPendingContactModal, setShowPendingContactModal] = useState(false);
  const [selectedPendingReq, setSelectedPendingReq] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'documents' | 'templates' | 'team' | 'activity' | 'branding' | 'approvals' | 'profile' | 'customize'>(
    (tabParam === 'profile' || tabParam === 'branding' || tabParam === 'team' || tabParam === 'activity' || tabParam === 'templates' || tabParam === 'approvals' || tabParam === 'customize')
      ? tabParam as any
      : 'documents'
  );

  // Theme & Customization Preferences
  const [themeMode, setThemeMode] = useState<'dark' | 'light' | 'system'>(() => {
    return (localStorage.getItem('portaleap_theme') as 'dark' | 'light' | 'system') || 'dark';
  });
  const [showTemplatesInDocs, setShowTemplatesInDocs] = useState<boolean>(() => {
    return localStorage.getItem('portaleap_show_templates_in_docs') !== 'false';
  });

  useEffect(() => {
    localStorage.setItem('portaleap_theme', themeMode);
    if (themeMode === 'light') {
      document.documentElement.setAttribute('data-theme', 'light');
    } else if (themeMode === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      const isDarkSystem = window.matchMedia('(prefers-color-scheme: dark)').matches;
      document.documentElement.setAttribute('data-theme', isDarkSystem ? 'dark' : 'light');
    }
  }, [themeMode]);

  useEffect(() => {
    localStorage.setItem('portaleap_show_templates_in_docs', String(showTemplatesInDocs));
  }, [showTemplatesInDocs]);

  // Sidebar collapsible and responsive drawer states
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('portaleap_sidebar_collapsed') === 'true';
  });
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [isWorkspaceDropdownOpen, setIsWorkspaceDropdownOpen] = useState<boolean>(false);

  // Multi-link Modal
  const [multiLinkModal, setMultiLinkModal] = useState<{ show: boolean, links: { name: string, url: string }[] }>({ show: false, links: [] });

  // Document Journey Modal State
  const [selectedDocForJourney, setSelectedDocForJourney] = useState<Document | null>(null);
  const [showJourneyModal, setShowJourneyModal] = useState<boolean>(false);

  // Template Preview Modal State
  const [selectedTemplateForPreview, setSelectedTemplateForPreview] = useState<TemplatePreviewData | null>(null);
  const [showTemplatePreviewModal, setShowTemplatePreviewModal] = useState<boolean>(false);

  // Template Category, Document Filter & Loading States
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [docStatusFilter, setDocStatusFilter] = useState<'All' | 'Draft' | 'Sent' | 'Signed'>('All');
  const [isLoadingDocs, setIsLoadingDocs] = useState<boolean>(true);

  const [alertConfig, setAlertConfig] = useState<{ show: boolean; title: string; message: string; type: 'success' | 'error' | 'warning' | 'info'; onConfirm?: () => void; isConfirm?: boolean } | null>(null);

  const showAlert = (message: string, type: 'success' | 'error' | 'warning' | 'info' = 'info', title = 'Notification') => {
    setAlertConfig({ show: true, title, message, type });
  };

  const showConfirm = (message: string, onConfirm: () => void, title = 'Confirm Action') => {
    setAlertConfig({ show: true, title, message, type: 'warning', isConfirm: true, onConfirm });
  };

  useEffect(() => {
    if (localStorage.getItem('portaleap_force_password_change') === 'true') {
      localStorage.removeItem('portaleap_force_password_change');
      setActiveTab('profile');
      setTimeout(() => {
        showAlert('Please set your new password below.', 'info', 'Password Reset');
      }, 500);
    }
  }, []);


  const toggleSidebar = () => {
    setIsSidebarCollapsed(prev => {
      const next = !prev;
      localStorage.setItem('portaleap_sidebar_collapsed', String(next));
      return next;
    });
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    localStorage.removeItem('portaleap_active_workspace_id');
    navigate('/');
    window.location.reload();
  };

  const getWorkspaceMonogram = (name?: string) => {
    if (!name) return 'WS';
    const words = name.trim().split(/\s+/);
    if (words.length >= 2) {
      return (words[0][0] + words[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  // Workspace states
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [activeWorkspace, setActiveWorkspace] = useState<any>(null);
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const [myRequests, setMyRequests] = useState<any[]>([]);

  // Roster states
  const [templates, setTemplates] = useState<Template[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'Admin' | 'Member' | 'Viewer'>('Member');
  const [inviteStep, setInviteStep] = useState<'form' | 'sent'>('form');
  const [lastInviteData, setLastInviteData] = useState<{
    email: string;
    name: string;
    role: string;
    url: string;
  } | null>(null);

  // Log states
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentPlan, setCurrentPlan] = useState<string>('Free');
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [workspaceSub, setWorkspaceSub] = useState<any>(null);

  // Branding states
  const [brandingLogo, setBrandingLogo] = useState('');
  const [brandingEmail, setBrandingEmail] = useState('');
  const [isBrandingSaving, setIsBrandingSaving] = useState(false);

  // Analytics and Audit Log filters
  const [timeRange, setTimeRange] = useState<'1w' | '1m' | '3m' | '5m'>('1m');
  const [logSearch, setLogSearch] = useState('');
  const [logFilterType, setLogFilterType] = useState<'all' | 'document' | 'signing' | 'invite' | 'template'>('all');
  const [visibleLogsCount, setVisibleLogsCount] = useState<number>(10);

  // Profile settings states
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  // Deletion states
  const [deleteEmailVerification, setDeleteEmailVerification] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Create Workspace Modal states
  const [showCreateWorkspaceModal, setShowCreateWorkspaceModal] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [isCreatingWorkspace, setIsCreatingWorkspace] = useState(false);
  const [createWorkspaceError, setCreateWorkspaceError] = useState<string | null>(null);

  useEffect(() => {
    const isAnyModalOpen = showUpgradeModal || showCreateWorkspaceModal || multiLinkModal.show || (alertConfig && alertConfig.show);
    if (isAnyModalOpen) {
      window.document.body.style.overflow = 'hidden';
    } else {
      window.document.body.style.overflow = '';
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showUpgradeModal) setShowUpgradeModal(false);
        if (showCreateWorkspaceModal) { setShowCreateWorkspaceModal(false); setNewWorkspaceName(''); setCreateWorkspaceError(null); }
        if (multiLinkModal.show) setMultiLinkModal({ show: false, links: [] });
        if (alertConfig?.show) setAlertConfig(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.document.body.style.overflow = '';
    };
  }, [showUpgradeModal, showCreateWorkspaceModal, multiLinkModal.show, alertConfig]);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdatingPassword(true);
    setPasswordError(null);
    setPasswordSuccess(null);

    // Rate-limiting: Check if password was changed in the last 7 days
    const lastChange = localStorage.getItem('last_password_change_timestamp');
    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

    if (lastChange) {
      const timePassed = now - parseInt(lastChange, 10);
      if (timePassed < sevenDaysMs) {
        const remainingMs = sevenDaysMs - timePassed;
        const availableDate = new Date(now + remainingMs).toLocaleDateString();
        setPasswordError(`Security Rate Limit: For your protection, password changes are restricted to once every 7 days. Next change available on ${availableDate}.`);
        setIsUpdatingPassword(false);
        return;
      }
    }

    if (!newPassword || newPassword.length < 6) {
      setPasswordError("Password must be at least 6 characters long.");
      setIsUpdatingPassword(false);
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match.");
      setIsUpdatingPassword(false);
      return;
    }

    try {
      await db.changePassword(newPassword);
      localStorage.setItem('last_password_change_timestamp', now.toString());
      setPasswordSuccess("Password updated successfully!");
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      console.error(err);
      setPasswordError(err.message || "Failed to update password. Please try again.");
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!currentUser) return;
    if (deleteEmailVerification.trim().toLowerCase() !== currentUser.email.toLowerCase()) {
      setDeleteError("Email verification does not match your account email.");
      return;
    }

    showConfirm(
      "CRITICAL WARNING: Are you absolutely certain you want to delete your account? All workspaces, templates, team records, documents, and logs will be permanently deleted! This action is irreversible.",
      async () => {
        setIsDeletingAccount(true);
        setDeleteError(null);
        try {
          await db.deleteAccount(currentUser.id);
          showAlert("Your account and all associated data have been permanently purged. Redirecting you to home page.", "info", "Account Deleted");
          setTimeout(() => {
            handleLogout();
          }, 3000);
        } catch (err: any) {
          console.error(err);
          setDeleteError(err.message || "Failed to purge account data.");
        } finally {
          setIsDeletingAccount(false);
        }
      },
      "Critical Warning"
    );
  };

  const loadData = useCallback(async () => {
    try {
      const user = await db.getUser();
      setCurrentUser(user);
      if (!user) return;

      // Load workspaces
      const wsList = await db.getWorkspaces();
      setWorkspaces(wsList);
      const active = await db.getActiveWorkspace();
      setActiveWorkspace(active);

      if (active) {
        const plan = await db.getUserPlan(user.id);
        setCurrentPlan(plan);

        const subObj = await db.getWorkspaceSubscription(active.id);
        setWorkspaceSub(subObj);

        const settings = await db.getBrandingSettings(user.id);
        setBrandingLogo(settings.logoUrl || '');
        setBrandingEmail(settings.email || '');

        const myReqs = await db.getMySubscriptionRequests();
        setMyRequests(myReqs);
      }
    } catch (err) {
      console.error("Dashboard metadata load error:", err);
    }
  }, []);

  // LocalStorage Cache System Helpers for 0ms Instant Loading
  const getCachedData = useCallback(<T,>(key: string): T | null => {
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : null;
    } catch {
      return null;
    }
  }, []);

  const setCachedData = useCallback((key: string, data: any) => {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch (e) {
      console.warn("Cache write warning:", e);
    }
  }, []);

  // Cache tracking ref to prevent re-fetching already loaded tab data
  const loadedTabsRef = useRef<Set<string>>(new Set());

  // Instant Cache Restoration on workspace load / switch
  useEffect(() => {
    if (!activeWorkspace?.id) return;
    const wsId = activeWorkspace.id;

    // Load instantly from localStorage cache (0ms delay)
    const cachedDocs = getCachedData<Document[]>(`portaleap_cache_docs_${wsId}`);
    if (cachedDocs && cachedDocs.length > 0) {
      setDocs(cachedDocs);
      setIsLoadingDocs(false);
    } else {
      setIsLoadingDocs(true);
    }

    const cachedTemplates = getCachedData<Template[]>(`portaleap_cache_templates_${wsId}`);
    if (cachedTemplates && cachedTemplates.length > 0) {
      setTemplates(cachedTemplates);
    }

    const cachedTeam = getCachedData<TeamMember[]>(`portaleap_cache_team_${wsId}`);
    if (cachedTeam && cachedTeam.length > 0) {
      setTeamMembers(cachedTeam);
    }

    const cachedActivities = getCachedData<ActivityLog[]>(`portaleap_cache_activities_${wsId}`);
    if (cachedActivities !== null && cachedActivities !== undefined) {
      setActivities(cachedActivities);
    }
  }, [activeWorkspace?.id, getCachedData]);

  // Clear tab ref cache on workspace switch
  useEffect(() => {
    loadedTabsRef.current.clear();
  }, [activeWorkspace?.id]);

  // Tab-specific loaders with background sync & localStorage cache persistence
  const loadDocuments = useCallback(async (force = false) => {
    if (!force && loadedTabsRef.current.has('documents') && docs.length > 0) {
      setIsLoadingDocs(false);
      return;
    }
    try {
      if (docs.length === 0) setIsLoadingDocs(true);
      const docsList = await db.getDocuments();
      setDocs(docsList);
      loadedTabsRef.current.add('documents');
      if (activeWorkspace?.id) {
        setCachedData(`portaleap_cache_docs_${activeWorkspace.id}`, docsList);
      }
    } catch (err) {
      console.error("Failed to load documents:", err);
    } finally {
      setIsLoadingDocs(false);
    }
  }, [activeWorkspace?.id, docs.length, setCachedData]);

  const loadTemplates = useCallback(async (force = false) => {
    if (!force && loadedTabsRef.current.has('templates') && templates.length > 0) {
      return;
    }
    try {
      const templatesList = await db.getTemplates();
      setTemplates(templatesList);
      loadedTabsRef.current.add('templates');
      if (activeWorkspace?.id) {
        setCachedData(`portaleap_cache_templates_${activeWorkspace.id}`, templatesList);
      }
    } catch (err) {
      console.error("Failed to load templates:", err);
    }
  }, [activeWorkspace?.id, templates.length, setCachedData]);

  const loadTeamMembers = useCallback(async (force = false) => {
    if (!force && loadedTabsRef.current.has('team') && teamMembers.length > 0) {
      return;
    }
    try {
      const teamList = await db.getTeamMembers();
      setTeamMembers(teamList);
      loadedTabsRef.current.add('team');
      if (activeWorkspace?.id) {
        setCachedData(`portaleap_cache_team_${activeWorkspace.id}`, teamList);
      }
    } catch (err) {
      console.error("Failed to load team roster:", err);
    }
  }, [activeWorkspace?.id, teamMembers.length, setCachedData]);

  const loadActivityLogs = useCallback(async (force = false) => {
    if (!force && loadedTabsRef.current.has('activity')) {
      return;
    }
    try {
      const logsList = await db.getActivityLogs();
      setActivities(logsList);
      loadedTabsRef.current.add('activity');
      if (activeWorkspace?.id) {
        setCachedData(`portaleap_cache_activities_${activeWorkspace.id}`, logsList);
      }
    } catch (err) {
      console.error("Failed to load activity logs:", err);
    }
  }, [activeWorkspace?.id, setCachedData]);

  const handleClearAllLogs = async () => {
    showConfirm("Are you sure you want to clear all activity logs? This action cannot be undone.", async () => {
      try {
        await db.clearActivityLogs();
        setActivities([]);
        loadedTabsRef.current.add('activity');
        if (activeWorkspace?.id) {
          setCachedData(`portaleap_cache_activities_${activeWorkspace.id}`, []);
        }
        showAlert("All activity logs cleared successfully!", "success", "Logs Cleared");
      } catch (err: any) {
        showAlert("Failed to clear activity logs: " + (err.message || String(err)), "error", "Error");
      }
    }, "Clear All Logs");
  };

  // Live Supabase Realtime Listener for Instant Signature Detection & Auto-Sync
  useEffect(() => {
    if (!activeWorkspace?.id) return;
    const wsId = activeWorkspace.id;

    const channel = supabase
      .channel(`realtime-docs-${wsId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'documents' },
        async (payload) => {
          console.log('⚡ Realtime Document Payload:', payload);
          if (payload.eventType === 'UPDATE') {
            const updated = payload.new as Document;
            setDocs(prev => {
              const next = prev.map(d => d.id === updated.id ? { ...d, ...updated } : d);
              setCachedData(`portaleap_cache_docs_${wsId}`, next);
              return next;
            });

            if (updated.status === 'Signed') {
              showAlert(`⚡ LIVE ALERT: Document "${updated.title}" was just electronically signed!`, 'success', 'Signature Detected');
              loadActivityLogs(true);
            }
          } else if (payload.eventType === 'INSERT') {
            const newDoc = payload.new as Document;
            setDocs(prev => {
              const next = [newDoc, ...prev.filter(d => d.id !== newDoc.id)];
              setCachedData(`portaleap_cache_docs_${wsId}`, next);
              return next;
            });
          } else if (payload.eventType === 'DELETE') {
            const deletedId = (payload.old as any).id;
            setDocs(prev => {
              const next = prev.filter(d => d.id !== deletedId);
              setCachedData(`portaleap_cache_docs_${wsId}`, next);
              return next;
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeWorkspace?.id, setCachedData, loadActivityLogs]);

  const loadPendingRequests = useCallback(async () => {
    try {
      if (currentUser?.email === OWNER_EMAIL) {
        const reqs = await db.getPendingSubscriptionRequests();
        setPendingRequests(reqs);
      }
    } catch (err) {
      console.error("Failed to load manual approvals:", err);
    }
  }, [currentUser]);

  // Load active tab data on demand with background sync
  useEffect(() => {
    if (!activeWorkspace) return;
    if (activeTab === 'documents') {
      loadDocuments();
    } else if (activeTab === 'templates') {
      loadTemplates();
    } else if (activeTab === 'team') {
      loadTeamMembers();
    } else if (activeTab === 'activity') {
      loadActivityLogs();
      loadDocuments(); // Needed for analytics metrics
    } else if (activeTab === 'approvals') {
      loadPendingRequests();
    }
  }, [activeTab, activeWorkspace, loadDocuments, loadTemplates, loadTeamMembers, loadActivityLogs, loadPendingRequests]);

  useEffect(() => {
    loadData();

    const handleSwitch = () => {
      loadedTabsRef.current.clear();
      loadData();
    };

    window.addEventListener('workspace-switched', handleSwitch);
    window.addEventListener('plan-updated', handleSwitch);

    return () => {
      window.removeEventListener('workspace-switched', handleSwitch);
      window.removeEventListener('plan-updated', handleSwitch);
    };
  }, [loadData]);

  // Smart & silent background polling:
  // Only polls if there are active sent documents awaiting recipient signatures
  // and only updates state if document statuses actually change.
  useEffect(() => {
    const intervalId = setInterval(async () => {
      if (!activeWorkspace) return;

      try {
        // Only poll documents if user is on documents/activity tab AND has documents in 'Sent' status
        const hasSentDocs = docs.some(d => d.status === 'Sent');
        if ((activeTab === 'documents' || activeTab === 'activity') && hasSentDocs) {
          const freshDocs = await db.getDocuments();

          // Check if statuses or doc list changed before setting state
          const hasChanged = freshDocs.length !== docs.length || freshDocs.some((d, idx) => {
            const current = docs[idx];
            return !current || current.id !== d.id || current.status !== d.status;
          });

          if (hasChanged) {
            setDocs(freshDocs);
          }
        }

        const user = await db.getUser();
        if (user) {
          // Only poll subscription requests if there's a pending one
          const hasPendingUpgrade = myRequests.some((r: any) => r.status === 'Pending');
          if (hasPendingUpgrade) {
            const myReqs = await db.getMySubscriptionRequests();
            setMyRequests(myReqs);
          }

          // Only poll approvals queue if we are on approvals tab and current user is owner
          if (activeTab === 'approvals' && user.email === OWNER_EMAIL) {
            const reqs = await db.getPendingSubscriptionRequests();
            setPendingRequests(reqs);
          }
        }
      } catch (err) {
        console.error("Dashboard background polling error:", err);
      }
    }, 10000);

    return () => {
      clearInterval(intervalId);
    };
  }, [activeTab, activeWorkspace, docs, myRequests]);

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab && ['documents', 'templates', 'team', 'activity', 'branding', 'profile', 'approvals'].includes(tab)) {
      setActiveTab(tab as any);
    }
  }, [searchParams]);

  const copySentLink = async (docId: string) => {
    try {
      const recs = await db.getRecipients(docId);
      if (recs && recs.length > 0) {
        const baseUrl = window.location.origin;
        const generatedUrls = [];

        for (const rec of recs) {
          let url = `${baseUrl}/sign?token=${rec.token}`;
          if (currentUser) {
            const plan = await db.getUserPlan(currentUser.id);
            const settings = await db.getBrandingSettings(currentUser.id);
            if (plan !== 'Free') {
              url += `&plan=${plan}`;
              if (settings.email) {
                url += `&email=${encodeURIComponent(settings.email)}`;
              }
              let logoParam = '';
              if (settings.logoUrl) {
                logoParam = settings.logoUrl;
                const bucketUrl = 'storage/v1/object/public/documents/';
                const idx = logoParam.indexOf(bucketUrl);
                if (idx !== -1) {
                  logoParam = logoParam.substring(idx + bucketUrl.length);
                }
                url += `&logo=${encodeURIComponent(logoParam)}`;
              }
              const sig = await generateSignature(rec.token, plan, settings.email || '', logoParam);
              url += `&sig=${sig}`;
            }
          }

          let name = 'Client Link';
          if (rec.email) {
            const match = rec.email.match(/^(.*?)\s*\(/);
            name = match ? match[1].trim() : rec.email;
          }
          generatedUrls.push({ name, url });
        }

        if (generatedUrls.length === 1) {
          await navigator.clipboard.writeText(generatedUrls[0].url);
          // Log event
          const newLog = await db.addActivityLog({
            event: `Signing link generated and copied for Document ID: ${docId}`,
            type: 'document'
          });
          setActivities(prev => [newLog, ...prev]);
          showAlert("Client signing link copied to clipboard!", "success");
        } else {
          setMultiLinkModal({ show: true, links: generatedUrls });
        }
      } else {
        showAlert("No recipient found for this document.", "error");
      }
    } catch (err) {
      console.error(err);
      showAlert("Failed to copy signing link.", "error");
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    showConfirm("Are you sure you want to delete this document permanently?", async () => {
      try {
        await db.deleteDocument(docId);
        setDocs(prev => prev.filter(d => d.id !== docId));
        showAlert("Document deleted successfully from database.", "success");
        const newLog = await db.addActivityLog({
          event: `Draft document deleted from active repository`,
          type: 'document'
        });
        setActivities(prev => [newLog, ...prev]);
      } catch (err: any) {
        console.error("Delete doc error:", err);
        showAlert(`Could not delete document: ${err.message || "Database error"}`, "error");
      }
    }, "Delete Document");
  };

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const user = await db.getUser();
      if (!user) {
        showAlert("Please log in first", "error");
        setIsUploading(false);
        return;
      }

      // Client-side extension check
      const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
      if (ext !== '.pdf') {
        showAlert("Invalid file type. Only PDF files are allowed.", "error");
        setIsUploading(false);
        return;
      }

      // Client-side file size verification based on subscription plan
      const plan = await db.getUserPlan(user.id);
      const maxAllowedSize = plan === 'Free' ? 10 * 1024 * 1024 : 50 * 1024 * 1024;
      if (file.size > maxAllowedSize) {
        showAlert(`File size exceeds limit. Max allowed for the ${plan} plan is ${maxAllowedSize / (1024 * 1024)}MB.`, "error");
        setIsUploading(false);
        return;
      }

      // PDF page limit verification based on subscription plan
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const numPages = pdf.numPages;
      const maxPages = plan === 'Free' ? 10 : 20;

      if (numPages > maxPages) {
        showAlert(`Page limit exceeded. Max allowed pages for the ${plan} plan is ${maxPages}. This document has ${numPages} pages.`, "error");
        setIsUploading(false);
        return;
      }

      const fileUrl = await db.uploadPdf(file);
      const doc = await db.createDocument(user.id, file.name.replace('.pdf', ''), fileUrl);
      await db.updateDocument(doc.id, { file_url: fileUrl });
      doc.file_url = fileUrl;
      setDocs(prev => [...prev, doc]);

      // Update activity logs
      const newLog = await db.addActivityLog({
        event: `New document "${doc.title}" uploaded to active workspace`,
        type: 'document'
      });
      setActivities(prev => [newLog, ...prev]);

      navigate(`/builder/${doc.id}`);
    } catch (err: any) {
      console.error(err);
      showAlert(`Failed to upload document: ${err.message || String(err)}`, "error");
    } finally {
      setIsUploading(false);
    }
  }, [navigate]);

  const [isCreatingBlank, setIsCreatingBlank] = useState(false);
  const [creatingTemplateId, setCreatingTemplateId] = useState<string | null>(null);

  const PREBUILT_TEMPLATES = [
    {
      id: 'tmpl-nda',
      name: 'Mutual Non-Disclosure Agreement',
      category: 'Contracts',
      description: 'Standard legal non-disclosure contract protecting confidential business details, technical IP, and trade secrets.',
      icon: Shield,
      clauses: [
        { title: '1. PURPOSE & CONFIDENTIALITY SCOPE', body: 'This Agreement safeguards proprietary business details, commercial secrets, technical specifications, and internal data disclosed for evaluation purposes.' },
        { title: '2. OBLIGATIONS OF RECEIVING PARTY', body: 'The Receiving Party agrees to maintain all Confidential Information in strict confidence and shall refrain from selling, copying, distributing, or disclosing such information.' },
        { title: '3. EXCLUSIONS FROM CONFIDENTIALITY', body: 'Information shall not be deemed confidential if it is already publicly known, lawfully obtained from an independent third party, or independently developed.' },
        { title: '4. TERM & DURATION', body: 'Nondisclosure obligations established under this Agreement shall remain in full effect for three (3) years following execution.' },
        { title: '5. GOVERNING LAW & REMEDIES', body: 'Governed by state and federal commercial laws. The disclosing party reserves the right to seek injunctive relief and legal damages for breach.' }
      ]
    },
    {
      id: 'tmpl-msa',
      name: 'Client Service Agreement',
      category: 'Contracts',
      description: 'Master service retainer agreement establishing deliverables, payment schedules, and IP ownership.',
      icon: FileText,
      clauses: [
        { title: '1. SERVICES & DELIVERABLES', body: 'Service Provider agrees to perform professional services as described in the active Statement of Work with due care, skill, and diligence.' },
        { title: '2. COMPENSATION & BILLING TERMS', body: 'Client agrees to pay all agreed service fees according to the milestone schedule within 14 days of invoice issuance.' },
        { title: '3. INDEPENDENT CONTRACTOR STATUS', body: 'Service Provider acts solely as an independent contractor. Nothing herein creates an employer-employee or joint venture relationship.' },
        { title: '4. INTELLECTUAL PROPERTY RIGHTS', body: 'Upon receipt of full payment, all customized work product, design assets, and code shall belong exclusively to the Client.' },
        { title: '5. TERMINATION & NOTICE', body: 'Either party may terminate this Agreement with thirty (30) days advance written notice upon settlement of unbilled work.' }
      ]
    },
    {
      id: 'tmpl-influencer',
      name: 'Influencer & Brand Partnership',
      category: 'Marketing',
      description: 'Social media endorsement contract defining content deliverables, brand guidelines, FTC disclosure, and payouts.',
      icon: Star,
      clauses: [
        { title: '1. CAMPAIGN DELIVERABLES', body: 'Creator agrees to produce, edit, and publish promotional content across agreed social channels according to schedules outlined in the Campaign Brief.' },
        { title: '2. COMPLIANCE & BRAND SAFETY', body: 'All published content must strictly comply with regulatory FTC disclosure guidelines (#ad/#sponsored) and adhere to brand safety rules.' },
        { title: '3. MEDIA & CONTENT LICENSING', body: 'Creator grants Brand a non-exclusive, worldwide, royalty-free license to re-share and feature promotional content across digital channels for 12 months.' },
        { title: '4. COMPENSATION & MILESTONES', body: 'Brand agrees to disburse campaign fees within fifteen (15) business days following content publication and verified analytics submission.' },
        { title: '5. COMPETITOR EXCLUSIVITY', body: 'Creator agrees not to promote direct competitor brands or services during the active campaign window and for fourteen (14) days thereafter.' }
      ]
    },
    {
      id: 'tmpl-consulting',
      name: 'Strategic Advisory Retainer',
      category: 'Advisory',
      description: 'Executive advisory terms outlining consultation hours, monthly retainer fees, and strategic coaching.',
      icon: TrendingUp,
      clauses: [
        { title: '1. ADVISORY SERVICES SCOPE', body: 'Consultant agrees to provide strategic advisory services, executive coaching, and operational guidance to the Client leadership team.' },
        { title: '2. RETAINER FEE & SCHEDULE', body: 'Client shall pay a recurring monthly retainer fee on or before the first day of each billing cycle. Retainer hours do not roll over.' },
        { title: '3. CONSULTANT AVAILABILITY', body: 'Consultant agrees to reserve up to 20 dedicated hours per month for strategy sessions, emergency calls, and written reviews.' },
        { title: '4. PROPRIETARY FRAMEWORKS', body: 'All proprietary strategies and frameworks created specifically for the Client shall become Client property upon invoice settlement.' },
        { title: '5. CANCELLATION NOTICE', body: 'This retainer agreement may be canceled by either party with 14 calendar days written notice prior to the next billing cycle.' }
      ]
    },
    {
      id: 'tmpl-employment',
      name: 'Employment Offer Letter',
      category: 'HR',
      description: 'Full-time executive employment offer detailing job role, base salary, equity vesting, benefits, and company code.',
      icon: Users,
      clauses: [
        { title: '1. POSITION & DUTIES', body: 'Employer offers full-time employment for the specified role. Employee agrees to perform assigned duties diligently and observe company policies.' },
        { title: '2. SALARY & BENEFIT PACKAGE', body: 'Employee shall receive base compensation paid on standard payroll dates, alongside eligibility for health plans and paid time off.' },
        { title: '3. PROPRIETARY INVENTIONS', body: 'Employee acknowledges that all intellectual property, work product, and inventions created within employment belong exclusively to Employer.' },
        { title: '4. AT-WILL EMPLOYMENT', body: 'Employment is at-will, meaning either Employee or Employer may terminate the employment relationship with standard written notice.' },
        { title: '5. CONFIDENTIALITY & CONDUCT', body: 'Employee agrees to maintain strict confidentiality regarding company operations, client details, and internal financial metrics.' }
      ]
    },
    {
      id: 'tmpl-contractor',
      name: 'Independent Contractor Agreement',
      category: 'Contracts',
      description: 'Contractor agreement specifying scope of services, milestones, confidentiality, and work product ownership.',
      icon: PenTool,
      clauses: [
        { title: '1. SCOPE OF CONTRACT WORK', body: 'Contractor agrees to perform project milestones and deliver specifications outlined in Exhibit A in a professional manner.' },
        { title: '2. INVOICING & MILESTONE FEES', body: 'Invoices shall be submitted upon milestone completion and paid within 14 business days of receipt.' },
        { title: '3. INTELLECTUAL PROPERTY TRANSFER', body: 'All work product, code, graphics, and documentation vest in the Client immediately upon invoice payment.' },
        { title: '4. NON-SOLICITATION & CONFIDENTIALITY', body: 'Contractor shall not solicit Client staff or disclose proprietary project data during the contract term and for 1 year thereafter.' },
        { title: '5. TERMINATION FOR CONVENIENCE', body: 'Either party may terminate this contract with 7 days written notice, paying for work completed up to notice date.' }
      ]
    }
  ];

  // Creates a pure clean document background PDF (100% white canvas, 0 static background elements)
  const generateCleanCanvasPdf = (templateName: string): File => {
    const docPdf = new jsPDF({
      orientation: 'portrait',
      unit: 'pt',
      format: 'letter'
    });
    // Default 1 blank white page
    const pdfBlob = docPdf.output('blob');
    return new File([pdfBlob], `${templateName.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`, { type: 'application/pdf' });
  };

  const handleCreateFromTemplate = async (templateName: string, templateId?: string, customClauses?: { title: string; body: string }[]) => {
    try {
      if (templateId) setCreatingTemplateId(templateId);
      const user = await db.getUser();
      if (!user) {
        showAlert("Please log in to create documents", "error");
        return;
      }

      // 1. Generate pure clean document background PDF (0% static text/box overlap)
      const pdfFile = generateCleanCanvasPdf(templateName);

      // 2. Upload PDF
      const uploadedUrl = await db.uploadPdf(pdfFile);

      // 3. Create document record
      const docTitle = `${templateName}`;
      const doc = await db.createDocument(user.id, docTitle, uploadedUrl);
      await db.updateDocument(doc.id, { file_url: uploadedUrl });

      // 4. Seed 100% interactive & editable tags for EVERYTHING on the canvas!
      try {
        // Document Header Title Text Tag (100% Editable)
        const headerTitleTag = `text_overlay:${docTitle.toUpperCase()}:18:Helvetica:true:false:false:#0f172a:center`;
        await db.addTag(doc.id, headerTitleTag, 64, 36, 688, 30, 1);

        // Header Line Divider Tag (100% Editable Line Shape Tag)
        await db.addTag(doc.id, 'shape:line:#cbd5e1:2:transparent', 64, 76, 688, 4, 1);

        const matchedTmpl = PREBUILT_TEMPLATES.find(p => p.id === templateId || p.name === templateName);
        const clausesToSeed = (customClauses && customClauses.length > 0)
          ? customClauses
          : (matchedTmpl?.clauses || [
              { title: '1. PURPOSE & AGREEMENT SCOPE', body: `Standard agreement terms governing ${templateName}.` },
              { title: '2. CONFIDENTIALITY & NON-DISCLOSURE', body: 'All proprietary business details remain strictly confidential.' },
              { title: '3. COMPENSATION & PAYMENT TERMS', body: 'Payment terms and invoice schedules agreed by both parties.' },
              { title: '4. INTELLECTUAL PROPERTY RIGHTS', body: 'Deliverables transfer to client upon complete settlement.' },
              { title: '5. GOVERNING LAW & JURISDICTION', body: 'Governed under applicable commercial legal frameworks.' }
            ]);

        let currentY = 100;
        for (let i = 0; i < clausesToSeed.length; i++) {
          const c = clausesToSeed[i];
          // Section Title Tag (100% Editable)
          const titleTagVal = `text_overlay:${c.title}:13:Helvetica:true:false:false:#1e293b:left`;
          await db.addTag(doc.id, titleTagVal, 64, currentY, 688, 24, 1);
          currentY += 28;

          // Section Body Paragraph Tag (100% Editable)
          const bodyTagVal = `text_overlay:${c.body}:11:Helvetica:false:false:false:#475569:left`;
          await db.addTag(doc.id, bodyTagVal, 64, currentY, 688, 54, 1);
          currentY += 64;
        }

        // 100% Editable Signature & Verification Approval Container Box (Square Shape Tag)
        const boxY = Math.max(currentY + 20, 640);
        await db.addTag(doc.id, 'shape:square:#cbd5e1:1:#f8fafc', 64, boxY, 688, 160, 1);

        // Approval Box Header Title Text Tag (100% Editable)
        await db.addTag(doc.id, 'text_overlay:SIGNATURE & VERIFICATION APPROVAL:11:Helvetica:true:false:false:#475569:left', 88, boxY + 16, 500, 22, 1);

        // Signature Field + Line + Label (Perfectly aligned inside editable box)
        await db.addTag(doc.id, 'signature', 88, boxY + 50, 260, 48, 1);
        await db.addTag(doc.id, 'shape:line:#94a3b8:1.5:transparent', 88, boxY + 105, 260, 4, 1);
        await db.addTag(doc.id, 'text_overlay:Authorized Signature:10:Helvetica:false:false:false:#64748b:left', 88, boxY + 116, 260, 20, 1);

        // Date Field + Line + Label (Perfectly aligned inside editable box)
        await db.addTag(doc.id, 'date', 440, boxY + 50, 260, 48, 1);
        await db.addTag(doc.id, 'shape:line:#94a3b8:1.5:transparent', 440, boxY + 105, 260, 4, 1);
        await db.addTag(doc.id, 'text_overlay:Date & Verification:10:Helvetica:false:false:false:#64748b:left', 440, boxY + 116, 260, 20, 1);
      } catch (tagErr) {
        console.warn("Failed to seed default editable tags:", tagErr);
      }

      // 5. Log activity & update state
      const newLog = await db.addActivityLog({
        event: `Created new document "${docTitle}" from template`,
        type: 'template'
      });
      setActivities(prev => [newLog, ...prev]);
      setDocs(prev => [doc, ...prev]);

      // 6. Navigate to builder
      navigate(`/builder/${doc.id}`);
    } catch (err: any) {
      console.error(err);
      showAlert(`Failed to create document from template: ${err.message || String(err)}`, "error");
    } finally {
      setCreatingTemplateId(null);
    }
  };

  const handleCreateBlankDocument = async () => {
    try {
      setIsCreatingBlank(true);
      const user = await db.getUser();
      if (!user) {
        showAlert("Please log in to create documents", "error");
        return;
      }

      // Generate a blank PDF with jsPDF
      const docPdf = new jsPDF({
        orientation: 'portrait',
        unit: 'px',
        format: [612, 792] // standard letter size in px at 72dpi
      });
      // 1 blank page is already created by default
      const pdfBlob = docPdf.output('blob');
      const file = new File([pdfBlob], 'Blank Document.pdf', { type: 'application/pdf' });

      const uploadedUrl = await db.uploadPdf(file);
      const docTitle = 'Untitled Blank Document';

      const doc = await db.createDocument(user.id, docTitle);
      await db.updateDocument(doc.id, { file_url: uploadedUrl });

      const newLog = await db.addActivityLog({
        event: `Created new blank document "${docTitle}"`,
        type: 'document'
      });
      setActivities(prev => [newLog, ...prev]);

      navigate(`/builder/${doc.id}`);
    } catch (err: any) {
      console.error(err);
      showAlert(`Failed to create document: ${err.message || String(err)}`, "error");
    } finally {
      setIsCreatingBlank(false);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    maxFiles: 1
  });

  const [isUploadingLogo, setIsUploadingLogo] = useState(false);

  const onLogoDrop = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (!file) return;
    setIsUploadingLogo(true);
    try {
      const url = await db.uploadLogo(file);
      setBrandingLogo(url);
    } catch (err: any) {
      console.error(err);
      showAlert("Failed to upload logo: " + err.message, "error");
    } finally {
      setIsUploadingLogo(false);
    }
  }, []);

  const {
    getRootProps: getLogoRootProps,
    getInputProps: getLogoInputProps,
    isDragActive: isLogoDragActive
  } = useDropzone({
    onDrop: onLogoDrop,
    accept: { 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'] },
    maxFiles: 1
  });

  const getStatusColor = (status: string) => {
    if (status === 'Sent') return 'var(--accent-orange)';
    if (status === 'Signed') return 'var(--accent-green)';
    return 'var(--mute)';
  };

  // Roster Invitation Action
  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentPlan === 'Free') {
      showAlert("You cannot add team members on the Free plan. Please upgrade your subscription.", "error");
      return;
    }

    const currentMemberCount = teamMembers.length;
    const maxMembers = currentPlan === 'Starter' ? 1 : currentPlan === 'Agency' ? 5 : currentPlan === 'Business' ? 10 : 0;

    if (currentMemberCount >= maxMembers) {
      showAlert(`Roster Limit Reached: Your current plan (${currentPlan}) only allows up to ${maxMembers} team member(s). Please upgrade your subscription to add more colleagues.`, "warning");
      return;
    }

    if (!inviteEmail) {
      showAlert("Please fill in email address.", "error");
      return;
    }

    const emailName = inviteEmail.split('@')[0];
    const derivedName = emailName.charAt(0).toUpperCase() + emailName.slice(1);

    const newColleague: Omit<TeamMember, 'id'> = { name: derivedName, email: inviteEmail, role: inviteRole, status: 'Pending' };
    db.addTeamMember(newColleague).then(member => {
      setTeamMembers(prev => [...prev, member]);

      // Generate actual join invitation link
      const baseUrl = window.location.origin;
      const inviteUrl = `${baseUrl}/join?email=${encodeURIComponent(inviteEmail)}&name=${encodeURIComponent(derivedName)}&role=${inviteRole}&ws=${activeWorkspace?.id || ''}`;

      setLastInviteData({
        email: inviteEmail,
        name: derivedName,
        role: inviteRole,
        url: inviteUrl
      });
      setInviteStep('sent');
    });

    // Update Activity timeline
    const newLog = {
      event: `Invitation link generated & sent to team invitee: ${inviteEmail}`,
      type: 'invite' as const,
      workspace_id: activeWorkspace?.id
    };
    db.addActivityLog(newLog).then(log => setActivities(prev => [log, ...prev]));

    // Reset form field
    setInviteEmail('');
  };

  const getPlanLimit = (plan: string): number => {
    if (plan === 'Free') return 5;
    if (plan === 'Starter') return 100;
    return Infinity;
  };

  const limit = getPlanLimit(currentPlan);

  return (
    <div className="dashboard-sidebar-layout">
      {/* Mobile Drawer Backdrop */}
      {isMobileSidebarOpen && (
        <div className="dashboard-sidebar-backdrop" onClick={() => setIsMobileSidebarOpen(false)} />
      )}

      {/* Left Sidebar */}
      <aside className={`dashboard-sidebar ${isSidebarCollapsed ? 'collapsed' : ''} ${isMobileSidebarOpen ? 'mobile-open' : ''}`}>
        {/* Header */}
        <div className="sidebar-header">
          <div className="sidebar-brand brand-glow" style={{ cursor: 'pointer' }} onClick={() => navigate('/')} title="Go to Website Home">
            <img src="/lib/logo.png" alt="Portaleap" className="sidebar-logo-img" />
            <div className="sidebar-avatar-fallback">
              <img src="/lib/logo.png" alt="Favicon" style={{ width: '22px', height: '22px', objectFit: 'contain' }} />
            </div>
          </div>

          <button
            className="sidebar-toggle-btn"
            onClick={toggleSidebar}
            title={isSidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
            aria-label={isSidebarCollapsed ? "Expand dashboard sidebar" : "Collapse dashboard sidebar"}
          >
            {isSidebarCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>

          <button
            className="mobile-sidebar-close-btn"
            onClick={() => setIsMobileSidebarOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Workspace Selector Section */}
        <div className="sidebar-workspace-section" style={{ position: 'relative' }}>
          <div
            className="sidebar-workspace-wrapper hover-lift"
            onClick={() => setIsWorkspaceDropdownOpen(!isWorkspaceDropdownOpen)}
            style={{ padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: 'var(--rounded-md)', border: '1px solid var(--hairline-strong)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '12px' }}
          >
            <div className="sidebar-avatar workspace-avatar" title={`Active Workspace: ${activeWorkspace?.name || ''}`} style={{ background: 'var(--accent-orange)', color: 'black', width: '24px', height: '24px', fontSize: '11px', borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>
              {getWorkspaceMonogram(activeWorkspace?.name)}
            </div>
            <div style={{ flex: 1, overflow: 'hidden' }}>
              <p className="body-sm font-semibold" style={{ color: 'var(--ink)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{activeWorkspace?.name}</p>
            </div>
            <ChevronDown size={14} style={{ color: 'var(--mute)' }} />
          </div>

          {isWorkspaceDropdownOpen && (
            <>
              <div
                style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 99 }}
                onClick={() => setIsWorkspaceDropdownOpen(false)}
              />
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  left: '0',
                  right: '0',
                  marginTop: '8px',
                  background: 'var(--surface-elevated)',
                  border: '1px solid var(--hairline-strong)',
                  borderRadius: '8px',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
                  zIndex: 100,
                  overflow: 'hidden',
                  animation: 'fadeIn 0.2s ease-out'
                }}
              >
                {workspaces.map(w => (
                  <div
                    key={w.id}
                    onClick={async () => {
                      setIsWorkspaceDropdownOpen(false);
                      if (w.id !== activeWorkspace?.id) {
                        await db.switchWorkspace(w.id);
                      }
                    }}
                    style={{
                      padding: '10px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      background: w.id === activeWorkspace?.id ? 'rgba(255, 149, 0, 0.1)' : 'transparent',
                      color: w.id === activeWorkspace?.id ? 'var(--accent-orange)' : 'var(--ink)',
                      borderBottom: '1px solid var(--divider-soft)',
                      transition: 'background 0.2s'
                    }}
                    onMouseEnter={(e) => {
                      if (w.id !== activeWorkspace?.id) e.currentTarget.style.background = 'rgba(255,255,255,0.04)';
                    }}
                    onMouseLeave={(e) => {
                      if (w.id !== activeWorkspace?.id) e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    <span className="body-sm font-medium" style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{w.name}</span>
                    {w.id === activeWorkspace?.id && <Check size={14} />}
                  </div>
                ))}

                {(currentPlan === 'Agency' || currentUser?.email === OWNER_EMAIL) && (
                  <div
                    onClick={() => {
                      setIsWorkspaceDropdownOpen(false);
                      setShowCreateWorkspaceModal(true);
                    }}
                    style={{
                      padding: '10px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      cursor: 'pointer',
                      color: 'var(--accent-blue)',
                      background: 'transparent',
                      transition: 'background 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.04)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <Plus size={14} />
                    <span className="body-sm font-medium">Create Workspace</span>
                  </div>
                )}

                <div
                  onClick={async () => {
                    setIsWorkspaceDropdownOpen(false);
                    try {
                      const res = await db.cleanupDuplicateWorkspaces();
                      const cleanList = await db.getWorkspaces();
                      setWorkspaces(cleanList);
                      if (cleanList.length > 0) {
                        const active = await db.getActiveWorkspace();
                        setActiveWorkspace(active);
                      }
                      showAlert(`Cleanup Complete: Successfully removed ${res.deletedCount} duplicate workspace(s).`, "success");
                    } catch (err: any) {
                      showAlert(`Cleanup error: ${err.message || "Failed to remove duplicate workspaces."}`, "error");
                    }
                  }}
                  style={{
                    padding: '10px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    cursor: 'pointer',
                    color: 'var(--accent-red)',
                    background: 'transparent',
                    transition: 'background 0.2s',
                    borderTop: '1px solid var(--hairline)'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.04)'}
                  onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                >
                  <Trash2 size={14} />
                  <span className="body-sm font-medium">Clean Up Duplicate Workspaces</span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="sidebar-nav">
          <div className="sidebar-nav-group" style={{ marginBottom: '32px' }}>
            <div className="caption mute" style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 600, padding: '0 16px', marginBottom: '8px' }}>Workspace</div>

            <button
              className={`sidebar-nav-item ${activeTab === 'documents' ? 'active' : ''}`}
              onClick={() => { setActiveTab('documents'); setIsMobileSidebarOpen(false); }}
            >
              <FileText size={18} />
              <span className="sidebar-nav-label">Documents</span>
              <span className="sidebar-tooltip">Documents</span>
            </button>

            <button
              className={`sidebar-nav-item ${activeTab === 'templates' ? 'active' : ''}`}
              onClick={() => { setActiveTab('templates'); setIsMobileSidebarOpen(false); }}
            >
              <Layers size={18} />
              <span className="sidebar-nav-label">Templates</span>
              <span className="sidebar-tooltip">Templates</span>
            </button>
          </div>

          <div className="sidebar-nav-group" style={{ marginBottom: '32px' }}>
            <div className="caption mute" style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 600, padding: '0 16px', marginBottom: '8px' }}>Collaboration</div>

            <button
              className={`sidebar-nav-item ${activeTab === 'team' ? 'active' : ''}`}
              onClick={() => { setActiveTab('team'); setIsMobileSidebarOpen(false); }}
            >
              <Users size={18} />
              <span className="sidebar-nav-label">Team Members</span>
              <span className="sidebar-tooltip">Team Members</span>
            </button>

            <button
              className={`sidebar-nav-item ${activeTab === 'activity' ? 'active' : ''}`}
              onClick={() => { setActiveTab('activity'); setIsMobileSidebarOpen(false); }}
            >
              <Activity size={18} />
              <span className="sidebar-nav-label">Activity Logs</span>
              <span className="sidebar-tooltip">Activity Logs</span>
            </button>
          </div>

          <div className="sidebar-nav-group" style={{ marginBottom: '32px' }}>
            <div className="caption mute" style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 600, padding: '0 16px', marginBottom: '8px' }}>Settings</div>

            <button
              className={`sidebar-nav-item ${activeTab === 'branding' ? 'active' : ''}`}
              onClick={() => { setActiveTab('branding'); setIsMobileSidebarOpen(false); }}
            >
              <Palette size={18} />
              <span className="sidebar-nav-label">Branding</span>
              <span className="sidebar-tooltip">Branding</span>
            </button>

            <button
              className={`sidebar-nav-item ${activeTab === 'profile' ? 'active' : ''}`}
              onClick={() => { setActiveTab('profile'); setIsMobileSidebarOpen(false); }}
            >
              <UserIcon size={18} />
              <span className="sidebar-nav-label">Security</span>
              <span className="sidebar-tooltip">Security</span>
            </button>

            <button
              className={`sidebar-nav-item ${activeTab === 'customize' ? 'active' : ''}`}
              onClick={() => { setActiveTab('customize'); setIsMobileSidebarOpen(false); }}
            >
              <Sliders size={18} />
              <span className="sidebar-nav-label">Customize</span>
              <span className="sidebar-tooltip">Customize Theme & Preferences</span>
            </button>

            {currentUser?.email === OWNER_EMAIL && (
              <button
                className={`sidebar-nav-item ${activeTab === 'approvals' ? 'active' : ''}`}
                onClick={() => { setActiveTab('approvals'); setIsMobileSidebarOpen(false); }}
                style={{ color: activeTab === 'approvals' ? 'var(--accent-orange)' : 'var(--accent-orange)', opacity: 0.9 }}
              >
                <Shield size={18} />
                <span className="sidebar-nav-label">
                  UPI Approvals {pendingRequests.length > 0 ? `(${pendingRequests.length})` : ''}
                </span>
                <span className="sidebar-tooltip">UPI Approvals ({pendingRequests.length})</span>
              </button>
            )}
          </div>

          <div className="sidebar-nav-group" style={{ marginBottom: '22px' }}>
            <div className="caption mute" style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 600, padding: '0 16px', marginBottom: '8px' }}>Billing</div>

            <button
              className="sidebar-nav-item"
              onClick={() => {
                if (currentUser?.email !== OWNER_EMAIL && currentPlan === 'Free') {
                  setShowUpgradeModal(true);
                } else {
                  navigate('/#pricing');
                }
              }}
            >
              <CreditCard size={18} style={{ color: 'var(--accent-blue)' }} />
              <span className="sidebar-nav-label">Pricing</span>
              <span className="sidebar-tooltip">Pricing</span>
            </button>
          </div>
        </nav>

        {/* Footer profile card */}
        <div className="sidebar-footer">
          <div className="sidebar-profile-widget" style={{ cursor: 'pointer', position: 'relative', background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: 'var(--rounded-md)', border: '1px solid var(--hairline-strong)', overflow: 'hidden' }}
            onClick={() => { setActiveTab('profile'); setIsMobileSidebarOpen(false); }}>
            <div className="sidebar-avatar" style={{ background: 'linear-gradient(135deg, var(--accent-orange) 0%, #ff5e3a 100%)', color: 'black' }}>
              {currentUser?.email ? currentUser.email.charAt(0).toUpperCase() : 'U'}
            </div>

            <div className="sidebar-profile-info" style={{ flex: 1, minWidth: 0 }}>
              <span className="sidebar-profile-email font-medium" style={{ color: 'var(--ink)' }}>
                {currentUser?.email ? (currentUser.email.split('@')[0].charAt(0).toUpperCase() + currentUser.email.split('@')[0].slice(1)) : 'User'}
              </span>
              <span className="sidebar-profile-tier mute" style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%', background: currentPlan === 'Free' ? 'var(--mute)' : 'var(--accent-orange)' }}></span>
                {currentPlan} Tier
              </span>
            </div>

            <button
              onClick={(e) => { e.stopPropagation(); handleLogout(); }}
              className="button-ghost hover-glow"
              style={{
                padding: 0,
                width: '32px',
                height: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'transparent',
                border: 'none',
                color: 'var(--mute)',
                cursor: 'pointer',
                borderRadius: '50%',
                position: 'relative',
                zIndex: 2
              }}
              title="Log out"
            >
              <LogOut size={16} />
            </button>
            <style>
              {`
                .sidebar-profile-widget { transition: background 0.2s ease; }
                .sidebar-profile-widget:hover { background: rgba(255,255,255,0.06) !important; }
              `}
            </style>
          </div>
        </div>
      </aside>

      {/* Main Workspace Frame */}
      <div className="dashboard-workspace-main">
        {/* Sticky Header Bar */}
        <header className="dashboard-workspace-header">
          <div className="dashboard-header-title">
            <button
              className="mobile-hamburger-btn"
              onClick={() => setIsMobileSidebarOpen(true)}
              aria-label="Open dashboard navigation"
            >
              <Menu size={20} />
            </button>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <h2 className="heading-sm" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '10px', fontSize: '17px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>
                {activeTab === 'documents' && (
                  <span style={{ fontSize: '20px', letterSpacing: '-0.5px' }}>
                    Good {new Date().getHours() < 12 ? 'Morning' : new Date().getHours() < 18 ? 'Afternoon' : 'Evening'}, {currentUser?.email ? (currentUser.email.split('@')[0].charAt(0).toUpperCase() + currentUser.email.split('@')[0].slice(1)) : 'User'}
                  </span>
                )}
                {activeTab === 'team' && <><Users size={18} style={{ color: 'var(--accent-green)', flexShrink: 0 }} /> Team Roster</>}
                {activeTab === 'activity' && <><Activity size={18} style={{ color: 'var(--accent-blue)', flexShrink: 0 }} /> Analytics & Audit Trail</>}
                {activeTab === 'branding' && <><Palette size={18} style={{ color: 'var(--accent-orange)', flexShrink: 0 }} /> Custom White-Labeling</>}
                {activeTab === 'profile' && <><UserIcon size={18} style={{ color: 'var(--mute)', flexShrink: 0 }} /> Profile & Credentials</>}
                {activeTab === 'customize' && <><Sliders size={18} style={{ color: 'var(--accent-blue)', flexShrink: 0 }} /> Theme & Preferences</>}
                {activeTab === 'approvals' && <><Shield size={18} style={{ color: 'var(--accent-red)', flexShrink: 0 }} /> UPI Approvals Queue ({pendingRequests.length})</>}
              </h2>
              {activeTab === 'documents' && (
                <p className="caption mute mt-xs">Manage agreements and uploaded PDFs.</p>
              )}
            </div>
          </div>

          {/* Dynamic document usage progress bar */}
          <div className="dashboard-plan-usage" style={{
            background: 'rgba(255, 255, 255, 0.01)',
            border: '1px solid var(--hairline)',
            borderRadius: 'var(--rounded-md)',
            padding: '8px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            minWidth: '200px'
          }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <span className="caption mute" style={{ fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 600 }}>Plan Usage</span>
                <span className="caption font-semibold" style={{ color: 'var(--ink)', fontSize: '10px' }}>
                  {docs.length}{limit === Infinity ? '' : ` / ${limit}`}
                </span>
              </div>
              {limit !== Infinity ? (
                <div style={{ width: '100%', height: '3px', background: 'rgba(255,255,255,0.06)', borderRadius: '1.5px', overflow: 'hidden' }}>
                  <div style={{
                    width: `${Math.min(100, (docs.length / (limit || 1)) * 100)}%`,
                    height: '100%',
                    background: (docs.length / (limit || 1)) >= 0.9 ? 'var(--accent-red)' : (docs.length / (limit || 1)) >= 0.7 ? 'var(--accent-orange)' : 'var(--accent-blue)',
                    borderRadius: '1.5px'
                  }} />
                </div>
              ) : (
                <span className="caption" style={{ fontSize: '9px', color: 'var(--accent-green)', fontWeight: 600 }}>Unlimited</span>
              )}
            </div>
            <span className="caption" style={{
              background: currentPlan === 'Free' ? 'rgba(255,255,255,0.03)' : currentPlan === 'Starter' ? 'rgba(59, 158, 255, 0.08)' : 'rgba(255, 128, 31, 0.12)',
              color: currentPlan === 'Free' ? 'var(--mute)' : currentPlan === 'Starter' ? 'var(--accent-blue)' : 'var(--accent-orange)',
              border: `1px solid ${currentPlan === 'Free' ? 'var(--hairline)' : currentPlan === 'Starter' ? 'rgba(59, 158, 255, 0.25)' : 'rgba(255, 128, 31, 0.3)'}`,
              padding: '2px 6px',
              borderRadius: 'var(--rounded-sm)',
              fontSize: '9px',
              textTransform: 'uppercase',
              fontWeight: 'bold',
              height: '18px',
              display: 'flex',
              alignItems: 'center'
            }}>
              {currentPlan}
              {(() => {
                if (!workspaceSub || !workspaceSub.expires_at) return '';
                const diff = new Date(workspaceSub.expires_at).getTime() - Date.now();
                const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
                return ` (${days > 0 ? days : 0}d left)`;
              })()}
            </span>
          </div>
        </header>

        {/* Scrollable Viewport Content */}
        <div className="dashboard-scroll-area">
          <div className="dashboard-content-shell">

            {/* Subscription Request Status Banners */}
            {myRequests.map(req => {
              if (req.status === 'Pending') {
                return (
                  <div key={req.id} className="dashboard-status-banner" style={{
                    background: 'rgba(255, 128, 31, 0.04)',
                    border: '1px solid rgba(255, 128, 31, 0.2)',
                    borderRadius: 'var(--rounded-md)',
                    padding: '14px 18px',
                    marginBottom: '24px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    animation: 'fadeIn 0.25s ease-out'
                  }}>
                    <span style={{ fontSize: '18px' }}>⏳</span>
                    <div style={{ flex: 1 }}>
                      <p className="body-sm font-semibold" style={{ margin: 0, color: 'var(--ink)' }}>
                        Subscription Upgrade Request Pending
                      </p>
                      <p className="caption mute" style={{ margin: '2px 0 0', lineHeight: '1.4' }}>
                        Your request to upgrade to the <strong>{req.plan}</strong> tier is currently being verified by the administrator. (UTR/Ref: <code style={{ color: 'var(--accent-orange)' }}>{req.transaction_id}</code>)
                      </p>
                      <button
                        onClick={() => {
                          setSelectedPendingReq(req);
                          setShowPendingContactModal(true);
                        }}
                        className="button-outline"
                        style={{
                          marginTop: '12px',
                          fontSize: '12px',
                          padding: '6px 12px',
                          color: 'var(--ink)',
                          height: 'auto',
                          borderRadius: 'var(--rounded-sm)'
                        }}
                      >
                        Has it been over 24 hours? Contact Support
                      </button>
                    </div>
                  </div>
                );
              }
              if (req.status === 'Rejected') {
                return (
                  <div key={req.id} className="dashboard-status-banner dashboard-status-banner-actions" style={{
                    background: 'rgba(255, 32, 71, 0.04)',
                    border: '1px solid rgba(255, 32, 71, 0.2)',
                    borderRadius: 'var(--rounded-md)',
                    padding: '14px 18px',
                    marginBottom: '24px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '16px',
                    animation: 'fadeIn 0.25s ease-out'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', flex: 1 }}>
                      <span style={{ fontSize: '18px', marginTop: '2px' }}>❌</span>
                      <div style={{ flex: 1 }}>
                        <p className="body-sm font-semibold" style={{ margin: 0, color: 'var(--accent-red)' }}>
                          Subscription Upgrade Request Rejected
                        </p>
                        <p className="caption mute" style={{ margin: '2px 0 0', lineHeight: '1.4' }}>
                          Your request to upgrade to the <strong>{req.plan}</strong> tier was rejected.
                        </p>
                        {req.rejection_reason && (
                          <p className="caption" style={{ margin: '6px 0 0', color: 'var(--ink)', background: 'rgba(255, 32, 71, 0.08)', padding: '6px 10px', borderRadius: 'var(--rounded-xs)', borderLeft: '3px solid var(--accent-red)' }}>
                            <strong>Reason for rejection:</strong> {req.rejection_reason}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setSelectedAppealReq(req);
                        setShowAppealModal(true);
                      }}
                      className="button-outline"
                      style={{
                        height: '38px',
                        fontSize: '11px',
                        padding: '0 10px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        color: 'var(--ink)',
                        borderColor: 'var(--hairline-strong)',
                        background: 'transparent',
                        borderRadius: 'var(--rounded-sm)',
                        flexShrink: 0,
                        cursor: 'pointer'
                      }}
                    >
                      ✉️ Report Mistake
                    </button>
                  </div>
                );
              }
              return null;
            })}

            {/* 1. DOCUMENTS TAB */}
            {activeTab === 'documents' && (
              <div style={{ animation: 'fadeIn 0.25s ease-out' }}>

                {/* A. QUICK STATS (Shifted above drop zone) */}
                <div style={{ padding: '0 var(--xl) var(--lg)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <TrendingUp size={16} style={{ color: 'var(--accent-green)' }} />
                    <h3 className="heading-sm" style={{ margin: 0, fontSize: '15px' }}>Quick Stats</h3>
                    <span className="caption mute" style={{ fontSize: '11px' }}>— Click metric to filter</span>
                  </div>

                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                    {/* Drafts */}
                    <div
                      className={`hover-lift ${docStatusFilter === 'Draft' ? 'border-strong' : ''}`}
                      onClick={() => setDocStatusFilter(docStatusFilter === 'Draft' ? 'All' : 'Draft')}
                      style={{
                        padding: '8px 14px',
                        background: 'var(--surface-card)',
                        border: `1px solid ${docStatusFilter === 'Draft' ? 'var(--accent-blue)' : 'var(--hairline-strong)'}`,
                        borderRadius: '10px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '10px'
                      }}
                    >
                      <PenTool size={16} className="mute" />
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span className="caption mute font-semibold" style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Drafts</span>
                          <span className="body-md font-bold" style={{ fontSize: '14px', color: 'var(--ink)' }}>{docs.filter(d => d.status === 'Draft').length}</span>
                        </div>
                        <span className="caption mute" style={{ fontSize: '10px', display: 'block', lineHeight: '1' }}>In progress</span>
                      </div>
                    </div>

                    {/* Awaiting Signature */}
                    <div
                      className={`hover-lift ${docStatusFilter === 'Sent' ? 'border-strong' : ''}`}
                      onClick={() => setDocStatusFilter(docStatusFilter === 'Sent' ? 'All' : 'Sent')}
                      style={{
                        padding: '8px 14px',
                        background: 'var(--surface-card)',
                        border: `1px solid ${docStatusFilter === 'Sent' ? 'var(--accent-orange)' : 'var(--hairline-strong)'}`,
                        borderRadius: '10px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '10px'
                      }}
                    >
                      <Clock size={16} style={{ color: 'var(--accent-orange)' }} />
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span className="caption mute font-semibold" style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--accent-orange)' }}>Awaiting Signature</span>
                          <span className="body-md font-bold" style={{ fontSize: '14px', color: 'var(--accent-orange)' }}>{docs.filter(d => d.status === 'Sent').length}</span>
                        </div>
                        <span className="caption mute" style={{ fontSize: '10px', display: 'block', lineHeight: '1' }}>Sent to clients</span>
                      </div>
                    </div>

                    {/* Completed */}
                    <div
                      className={`hover-lift ${docStatusFilter === 'Signed' ? 'border-strong' : ''}`}
                      onClick={() => setDocStatusFilter(docStatusFilter === 'Signed' ? 'All' : 'Signed')}
                      style={{
                        padding: '8px 14px',
                        background: 'var(--surface-card)',
                        border: `1px solid ${docStatusFilter === 'Signed' ? 'var(--accent-green)' : 'var(--hairline-strong)'}`,
                        borderRadius: '10px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '10px'
                      }}
                    >
                      <CheckCircle size={16} style={{ color: 'var(--accent-green)' }} />
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span className="caption mute font-semibold" style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--accent-green)' }}>Completed</span>
                          <span className="body-md font-bold" style={{ fontSize: '14px', color: 'var(--accent-green)' }}>{docs.filter(d => d.status === 'Signed').length}</span>
                        </div>
                        <span className="caption mute" style={{ fontSize: '10px', display: 'block', lineHeight: '1' }}>Fully executed</span>
                      </div>
                    </div>

                    {/* Total Documents */}
                    <div
                      className={`hover-lift ${docStatusFilter === 'All' ? 'border-strong' : ''}`}
                      onClick={() => setDocStatusFilter('All')}
                      style={{
                        padding: '8px 14px',
                        background: 'var(--surface-card)',
                        border: `1px solid ${docStatusFilter === 'All' ? 'var(--accent-blue)' : 'var(--hairline-strong)'}`,
                        borderRadius: '10px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '10px'
                      }}
                    >
                      <FileText size={16} className="mute" />
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span className="caption mute font-semibold" style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Documents</span>
                          <span className="body-md font-bold" style={{ fontSize: '14px', color: 'var(--ink)' }}>{docs.length}</span>
                        </div>
                        <span className="caption mute" style={{ fontSize: '10px', display: 'block', lineHeight: '1' }}>Workspace files</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* B. PRIMARY ACTIONS: UPLOAD DOCUMENT & CREATE BLANK DOCUMENT */}
                <div style={{ padding: '0 var(--xl) var(--lg)' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
                    {/* Upload PDF */}
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                        <UploadCloud size={18} style={{ color: 'var(--accent-orange)' }} />
                        <h2 className="heading-sm" style={{ margin: 0, fontSize: '16px' }}>Upload PDF Document</h2>
                      </div>
                      <div {...getRootProps()} className={`card-primary hover-lift ${isDragActive ? 'border-strong' : ''}`} style={{ flex: 1, minHeight: '120px', padding: '20px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                        <input {...getInputProps()} />
                        {isUploading ? (
                          <p className="mute">Uploading PDF...</p>
                        ) : (
                          <>
                            <UploadCloud size={28} className="mute mb-xs bounce-icon" style={{ color: 'var(--accent-orange)' }} />
                            <h3 className="body-md font-medium" style={{ fontSize: '15px', margin: 0 }}>Drop PDF Here or Browse</h3>
                            <p className="caption mute text-center mt-xs" style={{ fontSize: '11px', margin: 0 }}>PDF up to {currentPlan === 'Free' ? '10' : '50'} MB</p>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Create Blank Document */}
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                        <Plus size={18} style={{ color: 'var(--accent-blue)' }} />
                        <h2 className="heading-sm" style={{ margin: 0, fontSize: '16px' }}>Create Blank Document</h2>
                      </div>
                      <div
                        className="doc-card border-soft hover-lift"
                        onClick={!isCreatingBlank ? handleCreateBlankDocument : undefined}
                        style={{
                          flex: 1,
                          padding: '20px',
                          cursor: isCreatingBlank ? 'wait' : 'pointer',
                          opacity: isCreatingBlank ? 0.7 : 1,
                          background: 'var(--surface-card)',
                          border: '1px dashed var(--accent-blue)',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          minHeight: '120px'
                        }}
                      >
                        <div>
                          <h3 className="body-md font-bold" style={{ margin: 0, fontSize: '15px', color: 'var(--accent-blue)' }}>+ Blank Document Canvas</h3>
                          <p className="caption mute mt-xs" style={{ lineHeight: '1.4', margin: 0, fontSize: '12px' }}>Start with a clean canvas and place custom fields from scratch.</p>
                        </div>
                        <button className="button-outline w-full mt-md" style={{ height: '32px', fontSize: '12px', borderColor: 'var(--accent-blue)', color: 'var(--accent-blue)' }}>
                          {isCreatingBlank ? 'Creating...' : '+ Start Blank Document'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* C. RECENT DOCUMENTS (Quick Access) */}
                {(isLoadingDocs || docs.length > 0) && (
                  <div style={{ padding: '0 var(--xl) var(--lg)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Clock size={18} style={{ color: 'var(--accent-blue)' }} />
                        <h3 className="heading-sm" style={{ margin: 0, fontSize: '16px' }}>Recent Documents</h3>
                      </div>
                      {docStatusFilter !== 'All' && (
                        <button className="button-ghost" onClick={() => setDocStatusFilter('All')} style={{ fontSize: '12px', height: '28px', padding: '0 8px' }}>
                          Clear Filter ({docStatusFilter})
                        </button>
                      )}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 360px))', gap: '14px' }}>
                      {isLoadingDocs ? (
                        <>
                          <DocumentCardSkeleton />
                          <DocumentCardSkeleton />
                          <DocumentCardSkeleton />
                        </>
                      ) : (
                        docs.slice(0, 3).map(doc => (
                          <div
                            key={`recent-${doc.id}`}
                            className="doc-card border-soft hover-lift"
                            style={{ padding: '16px', background: 'var(--surface-card)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
                          >
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                                <span className="caption font-medium" style={{ fontSize: '10px', color: getStatusColor(doc.status) }}>{doc.status}</span>
                                <span className="caption mute" style={{ fontSize: '10px' }}>{new Date(doc.created_at).toLocaleDateString()}</span>
                              </div>
                              <h4 className="body-md font-bold" style={{ margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{doc.title}</h4>
                            </div>
                            <div style={{ display: 'flex', gap: '6px', marginTop: '12px' }}>
                              <button className="button-outline w-full" style={{ height: '30px', fontSize: '11px' }} onClick={() => navigate(doc.status === 'Draft' ? `/builder/${doc.id}` : `/view/${doc.id}`)}>
                                Open
                              </button>
                              <button className="button-ghost" style={{ height: '30px', fontSize: '11px', padding: '0 8px' }} onClick={() => { setSelectedDocForJourney(doc); setShowJourneyModal(true); }}>
                                Journey
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* E. CREATE DOCUMENT FROM 100% EDITABLE TEMPLATES */}
                {showTemplatesInDocs && (
                  <div style={{ padding: '0 var(--xl) var(--xl)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <PenTool size={20} style={{ color: 'var(--accent-blue)' }} />
                        <h2 className="heading-sm" style={{ margin: 0, fontSize: '18px' }}>Contract Templates</h2>
                        <span className="caption mute" style={{ marginLeft: '6px' }}>— Clean canvas rendering with 100% editable text overlay tags</span>
                      </div>

                      {/* Category Filter Pills & Close Button */}
                      <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          {['All', 'Popular', 'Contracts', 'HR', 'Marketing', 'Advisory'].map(cat => (
                            <button
                              key={cat}
                              className={`filter-pill ${selectedCategory === cat ? 'active' : ''}`}
                              onClick={() => setSelectedCategory(cat)}
                            >
                              {cat}
                            </button>
                          ))}
                        </div>
                        <button
                          onClick={() => setShowTemplatesInDocs(false)}
                          style={{
                            background: 'rgba(255,255,255,0.05)',
                            border: '1px solid var(--hairline-strong)',
                            borderRadius: '50%',
                            width: '26px',
                            height: '26px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--mute)',
                            cursor: 'pointer',
                            transition: 'all 0.2s',
                            marginLeft: '4px'
                          }}
                          title="Hide Contract Templates section from Documents tab"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 360px))', gap: '16px' }}>
                      {/* Pre-built Templates filtered by category */}
                      {PREBUILT_TEMPLATES.filter(t => {
                        if (selectedCategory === 'All') return true;
                        if (selectedCategory === 'Popular') return ['Mutual Non-Disclosure Agreement', 'Client Service Agreement', 'Employment Offer Letter'].includes(t.name);
                        if (selectedCategory === 'HR') return t.category.includes('HR');
                        return t.category.toLowerCase().includes(selectedCategory.toLowerCase());
                      }).map(tmpl => {
                        const IconComp = tmpl.icon;
                        const isTargetCreating = creatingTemplateId === tmpl.id;
                        return (
                          <div
                            key={tmpl.id}
                            className="doc-card border-soft hover-lift"
                            onClick={() => (!isCreatingBlank && !creatingTemplateId) && handleCreateFromTemplate(tmpl.name, tmpl.id)}
                            style={{
                              padding: '20px',
                              cursor: (isCreatingBlank || creatingTemplateId) ? 'wait' : 'pointer',
                              opacity: (isCreatingBlank || creatingTemplateId) ? 0.7 : 1,
                              background: 'var(--surface-card)',
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                              minHeight: '160px'
                            }}
                          >
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                                <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: 'rgba(255, 255, 255, 0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-green)', flexShrink: 0, border: '1px solid var(--hairline-strong)' }}>
                                  <IconComp size={18} />
                                </div>
                                <div>
                                  <span className="caption font-medium text-uppercase" style={{ color: 'var(--accent-green)', fontSize: '10px', letterSpacing: '0.5px' }}>{tmpl.category}</span>
                                  <h3 className="body-md font-bold" style={{ margin: 0, fontSize: '15px' }}>{tmpl.name}</h3>
                                </div>
                              </div>
                              <p className="caption mute" style={{ lineHeight: '1.45', margin: 0, fontSize: '12px' }}>{tmpl.description}</p>
                            </div>

                            <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                              <button
                                className="button-ghost"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedTemplateForPreview({
                                    id: tmpl.id,
                                    name: tmpl.name,
                                    category: tmpl.category,
                                    description: tmpl.description,
                                    clauses: tmpl.clauses
                                  });
                                  setShowTemplatePreviewModal(true);
                                }}
                                style={{ height: '34px', fontSize: '11px', padding: '0 10px', border: '1px solid var(--hairline-strong)' }}
                              >
                                <Eye size={13} style={{ marginRight: '4px' }} /> Preview & Edit
                              </button>

                              <button
                                className="button-primary w-full"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!isCreatingBlank && !creatingTemplateId) handleCreateFromTemplate(tmpl.name, tmpl.id);
                                }}
                                style={{ height: '34px', fontSize: '12px', background: 'var(--surface-elevated)', color: 'var(--ink)', border: '1px solid var(--hairline-strong)' }}
                              >
                                {isTargetCreating ? 'Generating...' : 'Use Template'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* F. MY DOCUMENTS LIST / FILTERED REPOSITORY */}
                <div style={{ padding: '0 var(--xl) var(--md)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <FileText size={20} style={{ color: 'var(--accent-green)' }} />
                      <h2 className="heading-sm" style={{ margin: 0, fontSize: '18px' }}>
                        {docStatusFilter === 'All' ? 'All Documents' : `${docStatusFilter} Documents`}
                      </h2>
                      <span className="caption mute" style={{ marginLeft: '6px' }}>
                        ({isLoadingDocs ? 'Loading...' : docs.filter(d => docStatusFilter === 'All' || d.status === docStatusFilter).length})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="dashboard-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 360px))', gap: '16px', padding: '0 var(--xl) var(--xl)' }}>
                  {isLoadingDocs ? (
                    <>
                      <DocumentCardSkeleton />
                      <DocumentCardSkeleton />
                      <DocumentCardSkeleton />
                    </>
                  ) : docs.filter(d => docStatusFilter === 'All' || d.status === docStatusFilter).length === 0 ? (
                    <div style={{ gridColumn: '1 / -1', padding: '32px', border: '1px dashed var(--hairline-strong)', borderRadius: 'var(--rounded-lg)', background: 'rgba(255,255,255,0.01)', textAlign: 'center' }}>
                      <h3 className="heading-sm mb-xs" style={{ color: 'var(--accent-orange)' }}>No {docStatusFilter !== 'All' ? docStatusFilter : ''} Documents Found</h3>
                      <p className="caption mute mb-md">Upload a PDF or start a blank document above.</p>
                      <button className="button-primary" onClick={() => handleCreateBlankDocument()} style={{ height: '36px', fontSize: '13px' }}>
                        + Create Blank Document
                      </button>
                    </div>
                  ) : (
                    docs.filter(d => docStatusFilter === 'All' || d.status === docStatusFilter).map(doc => {
                    const isOwner = doc.owner_id === currentUser?.id;
                    return (
                      <div
                        className="doc-card hover-lift"
                        key={doc.id}
                        onClick={() => {
                          if (isOwner) {
                            navigate(doc.status === 'Draft' ? `/builder/${doc.id}` : `/view/${doc.id}`);
                          } else {
                            navigate(doc.status === 'Sent' && doc.recipient_token ? `/sign?token=${doc.recipient_token}` : `/view/${doc.id}`);
                          }
                        }}
                        style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', position: 'relative' }}
                      >
                        <div>
                          <div className="document-card-header">
                            <h3 className="heading-sm" style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '70%' }}>
                              <FileText size={18} style={{ flexShrink: 0 }} /> {doc.title}
                            </h3>
                            <span className="section-eyebrow" style={{ margin: 0, fontSize: '10px', color: getStatusColor(doc.status), borderColor: getStatusColor(doc.status) + '35' }}>
                              {doc.status}
                            </span>
                          </div>
                          <p className="caption mute mt-xs">Created: {new Date(doc.created_at).toLocaleDateString()}</p>
                        </div>

                        <div className="document-card-actions mt-md" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                          <button className="button-outline" style={{ height: '32px', fontSize: '12px' }} onClick={(e) => { e.stopPropagation(); navigate(doc.status === 'Draft' ? `/builder/${doc.id}` : `/view/${doc.id}`); }}>
                            Open
                          </button>
                          {doc.status === 'Sent' && isOwner && (
                            <button className="button-outline" style={{ height: '32px', fontSize: '11px', padding: '0 8px', borderColor: 'var(--accent-orange)', color: 'var(--accent-orange)' }} onClick={(e) => { e.stopPropagation(); copySentLink(doc.id); }}>
                              Copy Link
                            </button>
                          )}
                          <button className="button-ghost" style={{ height: '32px', fontSize: '12px' }} onClick={(e) => { e.stopPropagation(); setSelectedDocForJourney(doc); setShowJourneyModal(true); }}>
                            Audit Journey
                          </button>
                          {isOwner && (
                            <button className="button-ghost" style={{ color: 'var(--accent-red)', padding: '0 8px', height: '32px' }} onClick={(e) => { e.stopPropagation(); handleDeleteDoc(doc.id); }}>
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  }))}
                </div>
              </div>
            )}

            {/* 2. TEMPLATES TAB */}
            {activeTab === 'templates' && (
              <div style={{ padding: '0 var(--xl) var(--xl)', animation: 'fadeIn 0.25s ease-out' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
                  <div>
                    <h2 className="heading-md" style={{ margin: 0, fontSize: '22px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Layers size={22} style={{ color: 'var(--accent-blue)' }} /> Contract & Document Templates
                    </h2>
                    <p className="caption mute mt-xs" style={{ margin: 0 }}>
                      Select any template to instantly generate a draft contract with 100% editable text overlay tags and launch the Builder.
                    </p>
                  </div>
                </div>

                {/* Grid of Templates */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 360px))', gap: '20px' }}>
                  {PREBUILT_TEMPLATES.map(t => {
                    const IconComp = t.icon;
                    const isCreatingThis = creatingTemplateId === t.id;
                    return (
                      <div key={t.id} className="doc-card border-soft hover-lift" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '24px', background: 'var(--surface-card)', minHeight: '200px' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                            <span className="caption font-medium text-uppercase" style={{ color: 'var(--accent-blue)', fontSize: '11px', letterSpacing: '0.5px' }}>{t.category}</span>
                            <div style={{ width: '32px', height: '32px', borderRadius: '6px', background: 'rgba(59, 130, 246, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-blue)' }}>
                              <IconComp size={16} />
                            </div>
                          </div>
                          <h3 className="heading-sm" style={{ fontSize: '18px', margin: 0 }}>{t.name}</h3>
                          <p className="caption mute mt-sm" style={{ lineHeight: '1.5', fontSize: '13px' }}>{t.description}</p>
                        </div>
                        <div style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
                          <button
                            className="button-ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTemplateForPreview({
                                id: t.id,
                                name: t.name,
                                category: t.category,
                                description: t.description,
                                clauses: t.clauses
                              });
                              setShowTemplatePreviewModal(true);
                            }}
                            style={{ height: '38px', fontSize: '12px', padding: '0 12px', border: '1px solid var(--hairline-strong)' }}
                          >
                            <Eye size={14} style={{ marginRight: '4px' }} /> Preview & Edit
                          </button>
                          <button
                            className="button-outline w-full"
                            disabled={Boolean(creatingTemplateId)}
                            onClick={() => handleCreateFromTemplate(t.name, t.id)}
                            style={{ height: '38px', fontSize: '13px', borderColor: 'var(--accent-blue)', color: 'var(--accent-blue)' }}
                          >
                            {isCreatingThis ? 'Generating Contract...' : 'Use Template'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 3. TEAM MEMBERS TAB */}
            {
              activeTab === 'team' && (
                <div className="dashboard-tab-panel">
                  {currentPlan === 'Free' && (
                    <div className="dashboard-upgrade-banner" style={{
                      background: 'rgba(255, 128, 31, 0.03)',
                      border: '1px solid rgba(255, 128, 31, 0.15)',
                      borderRadius: '8px',
                      padding: '16px 20px',
                      marginBottom: '24px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '16px'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <Users size={18} style={{ color: 'var(--accent-orange)' }} />
                        <p className="body-sm mute" style={{ margin: 0 }}>
                          {currentUser?.email === OWNER_EMAIL ? (
                            <>
                              You are currently testing the <strong>Free Tier</strong> as the site Owner. Switch your plan instantly to test other tiers.
                            </>
                          ) : (
                            <>
                              You are currently on the <strong>Free Tier</strong>. Upgrade to <strong>Agency</strong> or <strong>Business</strong> to invite team members and collaborate.
                            </>
                          )}
                        </p>
                      </div>
                      <button
                        className="button-primary"
                        onClick={() => navigate('/#pricing')}
                        style={{
                          height: '30px',
                          fontSize: '12px',
                          padding: '0 12px',
                          background: 'var(--accent-orange)',
                          color: 'black',
                          border: 'none',
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                      >
                        {currentUser?.email === OWNER_EMAIL ? 'Switch Plan (Owner Bypass)' : 'Upgrade Plan'}
                      </button>
                    </div>
                  )}

                  <div className="dashboard-section-toolbar" style={{ marginBottom: showInviteModal ? '16px' : '0' }}>
                    <div>
                      <h3 className="heading-sm">Agency Roster</h3>
                      {currentPlan !== 'Free' && (
                        <p className="caption mute mt-xs">
                          Roster slots utilized: <strong>{teamMembers.length}</strong> of <strong>{currentPlan === 'Starter' ? 1 : currentPlan === 'Agency' ? 5 : 10}</strong> slots on {currentPlan} tier.
                        </p>
                      )}
                    </div>
                    <button
                      className="button-primary"
                      onClick={() => {
                        if (currentPlan === 'Free') {
                          setShowUpgradeModal(true);
                        } else {
                          setShowInviteModal(prev => !prev);
                          setInviteStep('form');
                        }
                      }}
                      style={{
                        height: '34px',
                        fontSize: '13px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        background: currentPlan === 'Free' ? 'rgba(255,255,255,0.05)' : undefined,
                        color: currentPlan === 'Free' ? 'var(--mute)' : undefined,
                        border: currentPlan === 'Free' ? '1px solid var(--hairline)' : undefined,
                        cursor: 'pointer'
                      }}
                    >
                      <UserPlus size={14} /> {showInviteModal ? "Close Panel" : "Invite Colleague"}
                    </button>
                  </div>

                  {showInviteModal && (
                    <div style={{
                      background: 'var(--surface-card)',
                      border: '1px solid var(--hairline-strong)',
                      borderRadius: 'var(--rounded-lg)',
                      padding: '24px',
                      marginBottom: '24px',
                      animation: 'fadeIn 0.25s ease-out'
                    }}>
                      {inviteStep === 'form' ? (
                        <form onSubmit={handleInviteSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '440px' }}>
                          <div>
                            <h4 className="body-md font-semibold" style={{ color: 'var(--ink)', margin: 0 }}>Invite Colleague</h4>
                            <p className="caption mute" style={{ marginTop: '2px' }}>Add members to your team to collaborate on document onboarding flows.</p>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <label htmlFor="invite-email" className="caption mute font-medium">Email Address</label>
                            <input
                              type="email"
                              id="invite-email"
                              className="text-input"
                              placeholder="elena@portaleap.com"
                              value={inviteEmail}
                              onChange={(e) => setInviteEmail(e.target.value)}
                              required
                              style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', height: '38px' }}
                            />
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <label htmlFor="invite-role" className="caption mute font-medium">Roster Role</label>
                            <select
                              id="invite-role"
                              value={inviteRole}
                              onChange={(e) => setInviteRole(e.target.value as any)}
                              className="text-input"
                              style={{ background: 'rgba(10,10,12,0.95)', color: 'var(--ink)', borderColor: 'rgba(255,255,255,0.08)', cursor: 'pointer', height: '38px' }}
                            >
                              <option value="Member">Member (Edit & Send)</option>
                              <option value="Viewer">Viewer (Read-Only Audit)</option>
                              <option value="Admin">Admin (Full Control)</option>
                            </select>
                          </div>

                          <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
                            <button
                              type="submit"
                              className="button-primary"
                              style={{ height: '38px', flex: 1 }}
                            >
                              Send Roster Invitation
                            </button>
                            <button
                              type="button"
                              onClick={() => { setShowInviteModal(false); setInviteStep('form'); }}
                              className="button-ghost"
                              style={{ height: '38px', flex: 1 }}
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      ) : (
                        lastInviteData && (
                          <div style={{ animation: 'fadeIn 0.2s ease-out' }}>
                            <h3 className="heading-sm" style={{ marginBottom: '8px', fontSize: '20px', letterSpacing: '-0.5px', color: 'var(--accent-green)' }}>
                              ✓ Invitation Created & Emailed
                            </h3>
                            <p className="caption mute mb-lg">An invitation email has been simulated and sent. You can also share the direct registration link below.</p>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '20px', maxWidth: '540px' }}>
                              <label htmlFor="direct-invite-link" className="caption mute font-medium">Direct Invite Link</label>
                              <div style={{ display: 'flex', gap: '8px' }}>
                                <input
                                  type="text"
                                  id="direct-invite-link"
                                  readOnly
                                  className="text-input"
                                  value={lastInviteData.url}
                                  style={{ flex: 1, background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', fontSize: '12px', height: '38px' }}
                                />
                                <button
                                  onClick={() => {
                                    navigator.clipboard.writeText(lastInviteData.url);
                                    showAlert("Invitation link copied!", "success", "Copied");
                                  }}
                                  className="button-primary"
                                  style={{ height: '38px', padding: '0 16px', fontSize: '13px' }}
                                >
                                  Copy
                                </button>
                              </div>
                            </div>

                            <div style={{
                              background: 'rgba(255,255,255,0.02)',
                              border: '1px solid var(--hairline-strong)',
                              borderRadius: '8px 8px 0 0',
                              padding: '12px 16px',
                              fontSize: '12px',
                              borderBottom: 'none',
                              maxWidth: '540px'
                            }}>
                              <div style={{ display: 'flex', marginBottom: '4px' }}>
                                <span style={{ color: 'var(--mute)', width: '60px' }}>From:</span>
                                <span style={{ color: 'var(--ink)' }}>portaleapofficial@gmail.com</span>
                              </div>
                              <div style={{ display: 'flex', marginBottom: '4px' }}>
                                <span style={{ color: 'var(--mute)', width: '60px' }}>To:</span>
                                <span style={{ color: 'var(--ink)' }}>{lastInviteData.email}</span>
                              </div>
                              <div style={{ display: 'flex' }}>
                                <span style={{ color: 'var(--mute)', width: '60px' }}>Subject:</span>
                                <span style={{ color: 'var(--ink)', fontWeight: 500 }}>👥 Join Your Team on Portaleap</span>
                              </div>
                            </div>

                            <div style={{
                              background: '#ffffff',
                              color: '#1c1d1f',
                              borderRadius: '0 0 8px 8px',
                              padding: '24px',
                              border: '1px solid #e1e4e6',
                              fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
                              maxWidth: '540px'
                            }}>
                              <div style={{ display: 'flex', alignItems: 'center', marginBottom: '16px' }}>
                                <img src="/lib/logo.png" alt="Portaleap" style={{ maxWidth: '140px', height: 'auto', objectFit: 'contain' }} />
                              </div>
                              <h4 style={{ fontSize: '18px', fontWeight: '700', color: '#111111', margin: '0 0 10px 0' }}>You have been invited!</h4>
                              <p style={{ fontSize: '13px', color: '#505256', lineHeight: '1.5', margin: '0 0 18px 0' }}>
                                Hi {lastInviteData.name}, you have been invited to collaborate as a team member on Portaleap. Click below to register and join your agency roster.
                              </p>
                              <div style={{ margin: '20px 0' }}>
                                <a
                                  href={lastInviteData.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  style={{
                                    backgroundColor: '#000000',
                                    color: '#ffffff',
                                    textDecoration: 'none',
                                    padding: '10px 20px',
                                    borderRadius: '6px',
                                    fontWeight: '600',
                                    fontSize: '13px',
                                    display: 'inline-block',
                                    textAlign: 'center',
                                    width: '100%',
                                    boxSizing: 'border-box'
                                  }}
                                >
                                  Accept Invitation & Join Team
                                </a>
                              </div>
                              <p style={{ color: '#888e90', fontSize: '11px', lineHeight: '1.4', margin: '20px 0 0 0', borderTop: '1px solid #f1f3f5', paddingTop: '12px' }}>
                                If you did not expect this invitation, please contact your administrator.
                              </p>
                            </div>

                            <button
                              className="button-ghost mt-lg"
                              onClick={() => { setShowInviteModal(false); setInviteStep('form'); }}
                              style={{ height: '38px', width: '100%', maxWidth: '540px' }}
                            >
                              Close Preview
                            </button>
                          </div>
                        )
                      )}
                    </div>
                  )}

                  <div className="scrollable-wrapper dashboard-table-scroll" style={{ background: 'var(--surface-card)', borderRadius: 'var(--rounded-lg)', border: '1px solid var(--hairline)', opacity: currentPlan === 'Free' ? 0.65 : 1 }}>
                    <table className="dashboard-data-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid var(--hairline-strong)', background: 'rgba(255,255,255,0.01)' }}>
                          <th style={{ padding: '16px 20px', fontSize: '12px', color: 'var(--mute)', fontWeight: 600 }}>NAME</th>
                          <th style={{ padding: '16px 20px', fontSize: '12px', color: 'var(--mute)', fontWeight: 600 }}>EMAIL</th>
                          <th style={{ padding: '16px 20px', fontSize: '12px', color: 'var(--mute)', fontWeight: 600 }}>ROLE</th>
                          <th style={{ padding: '16px 20px', fontSize: '12px', color: 'var(--mute)', fontWeight: 600 }}>STATUS</th>
                          <th style={{ padding: '16px 20px', fontSize: '12px', color: 'var(--mute)', fontWeight: 600, textAlign: 'right' }}>ACTIONS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {teamMembers.map(member => (
                          <tr key={member.id} style={{ borderBottom: '1px solid var(--divider-soft)', transition: 'background 0.2s' }} className="table-row-hover">
                            <td style={{ padding: '16px 20px', fontSize: '14px', color: 'var(--ink)', fontWeight: 500 }}>{member.name}</td>
                            <td style={{ padding: '16px 20px', fontSize: '14px', color: 'var(--mute)' }}>{member.email}</td>
                            <td style={{ padding: '16px 20px', fontSize: '13px' }}>
                              <span style={{ background: 'rgba(255,255,255,0.04)', padding: '4px 8px', borderRadius: '4px', border: '1px solid var(--hairline)' }}>{member.role}</span>
                            </td>
                            <td style={{ padding: '16px 20px', fontSize: '13px' }}>
                              <span style={{
                                color: member.status === 'Active' ? 'var(--accent-green)' : 'var(--accent-orange)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                fontWeight: 500
                              }}>
                                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: member.status === 'Active' ? 'var(--accent-green)' : 'var(--accent-orange)' }}></span>
                                {member.status}
                              </span>
                            </td>
                            <td style={{ padding: '16px 20px', fontSize: '13px', textAlign: 'right' }}>
                              {member.status === 'Pending' && (
                                <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                                  <button
                                    onClick={async () => {
                                      const baseUrl = window.location.origin;
                                      const inviteUrl = `${baseUrl}/join?email=${encodeURIComponent(member.email)}&name=${encodeURIComponent(member.name)}&role=${member.role}&ws=${activeWorkspace?.id || ''}`;
                                      await navigator.clipboard.writeText(inviteUrl);
                                      showAlert("Invitation link copied to clipboard!", "success", "Link Copied");
                                    }}
                                    className="button-outline"
                                    style={{ height: '38px', fontSize: '11px', padding: '4px 12px' }}
                                  >
                                    Copy Invite Link
                                  </button>
                                  <button
                                    onClick={() => {
                                      showConfirm(`Are you sure you want to cancel the invitation for ${member.email}?`, async () => {
                                        try {
                                          await db.deleteTeamMember(member.id);
                                          setTeamMembers(prev => prev.filter(m => m.id !== member.id));

                                          // Log activity
                                          const newLog = await db.addActivityLog({
                                            event: `Invitation for ${member.email} canceled`,
                                            type: 'invite'
                                          });
                                          setActivities(prev => [newLog, ...prev]);
                                        } catch (err: any) {
                                          showAlert("Failed to cancel invitation: " + err.message, "error", "Error");
                                        }
                                      }, "Cancel Invitation");
                                    }}
                                    className="button-ghost"
                                    style={{ height: '38px', fontSize: '11px', padding: '4px 12px', color: 'var(--accent-red)' }}
                                  >
                                    Cancel Invite
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )
            }

            {/* 4. ACTIVITY LOGS TAB */}
            {
              activeTab === 'activity' && (
                <div className="dashboard-tab-panel">

                  {(currentPlan === 'Free' || currentPlan === 'Starter') ? (
                    <div style={{
                      background: 'rgba(255, 255, 255, 0.02)',
                      border: '1px solid var(--hairline-strong)',
                      borderRadius: '12px',
                      padding: '48px',
                      textAlign: 'center',
                      maxWidth: '560px',
                      margin: '0 auto',
                      position: 'relative',
                      overflow: 'hidden'
                    }}>
                      {/* Lock Background Glow */}
                      <div style={{
                        position: 'absolute',
                        top: '-50px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: '200px',
                        height: '200px',
                        background: 'radial-gradient(circle, rgba(59,158,255,0.1) 0%, rgba(59,158,255,0) 70%)',
                        pointerEvents: 'none'
                      }}></div>

                      <div style={{
                        background: 'rgba(59, 158, 255, 0.1)',
                        border: '1px solid rgba(59, 158, 255, 0.2)',
                        color: 'var(--accent-blue)',
                        width: '56px',
                        height: '56px',
                        borderRadius: '14px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 20px'
                      }}>
                        <Activity size={24} />
                      </div>

                      <h4 className="heading-md" style={{ fontSize: '20px', marginBottom: '8px' }}>Analytics & Audit Trail is Locked</h4>
                      <p className="body-sm mute" style={{ lineHeight: '1.6', marginBottom: '24px' }}>
                        Activity tracking is <strong>active in the background</strong> since day one! Upgrade your account to <strong>Agency</strong> or <strong>Business</strong> to unlock the Google Analytics-style dashboard, view custom time-range metrics, and check the comprehensive contract audit logs.
                      </p>

                      <button
                        onClick={() => navigate('/#pricing')}
                        className="button-primary"
                        style={{
                          padding: '10px 24px',
                          background: 'var(--accent-blue)',
                          color: 'white',
                          fontWeight: 600,
                          boxShadow: '0 0 15px rgba(59,158,255,0.2)',
                          border: 'none',
                          cursor: 'pointer',
                          borderRadius: '6px'
                        }}
                      >
                        {currentUser?.email === OWNER_EMAIL ? 'Switch Plan (Owner Bypass)' : 'Upgrade Now'}
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>

                      {/* Header */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                        <div>
                          <h3 className="heading-sm">Activity Dashboard</h3>
                          <p className="caption mute mt-xs">Monitor document activity, signature performance and workspace events.</p>
                        </div>
                      </div>

                      {/* Calculate Analytics Data */}
                      {(() => {
                        const chartIntervals = (() => {
                          const now = Date.now();
                          let intervals: { label: string; created: number; signed: number; empty: number }[] = [];

                          if (timeRange === '1w') {
                            const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
                            for (let i = 6; i >= 0; i--) {
                              const d = new Date(now - i * 24 * 60 * 60 * 1000);
                              const dayLabel = days[d.getDay()];

                              const actualCreated = docs.filter(doc => {
                                const createdTime = new Date(doc.created_at).getTime();
                                return new Date(createdTime).toDateString() === d.toDateString();
                              });
                              const actualSigned = actualCreated.filter(doc => doc.status === 'Signed').length;
                              const actualCreatedCount = actualCreated.length;

                              intervals.push({
                                label: dayLabel,
                                created: actualCreatedCount,
                                signed: actualSigned,
                                empty: Math.max(0, actualCreatedCount - actualSigned)
                              });
                            }
                          } else if (timeRange === '1m') {
                            for (let i = 4; i >= 0; i--) {
                              const start = now - (i + 1) * 6 * 24 * 60 * 60 * 1000;
                              const end = now - i * 6 * 24 * 60 * 60 * 1000;
                              const label = `Wk ${5 - i}`;

                              const actualCreated = docs.filter(doc => {
                                const t = new Date(doc.created_at).getTime();
                                return t >= start && t < end;
                              });
                              const actualSigned = actualCreated.filter(doc => doc.status === 'Signed').length;

                              intervals.push({
                                label,
                                created: actualCreated.length,
                                signed: actualSigned,
                                empty: Math.max(0, actualCreated.length - actualSigned)
                              });
                            }
                          } else if (timeRange === '3m') {
                            for (let i = 5; i >= 0; i--) {
                              const start = now - (i + 1) * 15 * 24 * 60 * 60 * 1000;
                              const end = now - i * 15 * 24 * 60 * 60 * 1000;
                              const label = `Period ${6 - i}`;

                              const actualCreated = docs.filter(doc => {
                                const t = new Date(doc.created_at).getTime();
                                return t >= start && t < end;
                              });
                              const actualSigned = actualCreated.filter(doc => doc.status === 'Signed').length;

                              intervals.push({
                                label,
                                created: actualCreated.length,
                                signed: actualSigned,
                                empty: Math.max(0, actualCreated.length - actualSigned)
                              });
                            }
                          } else {
                            const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                            for (let i = 4; i >= 0; i--) {
                              const d = new Date();
                              d.setMonth(d.getMonth() - i);
                              const monthLabel = months[d.getMonth()];

                              const actualCreated = docs.filter(doc => {
                                const docDate = new Date(doc.created_at);
                                return docDate.getMonth() === d.getMonth() && docDate.getFullYear() === d.getFullYear();
                              });
                              const actualSigned = actualCreated.filter(doc => doc.status === 'Signed').length;

                              intervals.push({
                                label: monthLabel,
                                created: actualCreated.length,
                                signed: actualSigned,
                                empty: Math.max(0, actualCreated.length - actualSigned)
                              });
                            }
                          }
                          return intervals;
                        })();

                        const totalCreated = chartIntervals.reduce((sum, item) => sum + item.created, 0);
                        const totalSigned = chartIntervals.reduce((sum, item) => sum + item.signed, 0);
                        const totalEmpty = chartIntervals.reduce((sum, item) => sum + item.empty, 0);
                        const completionRate = totalCreated > 0 ? Math.round((totalSigned / totalCreated) * 100) : 0;
                        const maxVal = Math.max(...chartIntervals.map(item => item.created), 10);

                        // Generate coordinates for SVG paths
                        const width = 500;
                        const height = 300;

                        const createdPoints = chartIntervals.map((item, idx) => {
                          const x = (idx / (chartIntervals.length - 1)) * 430 + 35;
                          const y = 275 - (item.created / maxVal) * 225;
                          return { x, y };
                        });
                        const createdPath = createdPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
                        const createdAreaPath = `${createdPath} L ${createdPoints[createdPoints.length - 1].x} 275 L ${createdPoints[0].x} 275 Z`;

                        const signedPoints = chartIntervals.map((item, idx) => {
                          const x = (idx / (chartIntervals.length - 1)) * 430 + 35;
                          const y = 275 - (item.signed / maxVal) * 225;
                          return { x, y };
                        });
                        const signedPath = signedPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
                        const signedAreaPath = `${signedPath} L ${signedPoints[signedPoints.length - 1].x} 275 L ${signedPoints[0].x} 275 Z`;

                        // Filter audit logs list dynamically based on queries
                        const filteredLogs = activities.filter(log => {
                          const matchesSearch = log.event.toLowerCase().includes(logSearch.toLowerCase());
                          const matchesType = logFilterType === 'all' || log.type === logFilterType;
                          return matchesSearch && matchesType;
                        });

                        // Calculate Dynamic Insights
                        const templateCounts = docs.reduce((acc, doc) => {
                          const name = doc.title || 'Untitled Document';
                          acc[name] = (acc[name] || 0) + 1;
                          return acc;
                        }, {} as Record<string, number>);

                        let topTemplateName = 'None';
                        let topTemplateCount = 0;
                        Object.entries(templateCounts).forEach(([name, count]) => {
                          if (count > topTemplateCount) {
                            topTemplateCount = count;
                            topTemplateName = name;
                          }
                        });

                        return (
                          <>
                            {/* Analytics Counters */}
                            <div className="dashboard-analytics-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '20px' }}>

                              {/* Conversion Hero Card (Spans 2 columns) */}
                              <div className="kpi-card kpi-orange hover-lift" style={{ gridColumn: 'span 2' }}>
                                <span className="caption mute font-medium" style={{ textTransform: 'uppercase', letterSpacing: '0.5px' }}>Conversion Rate</span>
                                <h3 className="display-xl mt-xs" style={{ fontSize: '32px', margin: '8px 0 2px', color: 'var(--accent-orange)' }}>
                                  {completionRate}%
                                </h3>

                                {totalCreated === 0 ? (
                                  <p className="caption mute mt-xs" style={{ fontSize: '11px', color: 'var(--stone)' }}>
                                    No documents created yet. Upload a document to start tracking conversions.
                                  </p>
                                ) : (
                                  <>
                                    <div className="progress-bar-container">
                                      <div className="progress-bar-fill" style={{ width: `${completionRate}%` }}></div>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px' }}>
                                      <span className="caption mute" style={{ fontSize: '11px' }}>Current Target: 65%</span>
                                      <span className="caption" style={{ fontSize: '11px', color: completionRate >= 65 ? 'var(--accent-green)' : 'var(--accent-orange)' }}>
                                        {completionRate >= 65 ? '↑ On track' : '↓ Below target'}
                                      </span>
                                    </div>
                                  </>
                                )}
                              </div>

                              <div className="kpi-card kpi-blue hover-lift">
                                <span className="caption mute font-medium" style={{ textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Created</span>
                                <h3 className="display-xl mt-xs" style={{ fontSize: '32px', margin: '8px 0 2px' }}>{totalCreated}</h3>
                                <p className="caption mute" style={{ fontSize: '11px' }}>
                                  {totalCreated > 0 ? (
                                    <span style={{ color: 'var(--accent-green)' }}>↑ +{Math.max(1, Math.round(totalCreated * 0.15))} this period</span>
                                  ) : (
                                    "Awaiting first draft"
                                  )}
                                </p>
                              </div>

                              <div className="kpi-card kpi-green hover-lift">
                                <span className="caption mute font-medium" style={{ textTransform: 'uppercase', letterSpacing: '0.5px' }}>Documents Signed</span>
                                <h3 className="display-xl mt-xs" style={{ fontSize: '32px', margin: '8px 0 2px' }}>{totalSigned}</h3>
                                <p className="caption mute" style={{ fontSize: '11px' }}>
                                  {totalSigned > 0 ? (
                                    <span>{totalEmpty} awaiting signature</span>
                                  ) : (
                                    "No signatures yet"
                                  )}
                                </p>
                              </div>

                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '20px', marginTop: '24px' }}>
                              {/* Left Column (Chart + Insights) */}
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

                                {/* Visual Chart Card */}
                                <div className="chart-card-responsive" style={{ background: 'var(--surface-card)', border: '1px solid var(--hairline)', borderRadius: '12px', padding: '24px 28px', overflow: 'hidden' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
                                    <h4 className="body-md font-semibold" style={{ color: 'var(--ink)' }}>Activity Funnel Pipeline Trend</h4>

                                    <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                                      {/* Legend */}
                                      <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginRight: '8px' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                          <span style={{ display: 'inline-block', width: '10px', height: '10px', borderRadius: '50%', background: 'var(--accent-blue)' }} />
                                          <span className="caption mute" style={{ fontSize: '11px' }}>Created</span>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                          <span style={{ display: 'inline-block', width: '10px', height: '10px', borderRadius: '50%', background: 'var(--accent-green)' }} />
                                          <span className="caption mute" style={{ fontSize: '11px' }}>Signed</span>
                                        </div>
                                      </div>

                                      {/* Time filter selectors */}
                                      <div style={{ display: 'flex', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--hairline)', padding: '2px', borderRadius: '8px' }}>
                                        {(['1w', '1m', '3m', '5m'] as const).map(range => (
                                          <button
                                            key={range}
                                            onClick={() => setTimeRange(range)}
                                            className={`filter-pill ${timeRange === range ? 'active' : ''}`}
                                            style={{ height: '24px', fontSize: '10px', padding: '0 10px', border: 'none' }}
                                          >
                                            {range === '1w' ? '1 Week' : range === '1m' ? '1 Month' : range === '3m' ? '3 Months' : '5 Months'}
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  </div>

                                  {/* SVG Chart */}
                                  <div style={{ position: 'relative', width: '100%', height: `${height}px` }}>
                                    {totalCreated === 0 && (
                                      <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10, background: 'rgba(12,13,16,0.6)', backdropFilter: 'blur(2px)', borderRadius: '8px' }}>
                                        <div style={{ textAlign: 'center' }}>
                                          <div style={{ width: '48px', height: '48px', background: 'rgba(255,255,255,0.05)', borderRadius: '50%', margin: '0 auto 12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <span style={{ fontSize: '20px' }}>📊</span>
                                          </div>
                                          <p className="body-sm font-semibold" style={{ color: 'var(--ink)' }}>Awaiting Data</p>
                                          <p className="caption mute mt-xs">Analytics will appear after your first document is created.</p>
                                        </div>
                                      </div>
                                    )}

                                    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%" style={{ overflow: 'visible' }}>

                                      {/* Grid lines */}
                                      <line x1="35" y1="50" x2="465" y2="50" stroke="rgba(255,255,255,0.03)" strokeWidth="1" strokeDasharray="3,3" />
                                      <line x1="35" y1="125" x2="465" y2="125" stroke="rgba(255,255,255,0.03)" strokeWidth="1" strokeDasharray="3,3" />
                                      <line x1="35" y1="200" x2="465" y2="200" stroke="rgba(255,255,255,0.03)" strokeWidth="1" strokeDasharray="3,3" />
                                      <line x1="35" y1="275" x2="465" y2="275" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />

                                      {/* Created Area & Stroke */}
                                      <path d={createdAreaPath} fill="rgba(59, 158, 255, 0.04)" />
                                      <path className="draw-path" d={createdPath} fill="none" stroke="var(--accent-blue)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

                                      {/* Signed Area & Stroke */}
                                      <path d={signedAreaPath} fill="rgba(17, 255, 153, 0.03)" />
                                      <path className="draw-path" d={signedPath} fill="none" stroke="var(--accent-green)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

                                      {/* Data point markers */}
                                      {createdPoints.map((p, idx) => (
                                        <g key={`c-pt-${idx}`}>
                                          <circle cx={p.x} cy={p.y} r="4" fill="#0c0d10" stroke="var(--accent-blue)" strokeWidth="2" style={{ transition: 'all 0.15s', cursor: 'pointer' }} />
                                          <circle cx={p.x} cy={p.y} r="8" fill="var(--accent-blue)" opacity="0" style={{ transition: 'all 0.15s', cursor: 'pointer' }} className="chart-dot" />
                                        </g>
                                      ))}

                                      {signedPoints.map((p, idx) => (
                                        <g key={`s-pt-${idx}`}>
                                          <circle cx={p.x} cy={p.y} r="3" fill="#0c0d10" stroke="var(--accent-green)" strokeWidth="1.5" style={{ transition: 'all 0.15s', cursor: 'pointer' }} />
                                          <circle cx={p.x} cy={p.y} r="6" fill="var(--accent-green)" opacity="0" style={{ transition: 'all 0.15s', cursor: 'pointer' }} className="chart-dot" />
                                        </g>
                                      ))}

                                      {/* Horizontal bottom labels */}
                                      {chartIntervals.map((item, idx) => {
                                        const x = (idx / (chartIntervals.length - 1)) * 430 + 35;
                                        return (
                                          <text
                                            key={`lbl-${idx}`}
                                            x={x}
                                            y="294"
                                            fill="var(--mute)"
                                            fontSize="8"
                                            textAnchor="middle"
                                            fontWeight="500"
                                            style={{ letterSpacing: '0.3px', opacity: 0.7 }}
                                          >
                                            {item.label}
                                          </text>
                                        );
                                      })}

                                      {/* Left vertical Y axis labels */}
                                      <text x="24" y="53" fill="var(--mute)" fontSize="8" textAnchor="end" opacity="0.6">{maxVal}</text>
                                      <text x="24" y="163" fill="var(--mute)" fontSize="8" textAnchor="end" opacity="0.6">{Math.round(maxVal / 2)}</text>
                                      <text x="24" y="278" fill="var(--mute)" fontSize="8" textAnchor="end" opacity="0.6">0</text>

                                    </svg>
                                  </div>
                                </div>

                                {/* Filterable Audit Trail List */}
                                <div style={{ background: 'var(--surface-card)', border: '1px solid var(--hairline)', borderRadius: '12px', padding: '28px', marginTop: '8px' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '24px', flexWrap: 'wrap' }}>
                                      <h4 className="body-md font-semibold" style={{ color: 'var(--ink)' }}>Contract Audit Trail</h4>

                                      {/* Category Filter Pills */}
                                      <div style={{ display: 'flex', gap: '6px' }}>
                                        {(['all', 'document', 'signing', 'invite', 'template'] as const).map(type => (
                                          <button
                                            key={type}
                                            onClick={() => setLogFilterType(type)}
                                            className={`filter-pill ${logFilterType === type ? 'active' : ''}`}
                                          >
                                            {type === 'all' ? 'All' : type === 'document' ? 'Documents' : type === 'signing' ? 'Signings' : type === 'invite' ? 'Invites' : 'Templates'}
                                          </button>
                                        ))}
                                      </div>
                                    </div>

                                    {/* Keyword search bar & Clear All Logs Action */}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                      <input
                                        type="text"
                                        placeholder="Search logs..."
                                        className="text-input search-glow-input"
                                        value={logSearch}
                                        onChange={(e) => setLogSearch(e.target.value)}
                                        style={{
                                          width: '180px',
                                          height: '32px',
                                          fontSize: '12px',
                                          padding: '0 12px',
                                          background: 'rgba(255,255,255,0.02)',
                                          borderColor: 'rgba(255,255,255,0.08)',
                                          borderRadius: '6px'
                                        }}
                                      />

                                      {activities.length > 0 && (
                                        <button
                                          onClick={handleClearAllLogs}
                                          className="button-ghost"
                                          style={{
                                            height: '32px',
                                            fontSize: '12px',
                                            padding: '0 12px',
                                            color: 'var(--accent-red)',
                                            border: '1px solid rgba(255, 32, 71, 0.25)',
                                            borderRadius: '6px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                            whiteSpace: 'nowrap'
                                          }}
                                          title="Clear all activity logs"
                                        >
                                          <Trash2 size={13} /> Clear All Logs
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {/* Logs list */}
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', position: 'relative', minHeight: '120px' }}>
                                    {/* Vertical timeline line */}
                                    {filteredLogs.length > 0 && (
                                      <div style={{ position: 'absolute', left: '16px', top: '16px', bottom: '16px', width: '2px', background: 'var(--divider-soft)' }}></div>
                                    )}

                                    {filteredLogs.length > 0 ? (
                                      <>
                                        {filteredLogs.slice(0, visibleLogsCount).map(log => (
                                          <div key={log.id} className="hover-lift" style={{
                                            position: 'relative',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            gap: '16px',
                                            animation: 'fadeIn 0.2s ease-out',
                                            padding: '12px 0',
                                            borderRadius: '8px',
                                          }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                                              <div style={{
                                                width: '34px',
                                                height: '34px',
                                                borderRadius: '8px',
                                                background: 'var(--surface-elevated)',
                                                border: '1px solid var(--hairline)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                zIndex: 2,
                                                color: log.type === 'signing' ? 'var(--accent-green)' : log.type === 'document' ? 'var(--accent-blue)' : log.type === 'template' ? 'var(--accent-orange)' : 'var(--accent-yellow)'
                                              }}>
                                                {log.type === 'signing' ? <PenTool size={16} /> : log.type === 'document' ? <FileText size={16} /> : log.type === 'template' ? <Settings size={16} /> : <Mail size={16} />}
                                              </div>
                                              <div>
                                                <p className="body-sm font-medium" style={{ color: 'var(--ink)', lineHeight: '1.4' }}>{log.event}</p>
                                                <span className="caption mute" style={{ fontSize: '11px' }}>{log.time}</span>
                                              </div>
                                            </div>

                                            <button className="button-ghost" style={{ fontSize: '11px', padding: '4px 12px', height: 'auto', borderRadius: '4px' }}>
                                              View details
                                            </button>
                                          </div>
                                        ))}

                                        {filteredLogs.length > visibleLogsCount && (
                                          <div style={{ display: 'flex', justifyContent: 'center', marginTop: '24px', borderTop: '1px solid var(--divider-soft)', paddingTop: '16px' }}>
                                            <button
                                              onClick={() => setVisibleLogsCount(prev => prev + 10)}
                                              className="button-outline"
                                              style={{ height: '32px', fontSize: '12px', padding: '0 16px', borderRadius: '6px' }}
                                            >
                                              Load More Logs ↓
                                            </button>
                                          </div>
                                        )}
                                      </>
                                    ) : (
                                      <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--mute)' }} className="body-sm">
                                        No matching activity logs found.
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Right Column (Live Panel & Insights) */}
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

                                {/* Quick Insights */}
                                <div style={{ background: 'var(--surface-card)', border: '1px solid var(--hairline)', borderRadius: '12px', padding: '24px' }}>
                                  <h4 className="body-md font-semibold mb-md" style={{ color: 'var(--ink)' }}>Quick Insights</h4>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                    <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                                      <span style={{ color: 'var(--accent-blue)', marginTop: '2px' }}><TrendingUp size={16} /></span>
                                      <div>
                                        <p className="body-sm" style={{ color: 'var(--ink)', fontWeight: 500 }}>Conversion Status</p>
                                        <p className="caption mute" style={{ fontSize: '11px', marginTop: '2px' }}>
                                          {totalCreated === 0
                                            ? "Waiting for first document to track conversions."
                                            : `Currently ${completionRate >= 65 ? 'exceeding' : 'below'} the 65% conversion target.`}
                                        </p>
                                      </div>
                                    </div>
                                    <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                                      <span style={{ color: 'var(--accent-orange)', marginTop: '2px' }}><Star size={16} /></span>
                                      <div>
                                        <p className="body-sm" style={{ color: 'var(--ink)', fontWeight: 500 }}>Top Document</p>
                                        <p className="caption mute" style={{ fontSize: '11px', marginTop: '2px' }}>
                                          {topTemplateCount > 0 ? `"${topTemplateName}" used ${topTemplateCount} times.` : "No documents created yet."}
                                        </p>
                                      </div>
                                    </div>
                                    {totalEmpty > 0 && (
                                      <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                                        <span style={{ color: 'var(--accent-yellow)', marginTop: '2px' }}><AlertTriangle size={16} /></span>
                                        <div>
                                          <p className="body-sm" style={{ color: 'var(--ink)', fontWeight: 500 }}>Action Required</p>
                                          <p className="caption mute" style={{ fontSize: '11px', marginTop: '2px' }}>{totalEmpty} document{totalEmpty === 1 ? ' is' : 's are'} still awaiting signatures.</p>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* Live Activity Stream */}
                                <div style={{ background: 'var(--surface-card)', border: '1px solid var(--hairline)', borderRadius: '12px', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                                  <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--divider-soft)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                      <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent-orange)', boxShadow: '0 0 8px var(--accent-orange)' }} className="animate-float" />
                                      <h4 className="body-md font-semibold" style={{ color: 'var(--ink)' }}>Live Activity</h4>
                                    </div>
                                  </div>
                                  <div style={{ padding: '0', display: 'flex', flexDirection: 'column', maxHeight: '400px', overflowY: 'auto' }}>
                                    {activities.length === 0 ? (
                                      <div style={{ padding: '32px 24px', textAlign: 'center' }}>
                                        <p className="caption mute">Waiting for workspace events...</p>
                                      </div>
                                    ) : (
                                      activities
                                        .slice(0, 7)
                                        .map((log, idx, arr) => (
                                          <div key={`live-${log.id}`} style={{
                                            padding: '16px 24px',
                                            borderBottom: idx !== arr.length - 1 ? '1px solid var(--divider-soft)' : 'none',
                                            background: idx === 0 ? 'rgba(255,255,255,0.02)' : 'transparent',
                                            transition: 'background 0.2s ease'
                                          }}
                                            className="hover-lift"
                                          >
                                            <p className="body-sm" style={{ color: 'var(--ink)', lineHeight: '1.4', fontSize: '12px' }}>
                                              {log.event}
                                            </p>
                                            <span className="caption mute" style={{ fontSize: '10px', marginTop: '4px', display: 'block' }}>{log.time}</span>
                                          </div>
                                        ))
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </>
                        );
                      })()}

                    </div>
                  )}

                </div>
              )
            }

            {/* 5. CUSTOM BRANDING TAB */}
            {
              activeTab === 'branding' && (
                <div className="dashboard-tab-panel">
                  <h3 className="heading-sm mb-lg">Custom Branding</h3>

                  {currentPlan === 'Free' ? (
                    <div style={{
                      background: 'rgba(255, 255, 255, 0.02)',
                      border: '1px solid var(--hairline-strong)',
                      borderRadius: '12px',
                      padding: '40px',
                      textAlign: 'center',
                      maxWidth: '560px',
                      margin: '0 auto',
                      position: 'relative',
                      overflow: 'hidden'
                    }}>
                      {/* Lock Background Glow */}
                      <div style={{
                        position: 'absolute',
                        top: '-50px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: '200px',
                        height: '200px',
                        background: 'radial-gradient(circle, rgba(255,128,31,0.1) 0%, rgba(255,128,31,0) 70%)',
                        pointerEvents: 'none'
                      }}></div>

                      <div style={{
                        background: 'rgba(255, 128, 31, 0.1)',
                        border: '1px solid rgba(255, 128, 31, 0.2)',
                        color: 'var(--accent-orange)',
                        width: '56px',
                        height: '56px',
                        borderRadius: '14px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 20px'
                      }}>
                        <Lock size={24} />
                      </div>

                      <h4 className="heading-md" style={{ fontSize: '20px', marginBottom: '8px' }}>Custom Branding is Locked</h4>
                      <p className="body-sm mute" style={{ lineHeight: '1.6', marginBottom: '24px' }}>
                        Upgrade your account to <strong>Starter</strong>, <strong>Agency</strong>, or <strong>Business</strong> to unlock custom branding. Upload your business logo, display your contact email to signees, and remove the Portaleap watermark from documents.
                      </p>

                      <button
                        onClick={() => navigate('/#pricing')}
                        className="button-primary"
                        style={{
                          padding: '10px 24px',
                          background: 'var(--accent-orange)',
                          color: 'black',
                          fontWeight: 600,
                          boxShadow: '0 0 15px rgba(255,128,31,0.2)',
                          border: 'none',
                          cursor: 'pointer',
                          borderRadius: '6px'
                        }}
                      >
                        {currentUser?.email === OWNER_EMAIL ? 'Switch Plan (Owner Bypass)' : 'Upgrade Now'}
                      </button>
                    </div>
                  ) : (
                    <div className="two-column-responsive-grid">
                      {/* Configuration Form */}
                      <div style={{ background: 'var(--surface-card)', border: '1px solid var(--hairline)', borderRadius: '12px', padding: '28px' }}>
                        <h4 className="body-md font-semibold mb-md" style={{ color: 'var(--ink)' }}>Branding Assets</h4>

                        <form onSubmit={async (e) => {
                          e.preventDefault();
                          if (!currentUser) return;
                          setIsBrandingSaving(true);
                          try {
                            await db.saveBrandingSettings(currentUser.id, {
                              logoUrl: brandingLogo,
                              email: brandingEmail
                            });

                            // Add activity log
                            await db.addActivityLog({
                              event: `Custom branding assets updated (Logo and contact email)`,
                              type: 'document'
                            });

                            showAlert("Branding settings saved successfully!", "success", "Branding Saved");
                          } catch (err: any) {
                            showAlert("Failed to save branding settings: " + err.message, "error", "Save Failed");
                          } finally {
                            setIsBrandingSaving(false);
                          }
                        }} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <label className="caption mute font-medium">Agency Logo</label>
                            <div
                              {...getLogoRootProps()}
                              style={{
                                border: '1px dashed var(--hairline-strong)',
                                borderRadius: '8px',
                                padding: '20px',
                                textAlign: 'center',
                                cursor: 'pointer',
                                background: isLogoDragActive ? 'rgba(59, 158, 255, 0.05)' : 'rgba(255, 255, 255, 0.01)',
                                borderColor: isLogoDragActive ? 'var(--accent-blue)' : 'var(--hairline-strong)',
                                transition: 'all 0.2s',
                                position: 'relative',
                                minHeight: '110px',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center'
                              }}
                            >
                              <input {...getLogoInputProps()} />
                              {isUploadingLogo ? (
                                <span className="caption mute">Uploading logo image...</span>
                              ) : brandingLogo ? (
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                                  <img
                                    src={brandingLogo}
                                    alt="Uploaded Brand Logo"
                                    style={{ maxHeight: '50px', maxWidth: '100%', objectFit: 'contain', background: 'rgba(255,255,255,0.05)', padding: '6px', borderRadius: '4px' }}
                                  />
                                  <span className="caption mute" style={{ fontSize: '10px' }}>
                                    Drag & drop a new file to change logo
                                  </span>
                                </div>
                              ) : (
                                <>
                                  <UploadCloud size={24} className="mute" style={{ marginBottom: '6px', color: 'var(--mute)' }} />
                                  <span className="body-sm font-medium" style={{ color: 'var(--ink)' }}>
                                    {isLogoDragActive ? 'Drop image here' : 'Drop PNG or JPEG file'}
                                  </span>
                                  <span className="caption mute" style={{ fontSize: '10px', marginTop: '2px' }}>
                                    or click to browse local files
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <label htmlFor="branding-logo-url" className="caption mute font-medium">Agency Logo URL (Alternative)</label>
                            <input
                              type="url"
                              id="branding-logo-url"
                              placeholder="https://yourdomain.com/logo.png"
                              className="text-input"
                              value={brandingLogo}
                              onChange={(e) => setBrandingLogo(e.target.value)}
                              style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', height: '38px' }}
                            />
                            <span className="caption mute" style={{ fontSize: '11px' }}>
                              Provide a direct link to a hosted PNG/SVG/JPG logo image if you prefer not to upload.
                            </span>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <label htmlFor="branding-support-email" className="caption mute font-medium">Support/Contact Email Address</label>
                            <input
                              type="email"
                              id="branding-support-email"
                              placeholder="support@youragency.com"
                              className="text-input"
                              value={brandingEmail}
                              onChange={(e) => setBrandingEmail(e.target.value)}
                              style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', height: '38px' }}
                            />
                            <span className="caption mute" style={{ fontSize: '11px' }}>
                              This email will be displayed on the client signing portal for feedback/questions.
                            </span>
                          </div>

                          <button
                            type="submit"
                            className="button-primary w-full"
                            disabled={isBrandingSaving}
                            style={{ height: '40px', marginTop: '12px' }}
                          >
                            {isBrandingSaving ? 'Saving Assets...' : 'Save Branding Assets'}
                          </button>
                        </form>
                      </div>

                      {/* Live Signing Preview */}
                      <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid var(--hairline-strong)', borderRadius: '12px', padding: '28px' }}>
                        <h4 className="body-md font-semibold mb-sm" style={{ color: 'var(--ink)' }}>Live Signing Portal Preview</h4>
                        <p className="caption mute mb-lg">This is how your clients will see your portal header when signing documents.</p>

                        <div style={{
                          background: '#0a0a0c',
                          border: '1px solid rgba(255,255,255,0.05)',
                          borderRadius: '8px',
                          padding: '20px',
                          boxShadow: '0 8px 24px rgba(0,0,0,0.3)'
                        }}>
                          {/* Header preview */}
                          <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderBottom: '1px solid rgba(255,255,255,0.08)',
                            paddingBottom: '12px',
                            marginBottom: '40px'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center' }}>
                              {brandingLogo ? (
                                <img
                                  src={brandingLogo}
                                  alt="Agency Logo"
                                  style={{ maxWidth: '140px', height: 'auto', objectFit: 'contain' }}
                                  onError={(e) => {
                                    (e.target as HTMLImageElement).src = '/lib/logo.png';
                                  }}
                                />
                              ) : (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '20px', height: '20px', borderRadius: '4px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--hairline)', color: '#fff', fontSize: '11px', fontWeight: 'bold' }}>📄</span>
                                  <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#fff', letterSpacing: '-0.3px' }}>Client Portal</span>
                                </div>
                              )}
                            </div>

                            {brandingEmail ? (
                              <span className="caption" style={{ color: 'var(--accent-blue)', textDecoration: 'underline', fontSize: '11px', cursor: 'default' }}>
                                Contact: {brandingEmail}
                              </span>
                            ) : (
                              <span className="caption mute" style={{ fontSize: '11px' }}>
                                Contact: {currentUser?.email || 'portaleapofficial@gmail.com'}
                              </span>
                            )}
                          </div>

                          {/* Body mock */}
                          <div style={{ textAlign: 'center', padding: '12px 0 24px' }}>
                            <div style={{ width: '40px', height: '48px', border: '1px dashed rgba(255,255,255,0.2)', borderRadius: '4px', margin: '0 auto 12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>📄</div>
                            <div style={{ height: '8px', width: '120px', background: 'rgba(255,255,255,0.1)', borderRadius: '4px', margin: '0 auto 8px' }}></div>
                            <div style={{ height: '6px', width: '80px', background: 'rgba(255,255,255,0.05)', borderRadius: '3px', margin: '0 auto 20px' }}></div>
                            <div style={{ height: '30px', width: '140px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '6px', margin: '0 auto' }}></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )
            }

            {/* 6. UPI APPROVALS TAB */}
            {activeTab === 'approvals' && (
              <div className="dashboard-tab-panel">
                <h3 className="heading-sm mb-xs">👑 Manual UPI Approvals Queue</h3>
                <p className="caption mute mb-lg">Verify incoming UTR/transaction numbers in your bank statements, then approve corresponding plan upgrades.</p>

                <div className="dashboard-table-scroll" style={{ background: 'var(--surface-card)', borderRadius: 'var(--rounded-lg)', border: '1px solid var(--hairline)', overflow: 'hidden' }}>
                  <table className="dashboard-data-table dashboard-approvals-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--hairline-strong)', background: 'rgba(255,255,255,0.01)' }}>
                        <th style={{ padding: '16px 20px', fontSize: '12px', color: 'var(--mute)', fontWeight: 600 }}>USER EMAIL</th>
                        <th style={{ padding: '16px 20px', fontSize: '12px', color: 'var(--mute)', fontWeight: 600 }}>PLAN</th>
                        <th style={{ padding: '16px 20px', fontSize: '12px', color: 'var(--mute)', fontWeight: 600 }}>METHOD</th>
                        <th style={{ padding: '16px 20px', fontSize: '12px', color: 'var(--mute)', fontWeight: 600 }}>TRANSACTION ID (UTR)</th>
                        <th style={{ padding: '16px 20px', fontSize: '12px', color: 'var(--mute)', fontWeight: 600 }}>PAYER NAME</th>
                        <th style={{ padding: '16px 20px', fontSize: '12px', color: 'var(--mute)', fontWeight: 600, textAlign: 'right' }}>ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pendingRequests.length === 0 ? (
                        <tr>
                          <td colSpan={6} style={{ padding: '40px', textAlign: 'center', color: 'var(--mute)' }} className="body-sm">
                            No pending subscription upgrade requests.
                          </td>
                        </tr>
                      ) : (
                        pendingRequests.map(req => (
                          <tr key={req.id} style={{ borderBottom: '1px solid var(--divider-soft)' }} className="table-row-hover">
                            <td style={{ padding: '16px 20px', fontSize: '14px', color: 'var(--ink)' }}>{req.user_email}</td>
                            <td style={{ padding: '16px 20px', fontSize: '14px', color: 'var(--ink)', fontWeight: 600 }}>
                              {req.plan} <span className="caption mute" style={{ fontWeight: 'normal', fontSize: '11px', opacity: 0.8, marginLeft: '4px' }}>({req.billing_cycle || 'Monthly'})</span>
                            </td>
                            <td style={{ padding: '16px 20px', fontSize: '14px', color: 'var(--mute)' }}>{req.payment_method}</td>
                            <td style={{ padding: '16px 20px', fontSize: '14px', color: 'var(--accent-blue)', fontFamily: 'monospace', letterSpacing: '0.5px' }}>{req.transaction_id}</td>
                            <td style={{ padding: '16px 20px', fontSize: '14px', color: 'var(--ink)' }}>{req.payer_name || 'N/A'}</td>
                            <td style={{ padding: '16px 20px', textAlign: 'right' }}>
                              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                                <button
                                  onClick={() => {
                                    showConfirm(`Approve upgrade to ${req.plan} for ${req.user_email}?`, async () => {
                                      try {
                                        await db.approveSubscriptionRequest(req.id);
                                        setPendingRequests(prev => prev.filter(r => r.id !== req.id));
                                        // Refresh user data
                                        await loadData();
                                        showAlert("Workspace upgraded successfully!", "success", "Upgraded");
                                      } catch (err: any) {
                                        showAlert("Error: " + err.message, "error", "Error");
                                      }
                                    }, "Approve Upgrade");
                                  }}
                                  className="button-primary"
                                  style={{ height: '38px', fontSize: '12px', padding: '4px 12px', background: 'var(--accent-green)', color: 'black', fontWeight: 600, cursor: 'pointer' }}
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={() => {
                                    showConfirm(`Are you sure you want to reject the upgrade request from ${req.user_email}?`, async () => {
                                      try {
                                        await db.rejectSubscriptionRequest(req.id, "Invalid transaction details or verification failed");
                                        setPendingRequests(prev => prev.filter(r => r.id !== req.id));
                                        showAlert("Request rejected.", "info", "Rejected");
                                      } catch (err: any) {
                                        showAlert("Error: " + err.message, "error", "Error");
                                      }
                                    }, "Reject Upgrade");
                                  }}
                                  className="button-ghost"
                                  style={{ height: '38px', fontSize: '12px', padding: '4px 12px', color: 'var(--accent-red)', cursor: 'pointer' }}
                                >
                                  Reject
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 7. PROFILE & SECURITY TAB */}
            {activeTab === 'profile' && (
              <div className="dashboard-tab-panel">
                <h3 className="heading-sm mb-lg">Profile & Security</h3>

                <div className="two-column-responsive-grid" style={{ gap: '32px' }}>
                  {/* Column 1: Account Info & Password Update */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
                    {/* Account Details Card */}
                    <div style={{ background: 'var(--surface-card)', border: '1px solid var(--hairline)', borderRadius: '12px', padding: '28px' }}>
                      <h4 className="body-md font-semibold mb-md" style={{ color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <UserIcon size={18} className="mute" /> Account Overview
                      </h4>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--divider-soft)', paddingBottom: '12px' }}>
                          <span className="caption mute">Email Address</span>
                          <span className="body-sm font-semibold" style={{ color: 'var(--ink)' }}>{currentUser?.email}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--divider-soft)', paddingBottom: '12px' }}>
                          <span className="caption mute">Subscription Tier</span>
                          <span className="caption font-medium" style={{
                            background: currentPlan === 'Free' ? 'rgba(255,255,255,0.05)' : currentPlan === 'Starter' ? 'rgba(59, 158, 255, 0.1)' : 'rgba(255, 128, 31, 0.15)',
                            color: currentPlan === 'Free' ? 'var(--mute)' : currentPlan === 'Starter' ? 'var(--accent-blue)' : 'var(--accent-orange)',
                            border: `1px solid ${currentPlan === 'Free' ? 'var(--hairline)' : currentPlan === 'Starter' ? 'rgba(59, 158, 255, 0.25)' : 'rgba(255, 128, 31, 0.3)'}`,
                            padding: '2px 8px',
                            borderRadius: '99px',
                            fontSize: '10px',
                            textTransform: 'uppercase'
                          }}>
                            {currentPlan} {workspaceSub && workspaceSub.plan !== 'Free' ? `(${workspaceSub.billing_cycle || 'Monthly'})` : ''}
                          </span>
                        </div>

                        {workspaceSub && workspaceSub.plan !== 'Free' && (
                          <>
                            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--divider-soft)', paddingBottom: '12px' }}>
                              <span className="caption mute">Purchased On</span>
                              <span className="body-sm font-semibold" style={{ color: 'var(--ink)' }}>
                                {new Date(workspaceSub.updated_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}
                              </span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--divider-soft)', paddingBottom: '12px' }}>
                              <span className="caption mute">Expires On</span>
                              <span className="body-sm font-semibold" style={{ color: 'var(--ink)' }}>
                                {workspaceSub.expires_at ? new Date(workspaceSub.expires_at).toLocaleDateString(undefined, { dateStyle: 'medium' }) : 'Never'}
                                {(() => {
                                  if (!workspaceSub.expires_at) return '';
                                  const diff = new Date(workspaceSub.expires_at).getTime() - Date.now();
                                  const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
                                  return ` (${days > 0 ? days : 0} days left)`;
                                })()}
                              </span>
                            </div>
                          </>
                        )}
                        {workspaceSub && workspaceSub.plan !== 'Free' && workspaceSub.expires_at && (() => {
                          const diff = new Date(workspaceSub.expires_at).getTime() - Date.now();
                          const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
                          if (days <= 14) {
                            return (
                              <div style={{ background: 'rgba(255, 128, 31, 0.05)', border: '1px solid rgba(255, 128, 31, 0.2)', padding: '16px', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--accent-orange)' }}>
                                  <AlertCircle size={18} />
                                  <span className="body-sm font-semibold">Subscription Expiring Soon</span>
                                </div>
                                <p className="caption mute" style={{ lineHeight: '1.5' }}>
                                  Your {workspaceSub.plan} plan will expire in <strong>{days > 0 ? days : 0} days</strong>. Please renew your subscription via UPI to avoid any interruption in your services and retain access to premium features.
                                </p>
                                <button onClick={() => navigate('/#pricing')} className="button-primary" style={{ alignSelf: 'flex-start', background: 'var(--accent-orange)', color: '#000', height: '32px', padding: '0 16px', fontSize: '12px', marginTop: '4px' }}>
                                  Renew via UPI
                                </button>
                              </div>
                            );
                          }
                          return null;
                        })()}
                        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--divider-soft)', paddingBottom: '12px' }}>
                          <span className="caption mute">Active Workspace</span>
                          <span className="body-sm font-medium" style={{ color: 'var(--ink)' }}>{activeWorkspace?.name || 'Personal Workspace'}</span>
                        </div>
                        {currentUser?.email === OWNER_EMAIL && (
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span className="caption mute">Designated Role</span>
                            <span className="body-sm font-medium" style={{ color: 'var(--mute)' }}>
                              👑 System Owner
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Change Password Card */}
                    <div style={{ background: 'var(--surface-card)', border: '1px solid var(--hairline)', borderRadius: '12px', padding: '28px' }}>
                      <h4 className="body-md font-semibold mb-md" style={{ color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Lock size={18} className="mute" /> Update Security Credentials
                      </h4>

                      {passwordError && (
                        <div style={{ background: 'rgba(255, 32, 71, 0.08)', border: '1px solid rgba(255, 32, 71, 0.2)', padding: '10px 14px', borderRadius: '8px', marginBottom: '16px', color: 'var(--accent-red)', display: 'flex', gap: '8px' }} className="caption">
                          <span>⚠</span>
                          <span>{passwordError}</span>
                        </div>
                      )}

                      {passwordSuccess && (
                        <div style={{ background: 'rgba(17, 255, 153, 0.08)', border: '1px solid rgba(17, 255, 153, 0.2)', padding: '10px 14px', borderRadius: '8px', marginBottom: '16px', color: 'var(--accent-green)', display: 'flex', gap: '8px' }} className="caption">
                          <span>✓</span>
                          <span>{passwordSuccess}</span>
                        </div>
                      )}

                      <form onSubmit={handlePasswordChange} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <label htmlFor="new-password" className="caption mute font-medium">New Password</label>
                          <div style={{ position: 'relative' }}>
                            <input
                              type={showNewPassword ? 'text' : 'password'}
                              id="new-password"
                              className="text-input"
                              placeholder="Enter new password (min 6 characters)"
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              required
                              disabled={isUpdatingPassword}
                              style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', paddingRight: '40px', width: '100%', height: '38px' }}
                            />
                            <button
                              type="button"
                              onClick={() => setShowNewPassword(!showNewPassword)}
                              style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--mute)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                            >
                              {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                          </div>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <label htmlFor="confirm-password" className="caption mute font-medium">Confirm New Password</label>
                          <div style={{ position: 'relative' }}>
                            <input
                              type={showConfirmPassword ? 'text' : 'password'}
                              id="confirm-password"
                              className="text-input"
                              placeholder="Verify new password"
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              required
                              disabled={isUpdatingPassword}
                              style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', paddingRight: '40px', width: '100%', height: '38px' }}
                            />
                            <button
                              type="button"
                              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                              style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--mute)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                            >
                              {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                          </div>
                        </div>

                        <button
                          type="submit"
                          className="button-primary w-full"
                          disabled={isUpdatingPassword || !newPassword}
                          style={{ height: '40px', marginTop: '8px' }}
                        >
                          {isUpdatingPassword ? 'Updating Password...' : 'Save New Password'}
                        </button>
                      </form>
                    </div>
                  </div>

                  {/* Column 2: Danger Zone */}
                  <div>
                    <div style={{
                      background: 'rgba(255, 32, 71, 0.01)',
                      border: '1px solid rgba(255, 32, 71, 0.15)',
                      borderRadius: '12px',
                      padding: '28px',
                      boxShadow: '0 8px 32px rgba(255, 32, 71, 0.02)'
                    }}>
                      <h4 className="body-md font-semibold" style={{ color: 'var(--accent-red)', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                        <Shield size={18} /> Danger Zone
                      </h4>

                      <p className="body-sm mute" style={{ lineHeight: '1.6', marginBottom: '20px' }}>
                        Deleting your account will permanently purge your workspace subscriptions, client documents, signatures, custom white-label templates, and team member assignments.
                        <strong style={{ color: 'var(--ink)', display: 'block', marginTop: '8px' }}>This action is absolute, irreversible, and compliant with global GDPR deletion mandates.</strong>
                      </p>

                      {deleteError && (
                        <div style={{ background: 'rgba(255, 32, 71, 0.08)', border: '1px solid rgba(255, 32, 71, 0.2)', padding: '10px 14px', borderRadius: '8px', marginBottom: '16px', color: 'var(--accent-red)', display: 'flex', gap: '8px' }} className="caption">
                          <span>⚠</span>
                          <span>{deleteError}</span>
                        </div>
                      )}

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <label htmlFor="delete-email-verification" className="caption mute font-medium">To confirm, type your account email below:</label>
                          <p className="caption font-semibold" style={{ color: 'var(--ink)', marginBottom: '4px', userSelect: 'all' }}>{currentUser?.email}</p>
                          <input
                            type="text"
                            id="delete-email-verification"
                            className="text-input"
                            placeholder="Enter email address exactly"
                            value={deleteEmailVerification}
                            onChange={(e) => setDeleteEmailVerification(e.target.value)}
                            disabled={isDeletingAccount}
                            style={{ background: 'rgba(255, 32, 71, 0.02)', borderColor: 'rgba(255, 32, 71, 0.1)', height: '38px' }}
                          />
                        </div>

                        <button
                          type="button"
                          onClick={handleDeleteAccount}
                          disabled={isDeletingAccount || deleteEmailVerification.trim().toLowerCase() !== currentUser?.email?.toLowerCase()}
                          className="button-primary w-full"
                          style={{
                            height: '42px',
                            background: deleteEmailVerification.trim().toLowerCase() === currentUser?.email?.toLowerCase() ? 'var(--accent-red)' : 'rgba(255, 32, 71, 0.05)',
                            color: deleteEmailVerification.trim().toLowerCase() === currentUser?.email?.toLowerCase() ? 'white' : 'var(--accent-red)',
                            borderColor: 'transparent',
                            cursor: deleteEmailVerification.trim().toLowerCase() === currentUser?.email?.toLowerCase() ? 'pointer' : 'not-allowed',
                            fontWeight: 600,
                            transition: 'all 0.2s'
                          }}
                        >
                          {isDeletingAccount ? 'Purging Account Data...' : 'Purge Data & Delete Account'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 8. CUSTOMIZE TAB (THEME & PREFERENCES) */}
            {activeTab === 'customize' && (
              <div className="dashboard-tab-panel">
                <h3 className="heading-sm mb-xs">Theme & Appearance Settings</h3>
                <p className="caption mute mb-lg">Personalize your dashboard interface theme, layout density, and default section displays.</p>

                <div className="two-column-responsive-grid" style={{ gap: '28px' }}>
                  {/* Theme Mode Selector Card */}
                  <div style={{ background: 'var(--surface-card)', border: '1px solid var(--hairline)', borderRadius: '12px', padding: '28px' }}>
                    <h4 className="body-md font-semibold mb-xs" style={{ color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Sun size={18} style={{ color: 'var(--accent-orange)' }} /> Interface Color Mode
                    </h4>
                    <p className="caption mute mb-lg" style={{ lineHeight: '1.5' }}>Choose your preferred color theme for the dashboard workspace.</p>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', marginBottom: '24px' }}>
                      {/* Dark Theme Option */}
                      <div
                        className={`hover-lift ${themeMode === 'dark' ? 'border-strong' : ''}`}
                        onClick={() => setThemeMode('dark')}
                        style={{
                          background: '#0c0c0e',
                          border: `2px solid ${themeMode === 'dark' ? 'var(--accent-orange)' : 'var(--hairline-strong)'}`,
                          borderRadius: '10px',
                          padding: '16px 12px',
                          textAlign: 'center',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '8px'
                        }}
                      >
                        <Moon size={22} style={{ color: themeMode === 'dark' ? 'var(--accent-orange)' : 'var(--mute)' }} />
                        <span className="body-sm font-semibold" style={{ color: '#fff', fontSize: '13px' }}>Dark Mode</span>
                        <span className="caption mute" style={{ fontSize: '10px' }}>Deep Slate</span>
                      </div>

                      {/* Light Theme Option */}
                      <div
                        className={`hover-lift ${themeMode === 'light' ? 'border-strong' : ''}`}
                        onClick={() => setThemeMode('light')}
                        style={{
                          background: '#ffffff',
                          border: `2px solid ${themeMode === 'light' ? 'var(--accent-blue)' : 'rgba(0,0,0,0.12)'}`,
                          borderRadius: '10px',
                          padding: '16px 12px',
                          textAlign: 'center',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '8px'
                        }}
                      >
                        <Sun size={22} style={{ color: themeMode === 'light' ? 'var(--accent-blue)' : '#64748b' }} />
                        <span className="body-sm font-semibold" style={{ color: '#0f172a', fontSize: '13px' }}>Light Mode</span>
                        <span className="caption" style={{ color: '#64748b', fontSize: '10px' }}>Clean Paper</span>
                      </div>

                      {/* System Theme Option */}
                      <div
                        className={`hover-lift ${themeMode === 'system' ? 'border-strong' : ''}`}
                        onClick={() => setThemeMode('system')}
                        style={{
                          background: 'var(--surface-elevated)',
                          border: `2px solid ${themeMode === 'system' ? 'var(--accent-green)' : 'var(--hairline-strong)'}`,
                          borderRadius: '10px',
                          padding: '16px 12px',
                          textAlign: 'center',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '8px'
                        }}
                      >
                        <Monitor size={22} style={{ color: themeMode === 'system' ? 'var(--accent-green)' : 'var(--mute)' }} />
                        <span className="body-sm font-semibold" style={{ color: 'var(--ink)', fontSize: '13px' }}>System Sync</span>
                        <span className="caption mute" style={{ fontSize: '10px' }}>Auto Match OS</span>
                      </div>
                    </div>

                    <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--hairline)', padding: '12px 16px', borderRadius: '8px' }}>
                      <p className="caption mute" style={{ margin: 0, fontSize: '11px', lineHeight: 1.5 }}>
                        💡 <strong>Active Theme:</strong> Currently set to <strong style={{ color: 'var(--ink)' }}>{themeMode.toUpperCase()}</strong>. Preference is automatically remembered across your sessions.
                      </p>
                    </div>
                  </div>

                  {/* Document Section Showcase Preferences Card */}
                  <div style={{ background: 'var(--surface-card)', border: '1px solid var(--hairline)', borderRadius: '12px', padding: '28px' }}>
                    <h4 className="body-md font-semibold mb-xs" style={{ color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Layers size={18} style={{ color: 'var(--accent-blue)' }} /> Document & Template Layout Preferences
                    </h4>
                    <p className="caption mute mb-lg" style={{ lineHeight: '1.5' }}>Configure whether ready-made templates appear inside the main Documents section for quick creation.</p>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--hairline)', borderRadius: '10px' }}>
                        <div>
                          <p className="body-sm font-semibold" style={{ color: 'var(--ink)', margin: '0 0 2px' }}>Show Ready-Made Templates in Documents Section</p>
                          <p className="caption mute" style={{ margin: 0, fontSize: '11px' }}>Displays a quick agreement template gallery at the top of your Documents tab for 1-click creation.</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowTemplatesInDocs(!showTemplatesInDocs)}
                          style={{
                            width: '44px',
                            height: '24px',
                            borderRadius: '12px',
                            background: showTemplatesInDocs ? 'var(--accent-green)' : 'rgba(255,255,255,0.1)',
                            border: 'none',
                            position: 'relative',
                            cursor: 'pointer',
                            transition: 'background 0.2s'
                          }}
                        >
                          <span
                            style={{
                              position: 'absolute',
                              top: '2px',
                              left: showTemplatesInDocs ? '22px' : '2px',
                              width: '20px',
                              height: '20px',
                              borderRadius: '50%',
                              background: '#000',
                              transition: 'left 0.2s'
                            }}
                          />
                        </button>
                      </div>

                      <div style={{ padding: '16px', background: 'rgba(59, 158, 255, 0.05)', border: '1px solid rgba(59, 158, 255, 0.15)', borderRadius: '10px' }}>
                        <h5 className="body-sm font-semibold" style={{ color: 'var(--accent-blue)', margin: '0 0 4px' }}>Custom White-Label Branding</h5>
                        <p className="caption mute" style={{ margin: '0 0 10px', fontSize: '11px', lineHeight: 1.5 }}>Want to upload your agency logo and configure custom client signing colors?</p>
                        <button
                          onClick={() => setActiveTab('branding')}
                          className="button-primary"
                          style={{ height: '32px', fontSize: '11px', padding: '0 14px', background: 'var(--accent-blue)', color: '#fff' }}
                        >
                          Open Custom Branding →
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}



            {/* SIMULATED UPGRADE MODAL */}
            {
              showUpgradeModal && (
                <div className="modal-overlay" style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(12px)', zIndex: 9999 }} onClick={() => setShowUpgradeModal(false)}>
                  <div
                    className="modal-card"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="upgrade-modal-title"
                    style={{
                      maxWidth: '420px',
                      padding: '32px',
                      position: 'relative',
                      background: 'rgba(10, 10, 12, 0.96)',
                      border: '1px solid rgba(255, 255, 255, 0.08)',
                      textAlign: 'center'
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      onClick={() => setShowUpgradeModal(false)}
                      style={{ position: 'absolute', top: '20px', right: '20px', color: 'var(--mute)', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--hairline)' }}
                      className="button-ghost"
                      aria-label="Close modal"
                    >
                      <X size={16} />
                    </button>

                    <div style={{
                      background: 'rgba(255, 128, 31, 0.1)',
                      border: '1px solid rgba(255, 128, 31, 0.2)',
                      color: 'var(--accent-orange)',
                      width: '56px',
                      height: '56px',
                      borderRadius: '14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      margin: '0 auto 20px'
                    }}>
                      <Users size={24} />
                    </div>

                    <h3 id="upgrade-modal-title" className="heading-md" style={{ marginBottom: '8px', fontSize: '20px', letterSpacing: '-0.5px' }}>
                      {currentUser?.email === OWNER_EMAIL ? 'Switch Plan' : 'Upgrade Plan'}
                    </h3>
                    <p className="caption mute mb-lg" style={{ lineHeight: '1.5' }}>
                      {currentUser?.email === OWNER_EMAIL ? (
                        <>
                          Collaborating with colleagues on document onboarding flows is a premium feature. Since you are the site Owner, you can switch your plan instantly for free.
                        </>
                      ) : (
                        <>
                          Collaborating with colleagues on document onboarding flows is a premium feature. Upgrade to the <strong>Agency</strong> or <strong>Business</strong> tier to add team members to your roster.
                        </>
                      )}
                    </p>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '24px' }}>
                      <button
                        onClick={() => {
                          setShowUpgradeModal(false);
                          navigate('/#pricing');
                        }}
                        className="button-primary w-full"
                        style={{
                          height: '40px',
                          background: 'var(--accent-orange)',
                          color: 'black',
                          fontWeight: 600,
                          boxShadow: '0 0 15px rgba(255,128,31,0.2)'
                        }}
                      >
                        {currentUser?.email === OWNER_EMAIL ? 'Switch Plan (Owner Bypass)' : 'View Pricing Plans'}
                      </button>
                      <button
                        onClick={() => setShowUpgradeModal(false)}
                        className="button-ghost w-full"
                        style={{ height: '40px' }}
                      >
                        Maybe Later
                      </button>
                    </div>
                  </div>
                </div>
              )
            }

            {showAppealModal && selectedAppealReq && (
              <EmailContactModal
                isOpen={showAppealModal}
                onClose={() => {
                  setShowAppealModal(false);
                  setSelectedAppealReq(null);
                }}
                email={SUPPORT_EMAIL}
                title="Appeal Subscription Rejection"
                description={`Appeal the rejection of your upgrade request for the ${selectedAppealReq.plan} tier.`}
                subject="Appeal Subscription Rejection"
                body={`Hello,\n\nmy UPI transaction reference ${selectedAppealReq.transaction_id} for plan ${selectedAppealReq.plan} was rejected.\n\nI believe this was a mistake because...\n\n[Explain details here]`}
              />
            )}

            {showPendingContactModal && selectedPendingReq && (
              <EmailContactModal
                isOpen={showPendingContactModal}
                onClose={() => {
                  setShowPendingContactModal(false);
                  setSelectedPendingReq(null);
                }}
                email={SUPPORT_EMAIL}
                title="Contact Support"
                description={`Follow up on your pending upgrade request to the ${selectedPendingReq.plan} tier.`}
                subject="Pending Subscription Status"
                body={`Hello,\n\nIt has been over 24 hours and my UPI transaction reference ${selectedPendingReq.transaction_id} for the ${selectedPendingReq.plan} plan is still pending.\n\nCould you please look into this and let me know the status of my upgrade?\n\nThank you.`}
              />
            )}

            {/* CREATE WORKSPACE MODAL */}
            {showCreateWorkspaceModal && (
              <div className="modal-overlay" style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(16px)', zIndex: 9999 }} onClick={() => { setShowCreateWorkspaceModal(false); setNewWorkspaceName(''); setCreateWorkspaceError(null); }}>
                <div
                  className="modal-card"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="create-workspace-modal-title"
                  style={{
                    maxWidth: '420px',
                    padding: '32px',
                    position: 'relative',
                    background: 'rgba(10, 10, 12, 0.96)',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    textAlign: 'left'
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    onClick={() => { setShowCreateWorkspaceModal(false); setNewWorkspaceName(''); setCreateWorkspaceError(null); }}
                    style={{ position: 'absolute', top: '20px', right: '20px', color: 'var(--mute)', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--hairline)' }}
                    className="button-ghost"
                    aria-label="Close modal"
                  >
                    <X size={16} />
                  </button>

                  <div style={{
                    background: 'rgba(59, 158, 255, 0.1)',
                    border: '1px solid rgba(59, 158, 255, 0.2)',
                    color: 'var(--accent-blue)',
                    width: '56px',
                    height: '56px',
                    borderRadius: '14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 0 20px'
                  }}>
                    <Layers size={24} />
                  </div>

                  <h3 id="create-workspace-modal-title" className="heading-md" style={{ marginBottom: '8px', fontSize: '22px', letterSpacing: '-0.5px', color: 'var(--ink)' }}>
                    Create New Workspace
                  </h3>
                  <p className="caption mute mb-lg" style={{ lineHeight: '1.5' }}>
                    Workspaces isolate contracts, team rosters, and custom branding for different client divisions or organizations.
                  </p>

                  {createWorkspaceError && (
                    <div style={{ display: 'flex', gap: '8px', background: 'rgba(255, 32, 71, 0.08)', border: '1px solid rgba(255, 32, 71, 0.2)', padding: '10px 14px', borderRadius: '8px', marginBottom: '16px', color: 'var(--accent-red)' }} className="caption">
                      <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span>{createWorkspaceError}</span>
                    </div>
                  )}

                  <form onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newWorkspaceName.trim()) return;
                    setIsCreatingWorkspace(true);
                    setCreateWorkspaceError(null);
                    try {
                      await db.createWorkspace(newWorkspaceName.trim());
                      setShowCreateWorkspaceModal(false);
                      setNewWorkspaceName('');
                    } catch (err: any) {
                      setCreateWorkspaceError(err.message || "Failed to create workspace.");
                    } finally {
                      setIsCreatingWorkspace(false);
                    }
                  }} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <label htmlFor="new-workspace-name" className="caption mute font-medium">Workspace Name</label>
                      <input
                        type="text"
                        id="new-workspace-name"
                        className="text-input"
                        placeholder="e.g. Acme Corp Portal"
                        value={newWorkspaceName}
                        onChange={(e) => setNewWorkspaceName(e.target.value)}
                        disabled={isCreatingWorkspace}
                        required
                        autoFocus
                        style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', width: '100%', height: '38px' }}
                      />
                    </div>

                    <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                      <button
                        type="button"
                        onClick={() => { setShowCreateWorkspaceModal(false); setNewWorkspaceName(''); setCreateWorkspaceError(null); }}
                        className="button-ghost"
                        style={{ flex: 1, height: '40px' }}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="button-primary"
                        disabled={isCreatingWorkspace || !newWorkspaceName.trim()}
                        style={{ flex: 1, height: '40px' }}
                      >
                        {isCreatingWorkspace ? 'Creating...' : 'Create Workspace'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {multiLinkModal.show && (
              <div className="modal-overlay" onClick={() => setMultiLinkModal({ show: false, links: [] })}>
                <div
                  className="modal-content"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="multilink-modal-title"
                  onClick={e => e.stopPropagation()}
                  style={{ width: '480px', padding: '32px' }}
                >
                  <button className="modal-close" onClick={() => setMultiLinkModal({ show: false, links: [] })} aria-label="Close modal">
                    <X size={20} />
                  </button>
                  <h3 id="multilink-modal-title" className="heading-md" style={{ marginBottom: '8px', fontSize: '22px' }}>Copy Signing Links</h3>
                  <p className="caption mute mb-lg">
                    This document has multiple signer groups. Copy the respective links to share.
                  </p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '400px', overflowY: 'auto', paddingRight: '8px' }}>
                    {multiLinkModal.links.map((linkData, idx) => (
                      <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <label htmlFor={`multilink-input-${idx}`} className="caption font-medium" style={{ color: 'var(--ink)' }}>{linkData.name}</label>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <input
                            type="text"
                            id={`multilink-input-${idx}`}
                            readOnly
                            className="text-input"
                            value={linkData.url}
                            style={{ flex: 1, background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', fontSize: '13px', height: '38px' }}
                          />
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(linkData.url);
                              showAlert(`${linkData.name} copied to clipboard!`, "success", "Link Copied");
                            }}
                            className="button-primary"
                            style={{ height: '38px', padding: '0 16px', fontSize: '13px' }}
                          >
                            Copy
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={() => setMultiLinkModal({ show: false, links: [] })}
                    className="button-outline w-full"
                    style={{ marginTop: '24px', height: '42px' }}
                  >
                    Close
                  </button>
                </div>
              </div>
            )}

            {alertConfig && alertConfig.show && (
              <div className="modal-overlay" style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(12px)', zIndex: 99999 }} onClick={() => setAlertConfig(null)}>
                <div
                  className="modal-card"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="alert-dialog-title"
                  style={{ maxWidth: '400px', padding: '32px', background: 'rgba(10, 10, 12, 0.98)', border: '1px solid var(--hairline-strong)', position: 'relative' }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <h3 id="alert-dialog-title" className="heading-md" style={{ marginBottom: '12px', color: alertConfig.type === 'error' ? 'var(--accent-red)' : alertConfig.type === 'success' ? 'var(--accent-green)' : 'var(--ink)' }}>{alertConfig.title}</h3>
                  <p className="body-sm mute" style={{ marginBottom: '24px', lineHeight: '1.6' }}>{alertConfig.message}</p>
                  <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                    {alertConfig.isConfirm && (
                      <button className="button-ghost" onClick={() => setAlertConfig(null)} style={{ height: '38px', padding: '0 16px' }}>Cancel</button>
                    )}
                    <button
                      className="button-primary"
                      onClick={() => {
                        if (alertConfig.onConfirm) alertConfig.onConfirm();
                        setAlertConfig(null);
                      }}
                      style={{ height: '38px', padding: '0 20px', background: alertConfig.type === 'error' ? 'var(--accent-red)' : undefined, color: alertConfig.type === 'error' ? 'white' : undefined }}
                    >
                      Confirm
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Document Journey Audit Modal */}
            <DocumentJourneyModal
              show={showJourneyModal}
              doc={selectedDocForJourney}
              onClose={() => { setShowJourneyModal(false); setSelectedDocForJourney(null); }}
            />

            {/* Template Document Preview Modal */}
            <TemplatePreviewModal
              show={showTemplatePreviewModal}
              template={selectedTemplateForPreview}
              onClose={() => { setShowTemplatePreviewModal(false); setSelectedTemplateForPreview(null); }}
              onUseTemplate={(tmplName, tmplId, customClauses) => {
                setShowTemplatePreviewModal(false);
                setSelectedTemplateForPreview(null);
                handleCreateFromTemplate(tmplName, tmplId, customClauses);
              }}
              isCreating={Boolean(creatingTemplateId)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
