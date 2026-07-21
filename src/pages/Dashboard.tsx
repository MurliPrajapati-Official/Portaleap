import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDropzone } from 'react-dropzone';
import { db, User, Document, Template, TeamMember, ActivityLog } from '../lib/db';
import { supabase, OWNER_EMAIL, SUPPORT_EMAIL } from '../lib/supabase';
import { generateSignature } from '../lib/utils';
import { EmailContactModal } from '../components/EmailContactModal';
import {
  FileText,
  CheckCircle,
  Clock,
  UploadCloud,
  Layers,
  Users,
  Activity,
  UserPlus,
  Copy,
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
  LogOut,
  Home,
  CreditCard,
  Plus,
  AlertCircle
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
  const [activeTab, setActiveTab] = useState<'documents' | 'templates' | 'team' | 'activity' | 'branding' | 'approvals' | 'profile'>(
    (tabParam === 'profile' || tabParam === 'branding' || tabParam === 'team' || tabParam === 'activity' || tabParam === 'templates' || tabParam === 'approvals') 
      ? tabParam as any
      : 'documents'
  );

  // Sidebar collapsible and responsive drawer states
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('portaleap_sidebar_collapsed') === 'true';
  });
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  
  // Multi-link Modal
  const [multiLinkModal, setMultiLinkModal] = useState<{ show: boolean, links: {name: string, url: string}[] }>({ show: false, links: [] });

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

  // Tab-specific loaders
  const loadDocuments = useCallback(async () => {
    try {
      const docsList = await db.getDocuments();
      setDocs(docsList);
    } catch (err) {
      console.error("Failed to load documents:", err);
    }
  }, []);

  const loadTemplates = useCallback(async () => {
    try {
      const templatesList = await db.getTemplates();
      setTemplates(templatesList);
    } catch (err) {
      console.error("Failed to load templates:", err);
    }
  }, []);

  const loadTeamMembers = useCallback(async () => {
    try {
      const teamList = await db.getTeamMembers();
      setTeamMembers(teamList);
    } catch (err) {
      console.error("Failed to load team roster:", err);
    }
  }, []);

  const loadActivityLogs = useCallback(async () => {
    try {
      const logsList = await db.getActivityLogs();
      setActivities(logsList);
    } catch (err) {
      console.error("Failed to load activity logs:", err);
    }
  }, []);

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

  // Load active tab data on demand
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
      loadData();
    };

    window.addEventListener('workspace-switched', handleSwitch);
    window.addEventListener('plan-updated', handleSwitch);

    // Setup conditional visual status polling loop on localhost
    const intervalId = setInterval(async () => {
      if (!activeWorkspace) return;

      try {
        // Only poll documents if we are viewing documents or activity analytics
        if (activeTab === 'documents' || activeTab === 'activity') {
          const freshDocs = await db.getDocuments();
          setDocs(freshDocs);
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
    }, 4000);

    return () => {
      window.removeEventListener('workspace-switched', handleSwitch);
      window.removeEventListener('plan-updated', handleSwitch);
      clearInterval(intervalId);
    };
  }, [loadData, activeTab, activeWorkspace, myRequests]);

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
    showConfirm("Are you sure you want to delete this document?", async () => {
      try {
        await db.deleteDocument(docId);
        setDocs(prev => prev.filter(d => d.id !== docId));
        const newLog = await db.addActivityLog({
          event: `Draft document deleted from active repository`,
          type: 'document'
        });
        setActivities(prev => [newLog, ...prev]);
      } catch (err) {
        console.error(err);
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

  // Clone Template Action
  const handleUseTemplate = async (templateName: string) => {
    try {
      const user = await db.getUser();
      if (!user) {
        showAlert("Please log in to use templates", "error");
        return;
      }

      const clonedTitle = `${templateName} (Cloned Draft)`;
      const doc = await db.createDocument(user.id, clonedTitle);

      // Seed a few default tags for template preview
      await db.addTag(doc.id, 'signature', 120, 720, 160, 48, 1);
      await db.addTag(doc.id, 'date', 340, 720, 140, 36, 1);
      await db.addTag(doc.id, 'text', 120, 640, 200, 36, 1);

      // Update logs
      const newLog = await db.addActivityLog({
        event: `Template contract "${templateName}" successfully cloned and saved as Draft`,
        type: 'template'
      });
      setActivities(prev => [newLog, ...prev]);

      // Redirect to builder
      navigate(`/builder/${doc.id}`);
    } catch (err: any) {
      console.error(err);
      showAlert("Failed to clone contract template: " + err.message, "error");
    }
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
          <div className="sidebar-brand" style={{ cursor: 'pointer' }} onClick={() => navigate('/')} title="Go to Website Home">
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
        <div className="sidebar-workspace-section">
          <div className="sidebar-workspace-wrapper">
            <div className="sidebar-avatar workspace-avatar" title={`Active Workspace: ${activeWorkspace?.name || ''}`}>
              {getWorkspaceMonogram(activeWorkspace?.name)}
            </div>
            <div className="sidebar-workspace-select-container">
              <select
                value={activeWorkspace?.id || ''}
                onChange={async (e) => {
                  const val = e.target.value;
                  if (val === '__new__') {
                    // Reset select value so it doesn't stay selected on "+ Create Workspace"
                    e.target.value = activeWorkspace?.id || '';
                    setShowCreateWorkspaceModal(true);
                  } else {
                    await db.switchWorkspace(val);
                  }
                }}
                className="sidebar-workspace-select"
              >
                {workspaces.map(w => (
                  <option key={w.id} value={w.id} style={{ background: '#0a0a0c', color: 'var(--ink)' }}>
                    {w.name}
                  </option>
                ))}
                {(currentPlan === 'Agency' || currentUser?.email === OWNER_EMAIL) && (
                  <option value="__new__" style={{ background: '#0a0a0c', color: 'var(--accent-blue)', fontWeight: 'bold' }}>
                    + Create Workspace
                  </option>
                )}
              </select>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="sidebar-nav">
          <button 
            className="sidebar-nav-item"
            onClick={() => navigate('/')}
            style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', borderRadius: '0', paddingBottom: '12px', marginBottom: '8px' }}
          >
            <Home size={18} style={{ color: 'var(--accent-orange)' }} />
            <span className="sidebar-nav-label" style={{ fontWeight: 600 }}>Portal Website</span>
            <span className="sidebar-tooltip">Website Home</span>
          </button>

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

          <button 
            className={`sidebar-nav-item ${activeTab === 'branding' ? 'active' : ''}`}
            onClick={() => { setActiveTab('branding'); setIsMobileSidebarOpen(false); }}
          >
            <Palette size={18} />
            <span className="sidebar-nav-label">Custom Branding</span>
            <span className="sidebar-tooltip">Custom Branding</span>
          </button>

          <button 
            className={`sidebar-nav-item ${activeTab === 'profile' ? 'active' : ''}`}
            onClick={() => { setActiveTab('profile'); setIsMobileSidebarOpen(false); }}
          >
            <UserIcon size={18} />
            <span className="sidebar-nav-label">Profile & Security</span>
            <span className="sidebar-tooltip">Profile & Security</span>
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

          <button 
            className="sidebar-nav-item"
            onClick={() => navigate('/#pricing')}
            style={{ borderTop: '1px solid rgba(255,255,255,0.04)', borderRadius: '0', paddingTop: '12px', marginTop: '8px' }}
          >
            <CreditCard size={18} style={{ color: 'var(--accent-blue)' }} />
            <span className="sidebar-nav-label">Pricing & Plans</span>
            <span className="sidebar-tooltip">Pricing & Plans</span>
          </button>
        </nav>

        {/* Footer profile card */}
        <div className="sidebar-footer">
          <div className="sidebar-profile-widget">
            <div className="sidebar-avatar" style={{ background: 'linear-gradient(135deg, var(--accent-orange) 0%, #ff5e3a 100%)', color: 'black' }}>
              {currentUser?.email ? currentUser.email.charAt(0).toUpperCase() : 'U'}
            </div>
            
            <div className="sidebar-profile-info">
              <span className="sidebar-profile-email" title={currentUser?.email || ''}>
                {currentUser?.email || 'User'}
              </span>
              <span className="sidebar-profile-tier">
                {currentPlan} Tier
              </span>
            </div>

            <button 
              onClick={handleLogout}
              className="button-ghost"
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
                borderRadius: '50%'
              }}
              title="Log out"
            >
              <LogOut size={16} />
            </button>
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
             <h2 className="heading-sm" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '10px', fontSize: '17px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>
              {activeTab === 'documents' && <><FileText size={18} style={{ color: 'var(--accent-orange)', flexShrink: 0 }} /> Documents Repository</>}
              {activeTab === 'templates' && <><Layers size={18} style={{ color: 'var(--accent-blue)', flexShrink: 0 }} /> Global Templates</>}
              {activeTab === 'team' && <><Users size={18} style={{ color: 'var(--accent-green)', flexShrink: 0 }} /> Team Roster</>}
              {activeTab === 'activity' && <><Activity size={18} style={{ color: 'var(--accent-blue)', flexShrink: 0 }} /> Analytics & Audit Trail</>}
              {activeTab === 'branding' && <><Palette size={18} style={{ color: 'var(--accent-orange)', flexShrink: 0 }} /> Custom White-Labeling</>}
              {activeTab === 'profile' && <><UserIcon size={18} style={{ color: 'var(--mute)', flexShrink: 0 }} /> Profile & Credentials</>}
              {activeTab === 'approvals' && <><Shield size={18} style={{ color: 'var(--accent-red)', flexShrink: 0 }} /> UPI Approvals Queue ({pendingRequests.length})</>}
            </h2>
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
        <div className="dashboard-grid" style={{ animation: 'fadeIn 0.25s ease-out' }}>
          <div {...getRootProps()} className="doc-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed', borderColor: isDragActive ? 'var(--accent-blue)' : 'var(--hairline-strong)', cursor: 'pointer', background: isDragActive ? 'rgba(59, 158, 255, 0.05)' : 'var(--surface-card)' }}>
            <input {...getInputProps()} />
            {isUploading ? (
              <p className="mute">Uploading...</p>
            ) : (
              <>
                <UploadCloud size={32} className="mute mb-sm" />
                <h3 className="heading-sm">Upload Document</h3>
                <p className="caption mute text-center mt-xs">Drag & drop a PDF here, or click to select</p>
              </>
            )}
          </div>

          <div 
            className="doc-card" 
            onClick={!isCreatingBlank ? handleCreateBlankDocument : undefined}
            style={{ 
              display: 'flex', 
              flexDirection: 'column', 
              alignItems: 'center', 
              justifyContent: 'center', 
              borderStyle: 'dashed', 
              borderColor: 'var(--hairline-strong)', 
              cursor: isCreatingBlank ? 'default' : 'pointer', 
              background: 'var(--surface-card)',
              opacity: isCreatingBlank ? 0.7 : 1
            }}
          >
            {isCreatingBlank ? (
              <p className="mute">Creating...</p>
            ) : (
              <>
                <Plus size={32} className="mute mb-sm" />
                <h3 className="heading-sm">Create Blank Document</h3>
                <p className="caption mute text-center mt-xs">Start from a clean slate and add your own text</p>
              </>
            )}
          </div>

          {docs.map(doc => {
            const isOwner = doc.owner_id === currentUser?.id;
            return (
              <div 
                className="doc-card" 
                key={doc.id} 
                onClick={() => {
                  if (isOwner) {
                    if (doc.status === 'Draft') {
                      navigate(`/builder/${doc.id}`);
                    } else {
                      navigate(`/view/${doc.id}`);
                    }
                  } else {
                    if (doc.status === 'Sent' && doc.recipient_token) {
                      navigate(`/sign?token=${doc.recipient_token}`);
                    } else {
                      navigate(`/view/${doc.id}`);
                    }
                  }
                }}
                style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', position: 'relative' }}
              >
                <div>
                  <div className="document-card-header">
                    <h3 className="heading-sm" style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '70%' }}>
                      <FileText size={18} style={{ flexShrink: 0 }} /> {doc.title}
                    </h3>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      {!isOwner && (
                        <span className="section-eyebrow blue" style={{ margin: 0, fontSize: '10px' }}>
                          Received
                        </span>
                      )}
                      <span className="section-eyebrow" style={{ 
                        margin: 0, 
                        fontSize: '10px',
                        color: getStatusColor(doc.status), 
                        borderColor: getStatusColor(doc.status) === 'var(--mute)' ? 'var(--hairline-strong)' : getStatusColor(doc.status) + '35', 
                        background: getStatusColor(doc.status) === 'var(--mute)' ? 'rgba(255,255,255,0.02)' : getStatusColor(doc.status) + '12' 
                      }}>
                        {doc.status}
                      </span>
                    </div>
                  </div>
                  <p className="caption mute mt-xs">Created: {new Date(doc.created_at).toLocaleDateString()}</p>
                </div>

                <div className="document-card-actions mt-md">
                  <div className="document-card-button-group">
                    {isOwner ? (
                      <>
                        {doc.status === 'Signed' && (
                          <button className="button-ghost" style={{ height: '38px', fontSize: '13px', padding: '0 12px' }} onClick={(e) => { e.stopPropagation(); navigate(`/view/${doc.id}`); }}>
                            <CheckCircle size={14} style={{ marginRight: '4px', color: 'var(--accent-green)' }} /> View Signed
                          </button>
                        )}
                        {doc.status === 'Sent' && (
                          <div className="document-card-button-group" onClick={(e) => e.stopPropagation()}>
                            <button className="button-outline" style={{ height: '38px', fontSize: '13px', padding: '0 12px' }} onClick={(e) => { e.stopPropagation(); navigate(`/builder/${doc.id}`); }}>
                              <Clock size={14} style={{ marginRight: '4px' }} /> Edit
                            </button>
                            <button className="button-ghost" style={{ height: '38px', fontSize: '13px', padding: '0 12px' }} onClick={() => navigate(`/view/${doc.id}`)}>
                              View Doc
                            </button>
                            <button className="button-outline" style={{ height: '38px', fontSize: '13px', padding: '0 12px', borderColor: 'var(--accent-orange)', color: 'var(--accent-orange)' }} onClick={() => copySentLink(doc.id)}>
                              Copy Link
                            </button>
                          </div>
                        )}
                        {doc.status === 'Draft' && (
                          <button className="button-outline" style={{ height: '38px', fontSize: '13px', padding: '0 12px' }} onClick={(e) => { e.stopPropagation(); navigate(`/builder/${doc.id}`); }}>
                            <Clock size={14} style={{ marginRight: '4px' }} /> Edit Draft
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        {doc.recipient_token && doc.status === 'Sent' && (
                          <button className="button-primary" style={{ height: '38px', fontSize: '13px', padding: '0 16px' }} onClick={(e) => { e.stopPropagation(); navigate(`/sign?token=${doc.recipient_token}`); }}>
                            🖊️ Sign Document
                          </button>
                        )}
                        {doc.status === 'Signed' && (
                          <button className="button-ghost" style={{ height: '38px', fontSize: '13px', padding: '0 12px' }} onClick={(e) => { e.stopPropagation(); navigate(`/view/${doc.id}`); }}>
                            <CheckCircle size={14} style={{ marginRight: '4px', color: 'var(--accent-green)' }} /> View Signed
                          </button>
                        )}
                      </>
                    )}
                  </div>
                  {isOwner && (
                    <button
                      className="button-ghost"
                      style={{ height: '38px', width: '38px', padding: 0, color: 'var(--accent-red)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                      onClick={(e) => { e.stopPropagation(); handleDeleteDoc(doc.id); }}
                      title="Delete Document"
                      aria-label="Delete Document"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 2. TEMPLATES TAB */}
      {activeTab === 'templates' && (
        <div className="dashboard-grid" style={{ animation: 'fadeIn 0.25s ease-out' }}>
          {templates.map(t => (
            <div key={t.id} className="doc-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%' }}>
              <div>
                <span className="caption font-medium" style={{ color: 'var(--accent-blue)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{t.category}</span>
                <h3 className="heading-sm mt-xs" style={{ fontSize: '18px' }}>{t.name}</h3>
                <p className="caption mute mt-sm" style={{ lineHeight: '1.5' }}>{t.description}</p>
              </div>
              <button className="button-outline w-full mt-lg" onClick={() => handleUseTemplate(t.name)} style={{ height: '34px', fontSize: '12px' }}>
                <Copy size={12} style={{ marginRight: '6px' }} /> Clone & Edit Template
              </button>
            </div>
          ))}
        </div>
      )}

{/* 3. TEAM MEMBERS TAB */ }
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

{/* 4. ACTIVITY LOGS TAB */ }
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
          
          {/* Header & Time Filter */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
            <div>
              <h3 className="heading-sm">Activity Dashboard</h3>
              <p className="caption mute mt-xs">Real-time statistics & visual conversion pipeline metrics.</p>
            </div>
            
            {/* Time filter selectors */}
            <div style={{ display: 'flex', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--hairline)', padding: '2px', borderRadius: '8px' }}>
              {(['1w', '1m', '3m', '5m'] as const).map(range => (
                <button
                  key={range}
                  onClick={() => setTimeRange(range)}
                  style={{
                    height: '28px',
                    padding: '0 12px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    background: timeRange === range ? 'var(--primary)' : 'transparent',
                    color: timeRange === range ? 'var(--primary-on)' : 'var(--mute)',
                    border: 'none',
                    transition: 'all 0.15s'
                  }}
                >
                  {range === '1w' ? '1 Week' : range === '1m' ? '1 Month' : range === '3m' ? '3 Months' : '5 Months'}
                </button>
              ))}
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
            const height = 160;
            
            const createdPoints = chartIntervals.map((item, idx) => {
              const x = (idx / (chartIntervals.length - 1)) * 430 + 35;
              const y = 135 - (item.created / maxVal) * 105;
              return { x, y };
            });
            const createdPath = createdPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
            const createdAreaPath = `${createdPath} L ${createdPoints[createdPoints.length - 1].x} 135 L ${createdPoints[0].x} 135 Z`;

            const signedPoints = chartIntervals.map((item, idx) => {
              const x = (idx / (chartIntervals.length - 1)) * 430 + 35;
              const y = 135 - (item.signed / maxVal) * 105;
              return { x, y };
            });
            const signedPath = signedPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
            const signedAreaPath = `${signedPath} L ${signedPoints[signedPoints.length - 1].x} 135 L ${signedPoints[0].x} 135 Z`;

            // Filter audit logs list dynamically based on queries
            const filteredLogs = activities.filter(log => {
              const matchesSearch = log.event.toLowerCase().includes(logSearch.toLowerCase());
              const matchesType = logFilterType === 'all' || log.type === logFilterType;
              return matchesSearch && matchesType;
            });

            return (
              <>
                {/* Analytics Counters */}
                <div className="dashboard-analytics-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '20px' }}>
                  
                  <div style={{ background: 'var(--surface-card)', border: '1px solid var(--hairline)', borderRadius: '12px', padding: '20px 24px', position: 'relative', overflow: 'hidden' }}>
                    <div style={{ position: 'absolute', top: 0, right: 0, width: '4px', height: '100%', background: 'var(--accent-blue)' }} />
                    <span className="caption mute font-medium" style={{ textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Created</span>
                    <h3 className="display-xl mt-xs" style={{ fontSize: '32px', margin: '8px 0 2px' }}>{totalCreated}</h3>
                    <p className="caption mute" style={{ fontSize: '11px' }}>Documents drafted & sent in timeframe</p>
                  </div>
                  
                  <div style={{ background: 'var(--surface-card)', border: '1px solid var(--hairline)', borderRadius: '12px', padding: '20px 24px', position: 'relative', overflow: 'hidden' }}>
                    <div style={{ position: 'absolute', top: 0, right: 0, width: '4px', height: '100%', background: 'var(--accent-green)' }} />
                    <span className="caption mute font-medium" style={{ textTransform: 'uppercase', letterSpacing: '0.5px' }}>Documents Signed</span>
                    <h3 className="display-xl mt-xs" style={{ fontSize: '32px', margin: '8px 0 2px', color: 'var(--accent-green)' }}>{totalSigned}</h3>
                    <p className="caption mute" style={{ fontSize: '11px' }}>Successfully certified client signatures</p>
                  </div>

                  <div style={{ background: 'var(--surface-card)', border: '1px solid var(--hairline)', borderRadius: '12px', padding: '20px 24px', position: 'relative', overflow: 'hidden' }}>
                    <div style={{ position: 'absolute', top: 0, right: 0, width: '4px', height: '100%', background: 'var(--stone)' }} />
                    <span className="caption mute font-medium" style={{ textTransform: 'uppercase', letterSpacing: '0.5px' }}>Drafts & Pending</span>
                    <h3 className="display-xl mt-xs" style={{ fontSize: '32px', margin: '8px 0 2px' }}>{totalEmpty}</h3>
                    <p className="caption mute" style={{ fontSize: '11px' }}>Unsigned draft or active contracts</p>
                  </div>

                  <div style={{ background: 'var(--surface-card)', border: '1px solid var(--hairline)', borderRadius: '12px', padding: '20px 24px', position: 'relative', overflow: 'hidden' }}>
                    <div style={{ position: 'absolute', top: 0, right: 0, width: '4px', height: '100%', background: 'var(--accent-orange)' }} />
                    <span className="caption mute font-medium" style={{ textTransform: 'uppercase', letterSpacing: '0.5px' }}>Conversion Rate</span>
                    <h3 className="display-xl mt-xs" style={{ fontSize: '32px', margin: '8px 0 2px', color: 'var(--accent-orange)' }}>{completionRate}%</h3>
                    <p className="caption mute" style={{ fontSize: '11px' }}>Completed conversion funnel ratio</p>
                  </div>

                </div>

                {/* Visual Chart Card */}
                <div className="chart-card-responsive" style={{ background: 'var(--surface-card)', border: '1px solid var(--hairline)', borderRadius: '12px', padding: '24px 28px', overflow: 'hidden' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
                    <h4 className="body-md font-semibold" style={{ color: 'var(--ink)' }}>Activity Funnel Pipeline Trend</h4>
                    
                    {/* Legend */}
                    <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ display: 'inline-block', width: '10px', height: '10px', borderRadius: '50%', background: 'var(--accent-blue)' }} />
                        <span className="caption mute" style={{ fontSize: '11px' }}>Created</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ display: 'inline-block', width: '10px', height: '10px', borderRadius: '50%', background: 'var(--accent-green)' }} />
                        <span className="caption mute" style={{ fontSize: '11px' }}>Signed</span>
                      </div>
                    </div>
                  </div>

                  {/* SVG Chart */}
                  <div style={{ position: 'relative', width: '100%', height: `${height}px` }}>
                    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%" style={{ overflow: 'visible' }}>
                      
                      {/* Grid lines */}
                      <line x1="35" y1="30" x2="465" y2="30" stroke="rgba(255,255,255,0.03)" strokeWidth="1" strokeDasharray="3,3" />
                      <line x1="35" y1="65" x2="465" y2="65" stroke="rgba(255,255,255,0.03)" strokeWidth="1" strokeDasharray="3,3" />
                      <line x1="35" y1="100" x2="465" y2="100" stroke="rgba(255,255,255,0.03)" strokeWidth="1" strokeDasharray="3,3" />
                      <line x1="35" y1="135" x2="465" y2="135" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />

                      {/* Created Area & Stroke */}
                      <path d={createdAreaPath} fill="rgba(59, 158, 255, 0.04)" />
                      <path d={createdPath} fill="none" stroke="var(--accent-blue)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

                      {/* Signed Area & Stroke */}
                      <path d={signedAreaPath} fill="rgba(17, 255, 153, 0.03)" />
                      <path d={signedPath} fill="none" stroke="var(--accent-green)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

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
                            y="154" 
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
                      <text x="24" y="33" fill="var(--mute)" fontSize="8" textAnchor="end" opacity="0.6">{maxVal}</text>
                      <text x="24" y="85" fill="var(--mute)" fontSize="8" textAnchor="end" opacity="0.6">{Math.round(maxVal / 2)}</text>
                      <text x="24" y="138" fill="var(--mute)" fontSize="8" textAnchor="end" opacity="0.6">0</text>

                    </svg>
                  </div>
                </div>

                {/* Filterable Audit Trail List */}
                <div style={{ background: 'var(--surface-card)', border: '1px solid var(--hairline)', borderRadius: '12px', padding: '28px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }}>
                    <h4 className="body-md font-semibold" style={{ color: 'var(--ink)' }}>Contract Audit Trail</h4>
                    
                    {/* Keyword search bar */}
                    <input 
                      type="text" 
                      placeholder="🔍 Search audit logs..." 
                      className="text-input" 
                      value={logSearch}
                      onChange={(e) => setLogSearch(e.target.value)}
                      style={{ 
                        maxWidth: '240px', 
                        height: '32px', 
                        fontSize: '12px', 
                        padding: '0 12px', 
                        background: 'rgba(255,255,255,0.02)', 
                        borderColor: 'rgba(255,255,255,0.08)' 
                      }} 
                    />
                  </div>

                  {/* Category Filter Pills */}
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '24px', borderBottom: '1px solid var(--divider-soft)', paddingBottom: '16px' }}>
                    {(['all', 'document', 'signing', 'invite', 'template'] as const).map(type => (
                      <button
                        key={type}
                        onClick={() => setLogFilterType(type)}
                        style={{
                          height: '26px',
                          padding: '0 12px',
                          borderRadius: '99px',
                          fontSize: '11px',
                          fontWeight: 500,
                          cursor: 'pointer',
                          background: logFilterType === type ? 'rgba(255, 255, 255, 0.08)' : 'transparent',
                          color: logFilterType === type ? 'var(--ink)' : 'var(--mute)',
                          border: logFilterType === type ? '1px solid rgba(255,255,255,0.15)' : '1px solid transparent',
                          transition: 'all 0.15s'
                        }}
                      >
                        {type === 'all' ? 'All Types' : type === 'document' ? '📄 Document Uploads' : type === 'signing' ? '✍️ Client Signings' : type === 'invite' ? '✉️ Team Invites' : '⚙️ Template Clones'}
                      </button>
                    ))}
                  </div>

                  {/* Logs list */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', position: 'relative', paddingLeft: '24px', minHeight: '120px' }}>
                    {/* Vertical timeline line */}
                    {filteredLogs.length > 0 && (
                      <div style={{ position: 'absolute', left: '7px', top: '8px', bottom: '8px', width: '1px', background: 'var(--hairline-strong)' }}></div>
                    )}

                    {filteredLogs.length > 0 ? (
                      <>
                        {filteredLogs.slice(0, visibleLogsCount).map(log => (
                          <div key={log.id} style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '4px', animation: 'fadeIn 0.2s ease-out' }}>
                            {/* Timeline Dot */}
                            <div style={{
                              position: 'absolute',
                              left: '-23px',
                              top: '6px',
                              width: '9px',
                              height: '9px',
                              borderRadius: '50%',
                              background: log.type === 'signing' ? 'var(--accent-green)' : log.type === 'document' ? 'var(--accent-blue)' : log.type === 'template' ? 'var(--accent-orange)' : 'var(--accent-yellow)',
                              boxShadow: `0 0 10px ${log.type === 'signing' ? 'var(--accent-green)' : 'var(--accent-blue)'}`
                            }}></div>

                            <p className="body-sm" style={{ color: 'var(--ink)', lineHeight: '1.4' }}>{log.event}</p>
                            <span className="caption mute" style={{ fontSize: '11px' }}>{log.time}</span>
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
          </div>
        </div>
      </div>
    </div>
  );
}
