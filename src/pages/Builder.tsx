import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { db, Tag } from '../lib/db';
import { X, ChevronLeft } from 'lucide-react';
import { OWNER_EMAIL } from '../lib/supabase';
import { PdfViewer } from '../components/PdfViewer';
import { generateSignature } from '../lib/utils';

export default function Builder() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [tags, setTags] = useState<Tag[]>([]);
  const [document, setDocument] = useState<any>(null);
  const [docDimensions, setDocDimensions] = useState({ width: 640, height: 900 });
  const [ownerPlan, setOwnerPlan] = useState<string>('Free');
  const [currentUser, setCurrentUser] = useState<any>(null);
  
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Placed tags dragging / repositioning states
  const [draggedTagId, setDraggedTagId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  // Custom Send Email states
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [clientEmail, setClientEmail] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<'standard' | 'invoice' | 'nda' | 'retainer'>('standard');
  const [isSending, setIsSending] = useState(false);
  const [sendSuccess, setSendSuccess] = useState(false);
  const [generatedGmailUrl, setGeneratedGmailUrl] = useState<string | null>(null);
  const [generatedMailtoUrl, setGeneratedMailtoUrl] = useState<string | null>(null);

  // Custom Tags and Overlays
  const [customTools, setCustomTools] = useState<{ name: string; placeholder: string }[]>([]);
  const [showCustomTagFormInline, setShowCustomTagFormInline] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [newTagPlaceholder, setNewTagPlaceholder] = useState('');

  // Link system states
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [isGeneratingLink, setIsGeneratingLink] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showSaveOptionsModal, setShowSaveOptionsModal] = useState(false);
  const [linkSuccess, setLinkSuccess] = useState(false);
  const [generatedLinks, setGeneratedLinks] = useState<{name: string, url: string}[]>([]);

  // Branding states
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null);
  const [branding, setBranding] = useState({ logoUrl: '', email: '' });
  const [alertConfig, setAlertConfig] = useState<{ show: boolean; title: string; message: string; type: 'success' | 'error' | 'warning' | 'info'; onConfirm?: () => void; isConfirm?: boolean } | null>(null);

  const showAlert = (message: string, type: 'success' | 'error' | 'warning' | 'info' = 'info', title: string = 'Notice') => {
    setAlertConfig({ show: true, title, message, type });
  };

  // Signer Groups (Agency Tier)
  const [signerGroups, setSignerGroups] = useState<{ id: string, name: string }[]>([]);
  const [newGroupInput, setNewGroupInput] = useState('');

  useEffect(() => {
    db.getUser().then(user => {
      if (!user) {
        navigate('/');
        return;
      }
      setCurrentUser(user);
      if (id) {
        db.getDocument(id).then(async (doc) => {
          if (!doc) {
            navigate('/dashboard');
            return;
          }
          const canEdit = await db.canEditDocument(doc.owner_id);
          if (!canEdit) {
            setAlertConfig({
              show: true,
              title: "Access Denied",
              message: "You do not have permission to edit this document.",
              type: "error",
              onConfirm: () => navigate('/dashboard')
            });
            return;
          }
          
          try {
            if (doc.file_url) {
              const signedFileUrl = await db.getSignedUrl(doc.file_url);
              setDocument({ ...doc, file_url: signedFileUrl });
            } else {
              setDocument(doc);
            }
          } catch (e) {
            console.error("Failed to get signed URL for builder document", e);
            setDocument(doc);
          }
          const plan = await db.getUserPlan(doc.owner_id);
          setOwnerPlan(plan);

          if (plan !== 'Free') {
            const settings = await db.getBrandingSettings(doc.owner_id);
            if (!settings.email) {
              const ownerEmail = await db.getUserEmail(doc.owner_id);
              settings.email = ownerEmail;
            }
            setBranding(settings);
          }
          
          // Initialize email defaults
          setEmailSubject(`✍️ Signature Requested: ${doc.title}`);
          setEmailBody(`Please review and digitally sign the attached agreement. Click the link below to securely access the document and complete the required signature fields.`);
        });
        db.getTags(id).then(fetchedTags => {
          setTags(fetchedTags);
          // Recreate signer groups from saved tags
          const groups = new Set<string>();
          fetchedTags.forEach(t => {
            if (t.group_id) groups.add(t.group_id);
          });
          if (groups.size > 0) {
            const rebuiltGroups = Array.from(groups).map(g => ({ id: g, name: g }));
            setSignerGroups(rebuiltGroups);
          }
        });
      }
    });
  }, [id, navigate]);

  useEffect(() => {
    const isAnyModalOpen = showEmailModal || showLinkModal || showSaveOptionsModal || (alertConfig && alertConfig.show);
    if (isAnyModalOpen) {
      window.document.body.style.overflow = 'hidden';
    } else {
      window.document.body.style.overflow = '';
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (alertConfig?.show) {
          setAlertConfig(null);
        } else {
          if (showEmailModal) { setShowEmailModal(false); setSendSuccess(false); }
          if (showLinkModal) { setShowLinkModal(false); setLinkSuccess(false); }
          if (showSaveOptionsModal) { setShowSaveOptionsModal(false); }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.document.body.style.overflow = '';
    };
  }, [showEmailModal, showLinkModal, showSaveOptionsModal, alertConfig]);

  const handleTagMouseDown = (e: React.MouseEvent, tagId: string, tagX: number, tagY: number) => {
    // If clicking delete button, do not trigger drag
    if ((e.target as HTMLElement).closest('.delete-btn')) return;

    e.preventDefault();
    setDraggedTagId(tagId);
    
    const canvas = window.document.getElementById('builder-document');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scale = docDimensions.width / rect.width;
    
    setDragOffset({
      x: e.clientX - rect.left - (tagX / scale),
      y: e.clientY - rect.top - (tagY / scale)
    });
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!draggedTagId) return;
      const canvas = window.document.getElementById('builder-document');
      if (!canvas) return;
      
      const rect = canvas.getBoundingClientRect();
      const scale = docDimensions.width / rect.width;
      let newX = (e.clientX - rect.left - dragOffset.x) * scale;
      let newY = (e.clientY - rect.top - dragOffset.y) * scale;
      
      // Bounding box constraints
      const tag = tags.find(t => t.id === draggedTagId);
      const tagWidth = tag?.width || 150;
      const tagHeight = tag?.height || 40;
      
      newX = Math.max(0, Math.min(newX, rect.width - tagWidth));
      newY = Math.max(0, Math.min(newY, rect.height - tagHeight));
      
      setTags(prev => prev.map(t => t.id === draggedTagId ? { ...t, x: newX, y: newY } : t));
    };

    const handleMouseUp = () => {
      setDraggedTagId(null);
    };

    if (draggedTagId) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [draggedTagId, dragOffset, tags]);

  const handleDragStart = (e: React.DragEvent, type: string) => {
    e.dataTransfer.setData('text/plain', type);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const type = e.dataTransfer.getData('text/plain');
    if (!type || !id) return;

    const canvas = window.document.getElementById('builder-document');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scale = docDimensions.width / rect.width;
    const x = (e.clientX - rect.left) * scale;
    const y = (e.clientY - rect.top) * scale;

    const newTag: Tag = {
      id: `temp_${Date.now()}`,
      document_id: id,
      type, x, y, width: 150, height: 40, page: currentPage
    };
    
    setTags([...tags, newTag]);
  };

  // Keyboard controls & click-to-add placement system
  const addTagDirectly = (type: string) => {
    if (!id) return;

    const canvas = window.document.getElementById('builder-document');
    const canvasContainer = window.document.getElementById('builder-canvas-container');

    let x = 100;
    let y = 100;

    if (canvas && canvasContainer) {
      const scrollTop = canvasContainer.scrollTop;
      const scrollLeft = canvasContainer.scrollLeft;
      const height = canvasContainer.clientHeight;
      const width = canvasContainer.clientWidth;

      // Position the tag exactly at the center of the user's current scroll viewport
      x = Math.max(20, Math.min(scrollLeft + width / 2 - 75, docDimensions.width - 170));
      y = Math.max(20, Math.min(scrollTop + height / 2 - 20, docDimensions.height - 60));
    }

    // Offset position iteratively if another tag sits precisely at this coordinate
    while (tags.some(t => Math.abs(t.x - x) < 5 && Math.abs(t.y - y) < 5)) {
      x += 15;
      y += 15;
    }

    const newTag: Tag = {
      id: `temp_${Date.now()}`,
      document_id: id,
      type, x, y, width: 150, height: 40, page: currentPage
    };

    setTags(prev => [...prev, newTag]);
    setSelectedTagId(newTag.id); // Autofocus newly placed tag for keyboard arrow nudges
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!selectedTagId) return;

      const activeEl = window.document.activeElement;
      if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT')) {
        return;
      }

      const tag = tags.find(t => t.id === selectedTagId);
      if (!tag) return;

      const step = e.shiftKey ? 10 : 2; // Shift key boosts speed (10px nudge) for fast positioning
      let moved = false;
      let newX = tag.x;
      let newY = tag.y;

      const canvas = window.document.getElementById('builder-document');
      const rect = canvas ? canvas.getBoundingClientRect() : { width: docDimensions.width, height: docDimensions.height };

      if (e.key === 'ArrowUp') {
        newY = Math.max(0, tag.y - step);
        moved = true;
        e.preventDefault();
      } else if (e.key === 'ArrowDown') {
        newY = Math.min(rect.height - tag.height, tag.y + step);
        moved = true;
        e.preventDefault();
      } else if (e.key === 'ArrowLeft') {
        newX = Math.max(0, tag.x - step);
        moved = true;
        e.preventDefault();
      } else if (e.key === 'ArrowRight') {
        newX = Math.min(rect.width - tag.width, tag.x + step);
        moved = true;
        e.preventDefault();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        removeTag(selectedTagId);
        setSelectedTagId(null);
        e.preventDefault();
      }

      if (moved) {
        setTags(prev => prev.map(t => t.id === selectedTagId ? { ...t, x: newX, y: newY } : t));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedTagId, tags, docDimensions]);

  const removeTag = (tagId: string) => {
    setTags(prev => prev.filter(t => t.id !== tagId));
  };

  const EMAIL_TEMPLATES = {
    standard: {
      name: 'Standard Contract Request',
      subject: '✍️ Signature Requested: [Document Title]',
      body: 'Please review and digitally sign the attached agreement. Click the link below to securely access the document and complete the required signature fields.'
    },
    invoice: {
      name: 'Invoice Signature & Approval',
      subject: '🧾 Action Required: Approve and Sign Invoice for [Document Title]',
      body: 'We have generated the official invoice for [Document Title]. Please review the billing line items, verify the payment terms, and sign below to approve and finalize this record.'
    },
    nda: {
      name: 'Mutual Non-Disclosure Agreement',
      subject: '🔒 Confidentiality: Mutual NDA Request for [Document Title]',
      body: 'Prior to our upcoming discussions, please review and execute the mutual Non-Disclosure Agreement for [Document Title]. This ensures both parties protect confidential details disclosed during our operations.'
    },
    retainer: {
      name: 'Service Retainer Agreement',
      subject: '🤝 Service Agreement: Retainer Terms for [Document Title]',
      body: 'Welcome! We are excited to collaborate. Please review the service agreement terms, project scope details, and recurring fee expectations in the retainer agreement below.'
    }
  };

  const handleTemplateChange = (templateType: 'standard' | 'invoice' | 'nda' | 'retainer') => {
    setSelectedTemplate(templateType);
    const tmpl = EMAIL_TEMPLATES[templateType];
    const docTitle = document?.title || 'Agreement';
    setEmailSubject(tmpl.subject.replace('[Document Title]', docTitle));
    setEmailBody(tmpl.body.replace('[Document Title]', docTitle));
  };



  const executeSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientEmail) {
      showAlert("Please enter a client email address.", "warning", "Missing Email");
      return;
    }
    
    setIsSending(true);
    try {
      // Check limit if currently in Draft status (since it will transition to Sent)
      if (document && document.status === 'Draft') {
        const sentCount = await db.getSentDocumentsCount(document.owner_id);
        const limit = ownerPlan === 'Free' ? 5 : ownerPlan === 'Starter' ? 100 : Infinity;
        if (sentCount >= limit) {
          const isOwner = currentUser?.email === OWNER_EMAIL;
          if (isOwner) {
            showAlert(`You have reached the limit of ${limit} sent documents for your ${ownerPlan} plan. As the Owner, please change your plan on the Home page pricing grid to continue testing.`, "warning", "Limit Reached");
          } else {
            showAlert(`You have reached the limit of ${limit} sent documents for your ${ownerPlan} plan. Please upgrade to send more documents.`, "warning", "Limit Reached");
          }
          setIsSending(false);
          return;
        }
      }

      // Save tags
      await db.clearTags(id!);
      for (const t of tags) {
        await db.addTag(id!, t.type, t.x, t.y, t.width, t.height, t.page, t.group_id);
      }
      
      // Create recipient
      const rec = await db.addRecipient(id!, clientEmail);
      const baseUrl = window.location.origin;
      let signUrl = `${baseUrl}/sign?token=${rec.token}`;
      if (ownerPlan !== 'Free') {
        signUrl += `&plan=${ownerPlan}`;
        if (branding.email) {
          signUrl += `&email=${encodeURIComponent(branding.email)}`;
        }
        let logoParam = '';
        if (branding.logoUrl) {
          logoParam = branding.logoUrl;
          const bucketUrl = 'storage/v1/object/public/documents/';
          const idx = logoParam.indexOf(bucketUrl);
          if (idx !== -1) {
            logoParam = logoParam.substring(idx + bucketUrl.length);
          }
          signUrl += `&logo=${encodeURIComponent(logoParam)}`;
        }
        const sig = await generateSignature(rec.token, ownerPlan, branding.email || '', logoParam);
        signUrl += `&sig=${sig}`;
      }
      
      // Format final body and send
      const plainTextMailBody = `${emailBody}\n\nReview & Sign Agreement: ${signUrl}`;
      
      const finalGmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(clientEmail)}&su=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(plainTextMailBody)}`;
      const finalMailtoUrl = `mailto:${clientEmail}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(plainTextMailBody)}`;
      
      setGeneratedGmailUrl(finalGmailUrl);
      setGeneratedMailtoUrl(finalMailtoUrl);

      // Mark as sent
      await db.updateDocumentStatus(id!, 'Sent');
      
      await db.addActivityLog({
        event: `Contract signature request link generated for client ${clientEmail}`,
        type: 'document'
      });
      
      window.open(finalGmailUrl, '_blank');
      setSendSuccess(true);
    } catch (err: any) {
      console.error(err);
      showAlert("Failed to generate signature request: " + err.message, "error", "Error");
    } finally {
      setIsSending(false);
    }
  };
  const handleSaveChanges = async () => {
    if (tags.length === 0) {
      showAlert("Please add at least one tag.", "warning", "No Tags");
      return;
    }
    
    setIsSaving(true);
    try {
      await db.clearTags(id!);
      for (const t of tags) {
        await db.addTag(id!, t.type, t.x, t.y, t.width, t.height, t.page, t.group_id);
      }
      
      await db.addActivityLog({
        event: `Document "${document?.title}" updated`,
        type: 'document'
      });
      
      setAlertConfig({
        show: true,
        title: "Saved",
        message: "Changes saved successfully!",
        type: "success",
        onConfirm: () => navigate('/dashboard')
      });
    } catch (err) {
      console.error(err);
      showAlert("Failed to save changes.", "error", "Error");
    } finally {
      setIsSaving(false);
    }
  };

  const executeGenerateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientEmail) {
      showAlert("Please enter a client email address.", "warning", "Missing Email");
      return;
    }
    
    setIsGeneratingLink(true);
    try {
      // Check limit if currently in Draft status (since it will transition to Sent)
      if (document && document.status === 'Draft') {
        const sentCount = await db.getSentDocumentsCount(document.owner_id);
        const limit = ownerPlan === 'Free' ? 5 : ownerPlan === 'Starter' ? 100 : Infinity;
        if (sentCount >= limit) {
          const isOwner = currentUser?.email === OWNER_EMAIL;
          if (isOwner) {
            showAlert(`You have reached the limit of ${limit} sent documents for your ${ownerPlan} plan. As the Owner, please change your plan on the Home page pricing grid to continue testing.`, "warning", "Limit Reached");
          } else {
            showAlert(`You have reached the limit of ${limit} sent documents for your ${ownerPlan} plan. Please upgrade to send more documents.`, "warning", "Limit Reached");
          }
          setIsGeneratingLink(false);
          return;
        }
      }

      // Save tags
      await db.clearTags(id!);
      for (const t of tags) {
        await db.addTag(id!, t.type, t.x, t.y, t.width, t.height, t.page, t.group_id);
      }
      
      const baseUrl = window.location.origin;
      const createdLinks: {name: string, url: string}[] = [];

      // Generate a link function
      const createLinkForRecipient = async (group_id?: string, name: string = 'General Link') => {
        const rec = await db.addRecipient(id!, group_id ? `${name} (${clientEmail})` : clientEmail, group_id);
        let signUrl = `${baseUrl}/sign?token=${rec.token}`;
        if (ownerPlan !== 'Free') {
          signUrl += `&plan=${ownerPlan}`;
          if (branding.email) {
            signUrl += `&email=${encodeURIComponent(branding.email)}`;
          }
          let logoParam = '';
          if (branding.logoUrl) {
            logoParam = branding.logoUrl;
            const bucketUrl = 'storage/v1/object/public/documents/';
            const idx = logoParam.indexOf(bucketUrl);
            if (idx !== -1) {
              logoParam = logoParam.substring(idx + bucketUrl.length);
            }
            signUrl += `&logo=${encodeURIComponent(logoParam)}`;
          }
          const sig = await generateSignature(rec.token, ownerPlan, branding.email || '', logoParam);
          signUrl += `&sig=${sig}`;
        }
        createdLinks.push({ name, url: signUrl });
      };

      if (ownerPlan === 'Agency' && signerGroups.length > 0) {
        // Agency with groups: Generate one link per group
        for (const g of signerGroups) {
          await createLinkForRecipient(g.id, g.name);
        }
        
        // Check if there are any unassigned tags
        const hasUnassigned = tags.some(t => !t.group_id);
        if (hasUnassigned) {
          await createLinkForRecipient(undefined, 'Unassigned Fields');
        }
      } else {
        // Standard single recipient link
        await createLinkForRecipient(undefined, 'Client Link');
      }
      
      setGeneratedLinks(createdLinks);
      
      // Mark as sent
      await db.updateDocumentStatus(id!, 'Sent');

      setLinkSuccess(true);
    } catch (err: any) {
      console.error(err);
      showAlert("Failed to generate signing link: " + err.message, "error", "Error");
    } finally {
      setIsGeneratingLink(false);
    }
  };

  return (
    <section className="page-section active" style={{ height: '100vh', display: 'flex', flexDirection: 'column', padding: '0', overflow: 'hidden' }}>
      
      {/* Top Header */}
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        padding: '12px 24px', 
        background: 'rgba(10, 10, 12, 0.95)', 
        borderBottom: '1px solid var(--hairline)',
        zIndex: 100
      }}>
        <button 
          className="button-ghost" 
          onClick={() => navigate('/dashboard')}
          style={{ display: 'flex', alignItems: 'center', gap: '6px', height: '32px', padding: '0 12px', fontSize: '13px' }}
        >
          <ChevronLeft size={16} /> Back to Dashboard
        </button>
        <div style={{ marginLeft: '16px', borderLeft: '1px solid var(--hairline)', paddingLeft: '16px' }}>
          <span style={{ color: 'var(--ink)', fontWeight: 500, fontSize: '14px' }}>{document?.title || 'Document Builder'}</span>
        </div>
      </div>

      <div className="builder-layout" style={{ display: 'flex', flex: 1, height: '100%', overflow: 'hidden' }}>
        <div className="builder-sidebar" style={{ overflowY: 'auto' }}>
          {totalPages > 1 && (
            <div className="mb-xl">
              <h3 className="caption mute font-medium mb-sm text-uppercase" style={{ letterSpacing: '1px' }}>Document Navigation</h3>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(255,255,255,0.03)', padding: '8px', borderRadius: '8px', border: '1px solid var(--hairline)' }}>
                <button 
                  className="button-ghost" 
                  disabled={currentPage <= 1} 
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  style={{ padding: '4px 8px', height: '38px' }}
                >
                  Prev
                </button>
                <span className="caption font-medium">Page {currentPage} of {totalPages}</span>
                <button 
                  className="button-ghost" 
                  disabled={currentPage >= totalPages} 
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  style={{ padding: '4px 8px', height: '38px' }}
                >
                  Next
                </button>
              </div>
            </div>
          )}

          <div className="builder-section-label">📋 Smart Tags</div>
          <p className="caption mute" style={{ marginBottom: '12px', lineHeight: '1.5' }}>Click or drag fields to place them on the document.</p>
          
          <div className="tag-tools" style={{ flex: 1, overflowY: 'auto', paddingRight: '4px' }}>
            <button type="button" className="draggable-tag" draggable onDragStart={(e) => handleDragStart(e, 'signature')} onClick={() => addTagDirectly('signature')} title="Click or drag to add to document" style={{ cursor: 'pointer', display: 'block', width: '100%', textAlign: 'left', font: 'inherit', color: 'inherit', height: '38px' }}>🖊️ Signature Field</button>
            <button type="button" className="draggable-tag" draggable onDragStart={(e) => handleDragStart(e, 'name')} onClick={() => addTagDirectly('name')} title="Click or drag to add to document" style={{ cursor: 'pointer', display: 'block', width: '100%', textAlign: 'left', font: 'inherit', color: 'inherit', height: '38px' }}>👤 Full Name</button>
            <button type="button" className="draggable-tag" draggable onDragStart={(e) => handleDragStart(e, 'date')} onClick={() => addTagDirectly('date')} title="Click or drag to add to document" style={{ cursor: 'pointer', display: 'block', width: '100%', textAlign: 'left', font: 'inherit', color: 'inherit', height: '38px' }}>📅 Date</button>
            <button type="button" className="draggable-tag" draggable onDragStart={(e) => handleDragStart(e, 'email')} onClick={() => addTagDirectly('email')} title="Click or drag to add to document" style={{ cursor: 'pointer', display: 'block', width: '100%', textAlign: 'left', font: 'inherit', color: 'inherit', height: '38px' }}>✉️ Email Address</button>
            <button type="button" className="draggable-tag" draggable onDragStart={(e) => handleDragStart(e, 'checkbox')} onClick={() => addTagDirectly('checkbox')} title="Click or drag to add to document" style={{ cursor: 'pointer', display: 'block', width: '100%', textAlign: 'left', font: 'inherit', color: 'inherit', height: '38px' }}>☑️ Checkbox</button>
            <button type="button" className="draggable-tag" draggable onDragStart={(e) => handleDragStart(e, 'initials')} onClick={() => addTagDirectly('initials')} title="Click or drag to add to document" style={{ cursor: 'pointer', display: 'block', width: '100%', textAlign: 'left', font: 'inherit', color: 'inherit', height: '38px' }}>✍️ Initials</button>
            <button type="button" className="draggable-tag" draggable onDragStart={(e) => handleDragStart(e, 'phone')} onClick={() => addTagDirectly('phone')} title="Click or drag to add to document" style={{ cursor: 'pointer', display: 'block', width: '100%', textAlign: 'left', font: 'inherit', color: 'inherit', height: '38px' }}>📱 Phone Number</button>
            <button type="button" className="draggable-tag" draggable onDragStart={(e) => handleDragStart(e, 'company')} onClick={() => addTagDirectly('company')} title="Click or drag to add to document" style={{ cursor: 'pointer', display: 'block', width: '100%', textAlign: 'left', font: 'inherit', color: 'inherit', height: '38px' }}>🏢 Company Name</button>
            
            {ownerPlan !== 'Free' && (
              <>
                <button 
                  type="button"
                  className="draggable-tag" 
                  draggable 
                  onDragStart={(e) => handleDragStart(e, 'logo')} 
                  onClick={() => addTagDirectly('logo')}
                  title="Click or drag to add to document"
                  style={{ borderColor: 'rgba(255, 128, 31, 0.4)', background: 'rgba(255, 128, 31, 0.05)', color: 'var(--accent-orange)', cursor: 'pointer', display: 'block', width: '100%', textAlign: 'left', font: 'inherit', height: '38px' }}
                >
                  🖼️ Agency Logo
                </button>
                <button 
                  type="button"
                  className="draggable-tag" 
                  draggable 
                  onDragStart={(e) => handleDragStart(e, 'branding_email')} 
                  onClick={() => addTagDirectly('branding_email')}
                  title="Click or drag to add to document"
                  style={{ borderColor: 'rgba(255, 128, 31, 0.4)', background: 'rgba(255, 128, 31, 0.05)', color: 'var(--accent-orange)', cursor: 'pointer', display: 'block', width: '100%', textAlign: 'left', font: 'inherit', height: '38px' }}
                >
                  ✉️ Agency Email
                </button>
              </>
            )}

            {ownerPlan === 'Agency' && (
              <>
                <div className="builder-sidebar-divider" />
                <div className="builder-section-label">🎨 PDF Editor Tools</div>
                <button 
                  type="button"
                  className="draggable-tag" 
                  draggable 
                  onDragStart={(e) => handleDragStart(e, 'whiteout')} 
                  onClick={() => addTagDirectly('whiteout')}
                  title="Click or drag to add to document"
                  style={{ borderColor: 'rgba(59, 158, 255, 0.4)', background: 'rgba(59, 158, 255, 0.05)', color: 'var(--accent-blue)', cursor: 'pointer', display: 'block', width: '100%', textAlign: 'left', font: 'inherit', height: '38px' }}
                >
                  ⬜ Eraser Block
                </button>
                <button 
                  type="button"
                  className="draggable-tag" 
                  draggable 
                  onDragStart={(e) => handleDragStart(e, 'text_overlay:Double click to edit:14:Arial:false:false')} 
                  onClick={() => addTagDirectly('text_overlay:Double click to edit:14:Arial:false:false')}
                  title="Click or drag to add to document"
                  style={{ borderColor: 'rgba(59, 158, 255, 0.4)', background: 'rgba(59, 158, 255, 0.05)', color: 'var(--accent-blue)', cursor: 'pointer', display: 'block', width: '100%', textAlign: 'left', font: 'inherit', height: '38px' }}
                >
                  ✍️ Text Block
                </button>
                
                <div className="builder-sidebar-divider" />
                <div className="builder-section-label">🏷️ Custom Smart Tags</div>
                
                {customTools.map((t, idx) => (
                  <div key={idx} style={{ display: 'flex', gap: '6px', alignItems: 'center', width: '100%', marginBottom: '8px' }}>
                    <button 
                      type="button"
                      className="draggable-tag"
                      draggable
                      onDragStart={(e) => handleDragStart(e, `custom_tag:${t.name}:${t.placeholder}`)}
                      onClick={() => addTagDirectly(`custom_tag:${t.name}:${t.placeholder}`)}
                      title="Click or drag to add to document"
                      style={{ 
                        borderColor: 'rgba(17, 255, 153, 0.4)', 
                        background: 'rgba(17, 255, 153, 0.03)', 
                        color: 'var(--accent-green)', 
                        cursor: 'pointer', 
                        flex: 1, 
                        textAlign: 'left', 
                        font: 'inherit', 
                        height: '38px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '0 10px',
                        borderRadius: '6px',
                        margin: 0
                      }}
                    >
                      🏷️ {t.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomTools(prev => prev.filter((_, i) => i !== idx));
                      }}
                      style={{ 
                        color: 'var(--accent-red)', 
                        cursor: 'pointer', 
                        background: 'rgba(255, 32, 71, 0.02)', 
                        border: '1px solid rgba(255, 32, 71, 0.15)', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center',
                        borderRadius: '6px',
                        height: '38px',
                        width: '38px',
                        transition: 'all 0.2s',
                        flexShrink: 0
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255, 32, 71, 0.06)'}
                      onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(255, 32, 71, 0.02)'}
                      title={`Delete ${t.name}`}
                      aria-label={`Delete custom tag ${t.name}`}
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}

                {showCustomTagFormInline ? (
                  <div style={{
                    background: 'rgba(17, 255, 153, 0.02)',
                    border: '1px dashed rgba(17, 255, 153, 0.3)',
                    borderRadius: '8px',
                    padding: '12px',
                    marginTop: '8px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px'
                  }}>
                    <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--accent-green)' }}>➕ Create Custom Tag</span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label htmlFor="custom-tag-name-inline" className="caption mute" style={{ fontSize: '11px' }}>Tag Name / Input Label</label>
                      <input
                        type="text"
                        id="custom-tag-name-inline"
                        placeholder="e.g. VAT Number"
                        value={newTagName}
                        onChange={(e) => setNewTagName(e.target.value)}
                        className="input-text w-full"
                        style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', color: 'var(--ink)', height: '32px', fontSize: '12px', border: '1px solid var(--hairline-strong)', borderRadius: '6px', padding: '0 8px' }}
                      />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label htmlFor="custom-tag-placeholder-inline" className="caption mute" style={{ fontSize: '11px' }}>Input Placeholder</label>
                      <input
                        type="text"
                        id="custom-tag-placeholder-inline"
                        placeholder="e.g. Enter your VAT ID"
                        value={newTagPlaceholder}
                        onChange={(e) => setNewTagPlaceholder(e.target.value)}
                        className="input-text w-full"
                        style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', color: 'var(--ink)', height: '32px', fontSize: '12px', border: '1px solid var(--hairline-strong)', borderRadius: '6px', padding: '0 8px' }}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          if (!newTagName.trim()) {
                            showAlert("Please enter a tag name.", "warning", "Missing Name");
                            return;
                          }
                          const name = newTagName.trim();
                          const placeholder = newTagPlaceholder.trim() || `Enter ${name}...`;
                          setCustomTools(prev => [...prev, { name, placeholder }]);
                          setShowCustomTagFormInline(false);
                          setNewTagName('');
                          setNewTagPlaceholder('');
                        }}
                        className="button-primary"
                        style={{ flex: 1, height: '30px', fontSize: '11px', background: 'var(--accent-green)', color: 'black', fontWeight: 600 }}
                      >
                        Save Tag
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowCustomTagFormInline(false);
                          setNewTagName('');
                          setNewTagPlaceholder('');
                        }}
                        className="button-ghost"
                        style={{ height: '30px', fontSize: '11px', padding: '0 10px' }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button 
                    className="button-ghost w-full" 
                    style={{ height: '38px', fontSize: '12px', border: '1px dashed rgba(17, 255, 153, 0.3)', color: 'var(--accent-green)', background: 'rgba(17, 255, 153, 0.02)', marginTop: '8px' }}
                    onClick={() => {
                      setNewTagName('');
                      setNewTagPlaceholder('');
                      setShowCustomTagFormInline(true);
                    }}
                  >
                    ➕ Create Custom Tag
                  </button>
                )}
              </>
            )}

            {ownerPlan === 'Agency' && (
               <>
                 <div className="builder-sidebar-divider" />
                 <div className="builder-section-label">👥 Signer Groups</div>
                 <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                   {signerGroups.map(g => (
                     <div key={g.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--surface-elevated)', padding: '6px 10px', borderRadius: '6px', border: '1px solid var(--hairline)', fontSize: '12px' }}>
                       <span style={{ color: 'var(--ink)' }}>{g.name}</span>
                       <button 
                         onClick={() => {
                           setSignerGroups(prev => prev.filter(pg => pg.id !== g.id));
                           setTags(prev => prev.map(t => t.group_id === g.id ? { ...t, group_id: undefined } : t));
                         }}
                         style={{ color: 'var(--accent-red)', cursor: 'pointer', background: 'none', border: 'none' }}
                         title={`Delete group ${g.name}`}
                         aria-label={`Delete group ${g.name}`}
                       >
                         <X size={14} />
                       </button>
                     </div>
                   ))}
                   {signerGroups.length < 5 && (
                     <div style={{ display: 'flex', gap: '6px' }}>
                       <label htmlFor="new-group-input" style={{ position: 'absolute', width: '1px', height: '1px', padding: 0, margin: '-1px', overflow: 'hidden', clip: 'rect(0, 0, 0, 0)', border: 0 }}>New Signer Group Name</label>
                       <input 
                         type="text" 
                         id="new-group-input"
                         value={newGroupInput}
                         onChange={(e) => setNewGroupInput(e.target.value)}
                         placeholder="Group name (e.g. Buyer)"
                         className="input-text w-full"
                         style={{ height: '38px', fontSize: '12px', background: 'rgba(255,255,255,0.03)' }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && newGroupInput.trim()) {
                            const name = newGroupInput.trim();
                            if (!signerGroups.some(g => g.name === name)) {
                              setSignerGroups(prev => [...prev, { id: name, name: name }]);
                            }
                            setNewGroupInput('');
                          }
                        }}
                      />
                      <button 
                        className="button-ghost"
                        style={{ height: '38px', padding: '0 8px', fontSize: '12px' }}
                        onClick={() => {
                          if (newGroupInput.trim()) {
                            const name = newGroupInput.trim();
                            if (!signerGroups.some(g => g.name === name)) {
                              setSignerGroups(prev => [...prev, { id: name, name: name }]);
                            }
                            setNewGroupInput('');
                          }
                        }}
                      >
                        Add
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}

            {selectedTagId && (
              <div style={{
                background: 'var(--surface-elevated)',
                border: '1px solid var(--hairline-strong)',
                borderRadius: '8px',
                padding: '16px',
                marginTop: '20px'
              }}>
                <h4 className="body-sm font-semibold" style={{ color: 'var(--ink)', marginBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>📐 Field Properties</span>
                  <button 
                    onClick={() => setSelectedTagId(null)} 
                    style={{ 
                      color: 'var(--mute)', 
                      cursor: 'pointer', 
                      background: 'none', 
                      border: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '4px',
                      borderRadius: '4px',
                      transition: 'background 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.05)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'none'}
                    title="Close properties panel"
                    aria-label="Close properties panel"
                  >
                    <X size={14} />
                  </button>
                </h4>
                
                {(() => {
                  const selectedTag = tags.find(t => t.id === selectedTagId);
                  if (!selectedTag) return null;
                  
                  const isTextOverlay = selectedTag.type.startsWith('text_overlay:');
                  
                  if (isTextOverlay) {
                    const parts = selectedTag.type.split(':');
                    const content = parts[1] || '';
                    const fontSize = parseInt(parts[2], 10) || 14;
                    const fontFamily = parts[3] || 'Arial';
                    const isBold = parts[4] === 'true';
                    const isItalic = parts[5] === 'true';
                    
                    const updateTextOverlay = (updatedFields: { content?: string; fontSize?: number; fontFamily?: string; isBold?: boolean; isItalic?: boolean }) => {
                      const finalContent = updatedFields.content !== undefined ? updatedFields.content : content;
                      const finalSize = updatedFields.fontSize !== undefined ? updatedFields.fontSize : fontSize;
                      const finalFamily = updatedFields.fontFamily !== undefined ? updatedFields.fontFamily : fontFamily;
                      const finalBold = updatedFields.isBold !== undefined ? updatedFields.isBold : isBold;
                      const finalItalic = updatedFields.isItalic !== undefined ? updatedFields.isItalic : isItalic;
                      
                      const newType = `text_overlay:${finalContent}:${finalSize}:${finalFamily}:${finalBold}:${finalItalic}`;
                      setTags(prev => prev.map(t => t.id === selectedTagId ? { ...t, type: newType } : t));
                    };
                    
                    return (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <label htmlFor="property-text-content" className="caption mute">Text Content</label>
                          <input 
                            type="text" 
                            id="property-text-content"
                            className="input-text w-full"
                            style={{ height: '38px', fontSize: '13px', background: 'rgba(255,255,255,0.03)', color: 'var(--ink)' }}
                            value={content}
                            onChange={(e) => updateTextOverlay({ content: e.target.value })}
                            placeholder="Type overlay text..."
                          />
                        </div>
                        
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <label htmlFor="property-font-family" className="caption mute">Font Family</label>
                          <select 
                            id="property-font-family"
                            style={{ 
                              height: '38px', 
                              fontSize: '13px', 
                              background: 'var(--surface-card)', 
                              color: 'var(--ink)',
                              border: '1px solid var(--hairline-strong)',
                              borderRadius: '6px',
                              padding: '0 8px',
                              outline: 'none',
                              cursor: 'pointer',
                              width: '100%'
                            }}
                            value={fontFamily}
                            onChange={(e) => updateTextOverlay({ fontFamily: e.target.value })}
                          >
                            <option value="Arial">Arial</option>
                            <option value="Times New Roman">Times New Roman</option>
                            <option value="Courier New">Courier New</option>
                            <option value="Georgia">Georgia</option>
                          </select>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span className="caption mute">Font Size: {fontSize}px</span>
                          <input 
                            type="range" 
                            min={10} 
                            max={26} 
                            value={fontSize} 
                            onChange={(e) => updateTextOverlay({ fontSize: parseInt(e.target.value, 10) })}
                            style={{ width: '100%', cursor: 'pointer' }}
                          />
                        </div>

                        <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '12px' }}>
                            <input 
                              type="checkbox" 
                              checked={isBold} 
                              onChange={(e) => updateTextOverlay({ isBold: e.target.checked })} 
                              style={{ width: '14px', height: '14px', accentColor: 'var(--accent-green)' }}
                            />
                            Bold
                          </label>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '12px' }}>
                            <input 
                              type="checkbox" 
                              checked={isItalic} 
                              onChange={(e) => updateTextOverlay({ isItalic: e.target.checked })} 
                              style={{ width: '14px', height: '14px', accentColor: 'var(--accent-green)' }}
                            />
                            Italic
                          </label>
                        </div>

                        <div style={{ margin: '8px 0', borderTop: '1px solid var(--hairline)' }} />

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span className="caption mute">Width: {selectedTag.width}px</span>
                          <input 
                            type="range" 
                            min={30} 
                            max={400} 
                            value={selectedTag.width} 
                            onChange={(e) => {
                              const newWidth = parseInt(e.target.value, 10);
                              setTags(prev => prev.map(t => t.id === selectedTagId ? { ...t, width: newWidth } : t));
                            }}
                            style={{ width: '100%', cursor: 'pointer' }}
                          />
                        </div>
                        
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span className="caption mute">Height: {selectedTag.height}px</span>
                          <input 
                            type="range" 
                            min={15} 
                            max={250} 
                            value={selectedTag.height} 
                            onChange={(e) => {
                              const newHeight = parseInt(e.target.value, 10);
                              setTags(prev => prev.map(t => t.id === selectedTagId ? { ...t, height: newHeight } : t));
                            }}
                            style={{ width: '100%', cursor: 'pointer' }}
                          />
                        </div>

                        <button 
                          className="button-ghost w-full" 
                          style={{ borderColor: 'rgba(255, 32, 71, 0.2)', color: 'var(--accent-red)', height: '38px', fontSize: '12px', marginTop: '4px' }}
                          onClick={() => {
                            removeTag(selectedTagId);
                            setSelectedTagId(null);
                          }}
                        >
                          🗑️ Delete Text Block
                        </button>
                      </div>
                    );
                  }

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <span className="caption mute">Width: {selectedTag.width}px</span>
                        <input 
                          type="range" 
                          min={30} 
                          max={400} 
                          value={selectedTag.width} 
                          onChange={(e) => {
                            const newWidth = parseInt(e.target.value, 10);
                            setTags(prev => prev.map(t => t.id === selectedTagId ? { ...t, width: newWidth } : t));
                          }}
                          style={{ width: '100%', cursor: 'pointer' }}
                        />
                      </div>
                      
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <span className="caption mute">Height: {selectedTag.height}px</span>
                        <input 
                          type="range" 
                          min={15} 
                          max={250} 
                          value={selectedTag.height} 
                          onChange={(e) => {
                            const newHeight = parseInt(e.target.value, 10);
                            setTags(prev => prev.map(t => t.id === selectedTagId ? { ...t, height: newHeight } : t));
                          }}
                          style={{ width: '100%', cursor: 'pointer' }}
                        />
                      </div>

                      <button 
                        className="button-ghost w-full" 
                        style={{ borderColor: 'rgba(255, 32, 71, 0.2)', color: 'var(--accent-red)', height: '32px', fontSize: '12px' }}
                        onClick={() => {
                          removeTag(selectedTagId);
                          setSelectedTagId(null);
                        }}
                      >
                        Delete Field
                      </button>
                    </div>
                  );
                })()}

                {ownerPlan === 'Agency' && signerGroups.length > 0 && (() => {
                  const selectedTag = tags.find(t => t.id === selectedTagId);
                  if (!selectedTag) return null;
                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--hairline)' }}>
                      <label htmlFor="property-signer-group" className="caption mute" style={{ fontSize: '11px' }}>Assigned Signer Group</label>
                      <select 
                        id="property-signer-group"
                        style={{ 
                          height: '38px', 
                          fontSize: '13px', 
                          background: 'var(--surface-card)', 
                          color: 'var(--ink)',
                          border: '1px solid var(--hairline-strong)',
                          borderRadius: '6px',
                          padding: '0 8px',
                          outline: 'none',
                          cursor: 'pointer',
                          width: '100%'
                        }}
                        value={selectedTag.group_id || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setTags(prev => prev.map(t => t.id === selectedTagId ? { ...t, group_id: val === '' ? undefined : val } : t));
                        }}
                      >
                        <option value="">Unassigned (All Signers)</option>
                        {signerGroups.map(g => (
                          <option key={g.id} value={g.id}>{g.name}</option>
                        ))}
                      </select>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>

          <div className="builder-actions" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <button 
              className="button-primary w-full" 
              onClick={() => {
                if (tags.length === 0) {
                  showAlert("Please add at least one tag.", "warning", "No Tags");
                  return;
                }
                setShowSaveOptionsModal(true);
              }}
              disabled={isSaving}
            >
              {isSaving ? "Saving..." : "Save Workflow"}
            </button>
            <button className="button-ghost w-full" style={{ border: '1px solid var(--hairline)' }} onClick={() => navigate('/dashboard')}>Cancel</button>
          </div>
        </div>
        
        <div className="builder-canvas-area" id="builder-canvas-container" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start' }}>
          <div 
            className="document-page" 
            id="builder-document" 
            style={{ position: 'relative', width: '100%', maxWidth: docDimensions.width, aspectRatio: `${docDimensions.width} / ${docDimensions.height}`, background: 'white', margin: '0 auto', boxShadow: '0 0 0 1px var(--hairline-strong)', overflow: 'hidden', flexShrink: 0 }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
          >
            {document?.file_url ? (
              <PdfViewer 
                url={document.file_url} 
                pageNumber={currentPage} 
                onLoad={(dims) => { 
                  setDocDimensions(dims); 
                  setTotalPages(dims.numPages); 
                }} 
              />
            ) : (
              <div style={{ padding: 40, color: '#000' }}>
                <h2>Service Agreement</h2>
                <p>This document is a mockup of your uploaded PDF. In a real environment, this would render your PDF file via PDF.js.</p>
                <br/><br/><br/><br/>
                <p>Please review and sign below.</p>
              </div>
            )}

            {ownerPlan === 'Free' && (
              <div 
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%) rotate(-30deg)',
                  pointerEvents: 'none',
                  opacity: 0.12,
                  zIndex: 2,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '100%',
                  userSelect: 'none'
                }}
              >
                <img 
                  src="/lib/logo.png" 
                  alt="Watermark" 
                  style={{
                    width: '320px',
                    height: 'auto',
                    objectFit: 'contain',
                    filter: 'invert(1)'
                  }} 
                />
              </div>
            )}

            {tags.filter(tag => (tag.page || 1) === currentPage).map(tag => {
              const isBeingDragged = draggedTagId === tag.id;
              const isSelected = selectedTagId === tag.id;
              
              const isWhiteout = tag.type === 'whiteout';
              const isTextOverlay = tag.type.startsWith('text_overlay:');
              
              let borderStyle = (isBeingDragged || isSelected) ? '2px solid' : '1px solid';
              let borderColor = isBeingDragged ? 'var(--accent-orange)' : isSelected ? 'var(--accent-green)' : 'var(--accent-blue)';
              let background = isBeingDragged ? 'rgba(255, 128, 31, 0.15)' : isSelected ? 'rgba(17, 255, 153, 0.1)' : 'rgba(59, 158, 255, 0.1)';
              
              if (isWhiteout) {
                background = '#ffffff';
                if (!isBeingDragged && !isSelected) {
                  borderStyle = '1px solid';
                  borderColor = 'rgba(0, 0, 0, 0.08)';
                }
              } else if (isTextOverlay && !isBeingDragged && !isSelected) {
                borderStyle = 'none';
                borderColor = 'transparent';
                background = 'transparent';
              } else if (tag.group_id && !isBeingDragged && !isSelected) {
                // Style for tags assigned to a group
                borderColor = 'var(--accent-purple)';
                background = 'rgba(157, 78, 221, 0.1)';
              }

              return (
                <div 
                  key={tag.id} 
                  className="field-tag" 
                  style={{ 
                    left: `${(tag.x / docDimensions.width) * 100}%`, 
                    top: `${(tag.y / docDimensions.height) * 100}%`, 
                    width: `${(tag.width / docDimensions.width) * 100}%`, 
                    height: `${(tag.height / docDimensions.height) * 100}%`,
                    cursor: isBeingDragged ? 'grabbing' : 'grab',
                    border: borderStyle,
                    borderColor: borderColor,
                    background: background,
                    boxShadow: (isBeingDragged || isSelected) ? '0 4px 12px rgba(0,0,0,0.15)' : 'none',
                    transition: isBeingDragged ? 'none' : 'border-color 0.2s, background 0.2s',
                    zIndex: isBeingDragged ? 99 : 10,
                    overflow: 'visible'
                  }}
                  onMouseDown={(e) => {
                    handleTagMouseDown(e, tag.id, tag.x, tag.y);
                    setSelectedTagId(tag.id);
                  }}
                >
                  {(() => {
                    if (tag.type === 'logo') {
                      return (
                        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                          {branding.logoUrl ? (
                            <img src={branding.logoUrl} alt="Logo" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', pointerEvents: 'none' }} />
                          ) : (
                            <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--mute)' }}>🖼️ Logo</span>
                          )}
                        </div>
                      );
                    } else if (tag.type === 'branding_email') {
                      return (
                        <span style={{ fontSize: '11px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', padding: '0 4px' }}>
                          ✉️ {branding.email || 'Agency Email'}
                        </span>
                      );
                    } else if (tag.type === 'whiteout') {
                      return (
                        <div style={{ width: '100%', height: '100%', background: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 600, color: '#a1a4a5', userSelect: 'none' }}>
                          ⬜ Eraser Block
                        </div>
                      );
                    } else if (tag.type.startsWith('text_overlay:')) {
                      const parts = tag.type.split(':');
                      const content = parts[1] || 'Double click to edit text';
                      const fontSize = parseInt(parts[2], 10) || 14;
                      const fontFamily = parts[3] || 'Arial';
                      const isBold = parts[4] === 'true';
                      const isItalic = parts[5] === 'true';
                      return (
                        <div style={{
                          width: '100%',
                          height: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          padding: '0 8px',
                          fontSize: `${fontSize}px`,
                          fontFamily: fontFamily,
                          fontWeight: isBold ? 'bold' : 'normal',
                          fontStyle: isItalic ? 'italic' : 'normal',
                          color: '#000000',
                          wordBreak: 'break-word',
                          lineHeight: '1.2',
                          userSelect: 'none',
                          overflow: 'hidden'
                        }}>
                          {content}
                        </div>
                      );
                    } else if (tag.type.startsWith('custom_tag:')) {
                      const label = tag.type.split(':')[1] || 'Custom Field';
                      return (
                        <span style={{ fontSize: '11px', fontWeight: 600, padding: '0 4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>🏷️ {label}</span>
                      );
                    } else {
                      return (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                          <span>{tag.type.charAt(0).toUpperCase() + tag.type.slice(1)}</span>
                          {tag.group_id && (
                            <span style={{ fontSize: '8px', color: 'var(--accent-purple)', marginTop: '2px', background: 'rgba(157, 78, 221, 0.1)', padding: '2px 4px', borderRadius: '4px' }}>
                              {signerGroups.find(g => g.id === tag.group_id)?.name || 'Assigned'}
                            </span>
                          )}
                        </div>
                      );
                    }
                  })()}
                  <button 
                    className="delete-btn" 
                    title="Delete field"
                    aria-label="Delete field"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      removeTag(tag.id);
                      if (selectedTagId === tag.id) {
                        setSelectedTagId(null);
                      }
                    }} 
                    style={{ zIndex: 11, border: 'none', background: 'var(--accent-red)', padding: 0 }}
                  >
                    <X size={10} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {showSaveOptionsModal && (
        <div className="modal-overlay" style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(12px)', zIndex: 9999 }} onClick={() => setShowSaveOptionsModal(false)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="save-modal-title"
            style={{
              maxWidth: '520px',
              padding: '32px',
              position: 'relative',
              background: 'rgba(10, 10, 12, 0.96)',
              border: '1px solid rgba(255, 255, 255, 0.08)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowSaveOptionsModal(false)}
              style={{ position: 'absolute', top: '20px', right: '20px', color: 'var(--mute)', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--hairline)' }}
              className="button-ghost"
              aria-label="Close modal"
            >
              <X size={16} />
            </button>

            <div>
              <h3 id="save-modal-title" className="heading-md" style={{ marginBottom: '6px', fontSize: '22px', letterSpacing: '-0.5px' }}>Save Document Workflow</h3>
              <p className="caption mute mb-lg">Select how you would like to proceed with the current contract draft and configurations.</p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {document?.status === 'Sent' ? (
                  <>
                    {/* Option: Save Changes */}
                    <button
                      onClick={async () => {
                        setShowSaveOptionsModal(false);
                        await handleSaveChanges();
                      }}
                      className="w-full"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '16px',
                        padding: '16px',
                        borderRadius: '10px',
                        border: '1px solid var(--hairline-strong)',
                        background: 'rgba(255, 255, 255, 0.01)',
                        textAlign: 'left',
                        height: 'auto',
                        cursor: 'pointer',
                        transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                        whiteSpace: 'normal',
                        justifyContent: 'flex-start',
                        color: 'var(--ink)'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
                        e.currentTarget.style.borderColor = 'var(--accent-green)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'rgba(255,255,255,0.01)';
                        e.currentTarget.style.borderColor = 'var(--hairline-strong)';
                      }}
                    >
                      <span style={{ fontSize: '24px', flexShrink: 0 }}>💾</span>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: 1, minWidth: 0 }}>
                        <span style={{ fontWeight: 600, color: 'var(--ink)', fontSize: '14px' }}>Save Changes</span>
                        <span style={{ fontSize: '11px', color: 'var(--mute)' }}>Apply changes to the active document and return to dashboard.</span>
                      </div>
                    </button>

                    {/* Option: Generate Additional Links */}
                    <button
                      onClick={() => {
                        setShowSaveOptionsModal(false);
                        setShowLinkModal(true);
                      }}
                      className="w-full"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '16px',
                        padding: '16px',
                        borderRadius: '10px',
                        border: '1px solid var(--hairline-strong)',
                        background: 'rgba(255, 255, 255, 0.01)',
                        textAlign: 'left',
                        height: 'auto',
                        cursor: 'pointer',
                        transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                        whiteSpace: 'normal',
                        justifyContent: 'flex-start',
                        color: 'var(--ink)'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
                        e.currentTarget.style.borderColor = 'var(--accent-orange)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'rgba(255,255,255,0.01)';
                        e.currentTarget.style.borderColor = 'var(--hairline-strong)';
                      }}
                    >
                      <span style={{ fontSize: '24px', flexShrink: 0 }}>🔗</span>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: 1, minWidth: 0 }}>
                        <span style={{ fontWeight: 600, color: 'var(--ink)', fontSize: '14px' }}>Generate Additional Links</span>
                        <span style={{ fontSize: '11px', color: 'var(--mute)' }}>Create additional access URLs for new signer groups.</span>
                      </div>
                    </button>
                  </>
                ) : (
                  <>
                    {/* Option: Save as Draft */}
                    <button
                      onClick={async () => {
                        setShowSaveOptionsModal(false);
                        await handleSaveChanges();
                      }}
                      className="w-full"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '16px',
                        padding: '16px',
                        borderRadius: '10px',
                        border: '1px solid var(--hairline-strong)',
                        background: 'rgba(255, 255, 255, 0.01)',
                        textAlign: 'left',
                        height: 'auto',
                        cursor: 'pointer',
                        transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                        whiteSpace: 'normal',
                        justifyContent: 'flex-start',
                        color: 'var(--ink)'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
                        e.currentTarget.style.borderColor = 'var(--accent-orange)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'rgba(255,255,255,0.01)';
                        e.currentTarget.style.borderColor = 'var(--hairline-strong)';
                      }}
                    >
                      <span style={{ fontSize: '24px', flexShrink: 0 }}>📝</span>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: 1, minWidth: 0 }}>
                        <span style={{ fontWeight: 600, color: 'var(--ink)', fontSize: '14px' }}>Save as Draft</span>
                        <span style={{ fontSize: '11px', color: 'var(--mute)' }}>Save tag positions and groups and return to dashboard. Keeps contract as a Draft.</span>
                      </div>
                    </button>

                    {/* Option: Save & Send Email */}
                    <button
                      onClick={() => {
                        if (ownerPlan === 'Free') {
                          showAlert("Custom templates and email workflows are locked on the Free Plan. Switch to Starter or higher to unlock.", "warning", "Premium Feature");
                          return;
                        }
                        setShowSaveOptionsModal(false);
                        setShowEmailModal(true);
                      }}
                      className="w-full"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '16px',
                        padding: '16px',
                        borderRadius: '10px',
                        border: '1px solid var(--hairline-strong)',
                        background: 'rgba(255, 255, 255, 0.01)',
                        textAlign: 'left',
                        height: 'auto',
                        cursor: ownerPlan === 'Free' ? 'not-allowed' : 'pointer',
                        opacity: ownerPlan === 'Free' ? 0.6 : 1,
                        transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                        whiteSpace: 'normal',
                        justifyContent: 'flex-start',
                        color: 'var(--ink)'
                      }}
                      onMouseEnter={(e) => {
                        if (ownerPlan !== 'Free') {
                          e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
                          e.currentTarget.style.borderColor = 'var(--accent-orange)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (ownerPlan !== 'Free') {
                          e.currentTarget.style.background = 'rgba(255, 255, 255, 0.01)';
                          e.currentTarget.style.borderColor = 'var(--hairline-strong)';
                        }
                      }}
                    >
                      <span style={{ fontSize: '24px', flexShrink: 0 }}>✉️</span>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: 1, minWidth: 0 }}>
                        <span style={{ fontWeight: 600, color: 'var(--ink)', fontSize: '14px' }}>Save & Send Email {ownerPlan === 'Free' && "🔒"}</span>
                        <span style={{ fontSize: '11px', color: 'var(--mute)' }}>Save workflow layout and draft custom signature invitation emails to client.</span>
                      </div>
                    </button>

                    {/* Option: Save & Generate Link */}
                    <button
                      onClick={() => {
                        setShowSaveOptionsModal(false);
                        setShowLinkModal(true);
                      }}
                      className="w-full"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '16px',
                        padding: '16px',
                        borderRadius: '10px',
                        border: '1px solid var(--hairline-strong)',
                        background: 'rgba(255, 255, 255, 0.01)',
                        textAlign: 'left',
                        height: 'auto',
                        cursor: 'pointer',
                        transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                        whiteSpace: 'normal',
                        justifyContent: 'flex-start',
                        color: 'var(--ink)'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
                        e.currentTarget.style.borderColor = 'var(--accent-orange)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'rgba(255,255,255,0.01)';
                        e.currentTarget.style.borderColor = 'var(--hairline-strong)';
                      }}
                    >
                      <span style={{ fontSize: '24px', flexShrink: 0 }}>🔗</span>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: 1, minWidth: 0 }}>
                        <span style={{ fontWeight: 600, color: 'var(--ink)', fontSize: '14px' }}>Save & Generate Link</span>
                        <span style={{ fontSize: '11px', color: 'var(--mute)' }}>Save workflow layout and generate secure access URLs for signer groups.</span>
                      </div>
                    </button>
                  </>
                )}
              </div>

              <button
                onClick={() => setShowSaveOptionsModal(false)}
                className="button-ghost w-full"
                style={{ height: '40px', marginTop: '20px', border: '1px solid var(--hairline)' }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {showEmailModal && (
        <div className="modal-overlay" style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(12px)', zIndex: 9999 }} onClick={() => setShowEmailModal(false)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="email-modal-title"
            style={{
              maxWidth: '560px',
              padding: '32px',
              position: 'relative',
              background: 'rgba(10, 10, 12, 0.96)',
              border: '1px solid rgba(255, 255, 255, 0.08)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowEmailModal(false)}
              style={{ position: 'absolute', top: '20px', right: '20px', color: 'var(--mute)', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--hairline)' }}
              className="button-ghost"
              aria-label="Close modal"
            >
              <X size={16} />
            </button>

            {sendSuccess ? (
              <div style={{ textAlign: 'center', padding: '24px 0' }}>
                <div style={{ background: 'rgba(17, 255, 153, 0.05)', width: '64px', height: '64px', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px', border: '1px solid rgba(17, 255, 153, 0.2)' }}>
                  <span style={{ fontSize: '28px' }}>🚀</span>
                </div>
                <h3 id="email-modal-title" className="heading-md" style={{ fontSize: '22px', color: 'var(--accent-green)', letterSpacing: '-0.5px', marginBottom: '8px' }}>Signature Request Generated!</h3>
                <p className="body-sm mute mt-sm mb-lg" style={{ lineHeight: '1.5' }}>
                  The signature link for <strong>{clientEmail}</strong> was created. We attempted to open Gmail in a new tab. If it was blocked, select an option below to compose the message:
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {generatedGmailUrl && (
                    <a 
                      href={generatedGmailUrl} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="button-primary w-full"
                      style={{ 
                        height: '42px', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center',
                        textDecoration: 'none',
                        background: 'var(--accent-blue)',
                        color: 'black',
                        fontWeight: 600,
                        gap: '8px'
                      }}
                    >
                      ✉️ Open in Gmail Web
                    </a>
                  )}
                  {generatedMailtoUrl && (
                    <a 
                      href={generatedMailtoUrl} 
                      className="button-outline w-full"
                      style={{ 
                        height: '42px', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center',
                        textDecoration: 'none',
                        color: 'var(--ink)',
                        fontWeight: 500,
                        gap: '8px'
                      }}
                    >
                      💻 Open Default Mail Client
                    </a>
                  )}
                  <button
                    onClick={() => {
                      setShowEmailModal(false);
                      setSendSuccess(false);
                      setGeneratedGmailUrl(null);
                      setGeneratedMailtoUrl(null);
                      navigate('/dashboard');
                    }}
                    className="button-ghost w-full"
                    style={{ height: '42px', marginTop: '8px' }}
                  >
                    Done & Return to Dashboard
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <h3 id="email-modal-title" className="heading-md" style={{ marginBottom: '4px', fontSize: '22px', letterSpacing: '-0.5px' }}>Send Signature Request</h3>
                <p className="caption mute mb-lg">Draft a customized email notification containing a secure signing link for your client.</p>

                {ownerPlan === 'Free' && (
                  <div style={{
                    background: 'rgba(255, 128, 31, 0.08)',
                    border: '1px solid rgba(255, 128, 31, 0.2)',
                    borderRadius: '8px',
                    padding: '12px 16px',
                    marginBottom: '20px',
                    fontSize: '12px',
                    color: 'var(--accent-orange)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}>
                    <span>🔒</span>
                    <span>
                      {currentUser?.email === OWNER_EMAIL ? (
                        <>
                          <strong>Free Plan Restriction:</strong> Custom templates and content editing are locked. As the Owner, switch to <strong>Starter</strong> or higher on the Home page pricing grid to customize emails.
                        </>
                      ) : (
                        <>
                          <strong>Free Plan Restriction:</strong> Custom templates and content editing are locked. Upgrade to <strong>Starter</strong> or higher to customize emails.
                        </>
                      )}
                    </span>
                  </div>
                )}

                <form onSubmit={executeSendEmail} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div style={{ display: 'flex', gap: '16px' }}>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <label htmlFor="client-email" className="caption mute font-medium">Client Email Address</label>
                      <input
                        type="email"
                        id="client-email"
                        required
                        className="text-input"
                        placeholder="client@company.com"
                        value={clientEmail}
                        onChange={(e) => setClientEmail(e.target.value)}
                        style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', height: '38px' }}
                      />
                    </div>
                    
                    <div style={{ width: '180px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <label htmlFor="selected-template" className="caption mute font-medium">Select Template</label>
                      <select
                        id="selected-template"
                        value={selectedTemplate}
                        onChange={(e) => handleTemplateChange(e.target.value as any)}
                        className="text-input"
                        disabled={ownerPlan === 'Free'}
                        style={{ 
                          background: 'rgba(10,10,12,0.95)', 
                          color: 'var(--ink)', 
                          borderColor: 'rgba(255,255,255,0.08)', 
                          cursor: ownerPlan === 'Free' ? 'not-allowed' : 'pointer',
                          opacity: ownerPlan === 'Free' ? 0.5 : 1,
                          height: '38px'
                        }}
                      >
                        <option value="standard">Standard Request</option>
                        <option value="invoice">Invoice Approval</option>
                        <option value="nda">Mutual NDA</option>
                        <option value="retainer">Service Retainer</option>
                      </select>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label htmlFor="email-subject" className="caption mute font-medium">Subject Line</label>
                    <input
                      type="text"
                      id="email-subject"
                      required
                      className="text-input"
                      placeholder="Signature Request"
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      disabled={ownerPlan === 'Free'}
                      style={{ 
                        background: 'rgba(255,255,255,0.02)', 
                        borderColor: 'rgba(255,255,255,0.08)',
                        cursor: ownerPlan === 'Free' ? 'not-allowed' : 'text',
                        opacity: ownerPlan === 'Free' ? 0.5 : 1,
                        height: '38px'
                      }}
                    />
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label htmlFor="email-body" className="caption mute font-medium">Message Body</label>
                    <textarea
                      id="email-body"
                      required
                      rows={5}
                      className="text-input"
                      placeholder="Add customized message for your client..."
                      value={emailBody}
                      onChange={(e) => setEmailBody(e.target.value)}
                      disabled={ownerPlan === 'Free'}
                      style={{ 
                        background: 'rgba(255,255,255,0.02)', 
                        borderColor: 'rgba(255,255,255,0.08)', 
                        resize: 'none', 
                        fontFamily: 'inherit',
                        fontSize: '13px',
                        lineHeight: '1.5',
                        padding: '12px',
                        cursor: ownerPlan === 'Free' ? 'not-allowed' : 'text',
                        opacity: ownerPlan === 'Free' ? 0.5 : 1
                      }}
                    />
                  </div>

                  <div style={{ 
                    background: 'rgba(255,255,255,0.02)', 
                    border: '1px solid var(--hairline)', 
                    borderRadius: '8px', 
                    padding: '12px',
                    fontSize: '11px',
                    color: 'var(--mute)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px'
                  }}>
                    <span style={{ fontWeight: 500, color: 'var(--ink)' }}>🔗 System-Injected Button:</span>
                    <span>A prominent <strong>"Review & Sign Agreement"</strong> button leading to the client signing page will be appended automatically.</span>
                  </div>

                  <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                    <button
                      type="submit"
                      disabled={isSending}
                      className="button-primary"
                      style={{ flex: 1, height: '42px' }}
                    >
                      {isSending ? 'Sending Request...' : 'Send Signature Invitation'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowEmailModal(false)}
                      className="button-outline"
                      style={{ height: '42px', padding: '0 20px' }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {showLinkModal && (
        <div className="modal-overlay" style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(12px)', zIndex: 9999 }} onClick={() => { setShowLinkModal(false); setLinkSuccess(false); }}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="link-modal-title"
            style={{
              maxWidth: '460px',
              padding: '32px',
              position: 'relative',
              background: 'rgba(10, 10, 12, 0.96)',
              border: '1px solid rgba(255, 255, 255, 0.08)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => { setShowLinkModal(false); setLinkSuccess(false); }}
              style={{ position: 'absolute', top: '20px', right: '20px', color: 'var(--mute)', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--hairline)' }}
              className="button-ghost"
              aria-label="Close modal"
            >
              <X size={16} />
            </button>

            {linkSuccess ? (
              <div style={{ textAlign: 'center', padding: '16px 0' }}>
                <div style={{ background: 'rgba(17, 255, 153, 0.05)', width: '64px', height: '64px', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px', border: '1px solid rgba(17, 255, 153, 0.2)' }}>
                  <span style={{ fontSize: '28px' }}>🔗</span>
                </div>
                <h3 id="link-modal-title" className="heading-md" style={{ fontSize: '22px', color: 'var(--accent-green)', letterSpacing: '-0.5px' }}>Link Generated!</h3>
                <p className="caption mute mt-sm mb-lg">
                  The secure client signing link is ready. Copy it below to share it with your client.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px', maxHeight: '300px', overflowY: 'auto', paddingRight: '8px' }}>
                  {generatedLinks.map((linkData, idx) => (
                    <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <label htmlFor={`link-input-${idx}`} className="caption font-medium" style={{ color: 'var(--ink)' }}>{linkData.name}</label>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <input
                          type="text"
                          id={`link-input-${idx}`}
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
                          style={{ height: '40px', padding: '0 16px', fontSize: '13px' }}
                        >
                          Copy
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowLinkModal(false);
                    setLinkSuccess(false);
                    setGeneratedLinks([]);
                    navigate('/dashboard');
                  }}
                  className="button-outline w-full"
                  style={{ height: '42px' }}
                >
                  Return to Dashboard
                </button>
              </div>
            ) : (
              <div>
                <h3 id="link-modal-title" className="heading-md" style={{ marginBottom: '4px', fontSize: '22px', letterSpacing: '-0.5px' }}>Generate Signing Link</h3>
                <p className="caption mute mb-lg">Generate a secure signing URL for your client to sign the document manually.</p>

                <form onSubmit={executeGenerateLink} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label htmlFor="link-client-email" className="caption mute font-medium">Client Email Address</label>
                    <input
                      type="email"
                      id="link-client-email"
                      required
                      className="text-input"
                      placeholder="client@company.com"
                      value={clientEmail}
                      onChange={(e) => setClientEmail(e.target.value)}
                      style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', height: '38px' }}
                    />
                  </div>

                  <div style={{ 
                    background: 'rgba(255,255,255,0.02)', 
                    border: '1px solid var(--hairline)', 
                    borderRadius: '8px', 
                    padding: '12px',
                    fontSize: '11px',
                    color: 'var(--mute)',
                    marginTop: '8px'
                  }}>
                    <span>Note: No email invitation will be transmitted. You will receive a secure signature link to share directly.</span>
                  </div>

                  <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
                    <button
                      type="submit"
                      disabled={isGeneratingLink}
                      className="button-primary"
                      style={{ flex: 1, height: '42px' }}
                    >
                      {isGeneratingLink ? 'Generating Link...' : 'Generate Secure Link'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowLinkModal(false); setLinkSuccess(false); }}
                      className="button-outline"
                      style={{ height: '42px', padding: '0 20px' }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            )}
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
            style={{ maxWidth: '400px', padding: '32px', textAlign: 'center', position: 'relative', background: 'rgba(10, 10, 12, 0.95)', border: '1px solid rgba(255, 255, 255, 0.08)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="alert-dialog-title" className="heading-md" style={{ marginBottom: '12px', color: alertConfig.type === 'error' ? 'var(--accent-red)' : alertConfig.type === 'success' ? 'var(--accent-green)' : 'var(--ink)' }}>{alertConfig.title}</h3>
            <p className="body-sm mute" style={{ marginBottom: '24px', lineHeight: '1.6' }}>{alertConfig.message}</p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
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
                {alertConfig.isConfirm ? 'Confirm' : 'OK'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
