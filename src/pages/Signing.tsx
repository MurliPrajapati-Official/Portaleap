import { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
// @ts-ignore - Bypass missing default export typing in CommonJS package
import SignatureCanvasLib from 'react-signature-canvas';
const SignatureCanvas = (SignatureCanvasLib as any).default || SignatureCanvasLib;
import { db, Tag, Document } from '../lib/db';
import { emailService } from '../lib/email';
import { PdfViewer } from '../components/PdfViewer';
import { EmailContactModal } from '../components/EmailContactModal';
import { setSigningDocumentSEO, resetOpenGraph } from '../lib/seo';


export default function Signing() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const navigate = useNavigate();

  const [document, setDocument] = useState<Document | null>(null);
  const [tags, setTags] = useState<Tag[]>([]);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [docDimensions, setDocDimensions] = useState({ width: 640, height: 900 });
  const [ownerPlan, setOwnerPlan] = useState<string>('Free');
  const [branding, setBranding] = useState({ logoUrl: '', email: '' });
  
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Signature modal state
  const [showSignaturePad, setShowSignaturePad] = useState(false);
  const [activeTagId, setActiveTagId] = useState<string | null>(null);
  const sigCanvas = useRef<any>(null);
  const canvasWrapperRef = useRef<HTMLDivElement>(null);
  const [canvasSize, setCanvasSize] = useState<{ width: number; height: number }>({ width: 420, height: 200 });

  // Custom Dual-Mode Signature (Draw vs Upload) states
  const [sigTab, setSigTab] = useState<'draw' | 'upload'>('draw');
  const [uploadedSigUrl, setUploadedSigUrl] = useState<string | null>(null);

  // Auto-fit signature canvas to wrapper dimensions with exact 1:1 coordinate mapping
  useEffect(() => {
    if (showSignaturePad && sigTab === 'draw') {
      const updateSize = () => {
        if (canvasWrapperRef.current) {
          const rect = canvasWrapperRef.current.getBoundingClientRect();
          const w = Math.max(260, Math.floor(rect.width - 16));
          const h = 200;
          setCanvasSize({ width: w, height: h });
          if (sigCanvas.current) {
            const canvas = sigCanvas.current.getCanvas();
            if (canvas) {
              canvas.width = w;
              canvas.height = h;
              sigCanvas.current.clear();
            }
          }
        }
      };

      const timer = setTimeout(updateSize, 80);
      window.addEventListener('resize', updateSize);
      return () => {
        clearTimeout(timer);
        window.removeEventListener('resize', updateSize);
      };
    }
  }, [showSignaturePad, sigTab]);

  // Growth-loop post-signing success screen state
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);

  const [alertConfig, setAlertConfig] = useState<{ show: boolean; title: string; message: string; type: 'success' | 'error' | 'warning' | 'info'; onConfirm?: () => void; isConfirm?: boolean } | null>(null);

  const showAlert = (message: string, type: 'success' | 'error' | 'warning' | 'info' = 'info', title = 'Notification') => {
    setAlertConfig({ show: true, title, message, type });
  };

  useEffect(() => {
    const isAnyModalOpen = showSignaturePad || (alertConfig && alertConfig.show);
    if (isAnyModalOpen) {
      window.document.body.style.overflow = 'hidden';
    } else {
      window.document.body.style.overflow = '';
    }
    
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showSignaturePad) setShowSignaturePad(false);
        if (alertConfig?.show) setAlertConfig(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.document.body.style.overflow = '';
    };
  }, [showSignaturePad, alertConfig]);

  useEffect(() => {
    async function fetchData() {
      if (!token) {
        navigate('/404', { replace: true });
        return;
      }

      const rec = await db.getRecipientByToken(token);
      if (!rec) {
        navigate('/404', { replace: true });
        return;
      }

      const docId = rec.document?.id || rec.document_id || '';
      const doc = rec.document || (docId ? await db.getDocument(docId) : null);
      if (!doc || doc.status === 'Signed') {
        navigate('/404', { replace: true });
        return;
      }

      // Get secure signed URL for the document file to render (private bucket storage)
      if (doc.file_url) {
        const signedFileUrl = await db.getSignedUrl(doc.file_url, token);
        doc.file_url = signedFileUrl;
      }

      setDocument(doc);
      
      db.getTags(doc.id).then(allTags => {
        const visibleTags = allTags.filter(t => !t.group_id || t.group_id === (rec.recipient?.group_id || rec.group_id));
        setTags(visibleTags);
        
        db.getResponses(doc.id).then(resData => {
          const resMap: Record<string, string> = {};
          resData.forEach(r => { resMap[r.tag_id] = r.value; });
          setResponses(resMap);

          const requiredVisibleTags = visibleTags.filter(t => t.type !== 'whiteout' && !t.type.startsWith('text_overlay'));
          if (requiredVisibleTags.length > 0 && requiredVisibleTags.every(t => resMap[t.id])) {
            setIsSubmitted(true);
          }
        });
      });

      let plan = 'Free';
      let finalEmail = '';
      let finalLogo = '';

      const dbPlan = await db.getUserPlan(doc.owner_id);
      if (dbPlan !== 'Free') {
        plan = dbPlan;
        const settings = await db.getBrandingSettings(doc.owner_id);
        finalEmail = settings.email || (await db.getUserEmail()) || '';
        finalLogo = settings.logoUrl || settings.logo_url || '';
      }

      setOwnerPlan(plan);
      if (plan !== 'Free') {
        setBranding({ logoUrl: finalLogo, email: finalEmail });
      }

      // Update Open Graph Social Share Meta Tags for Shared Link
      setSigningDocumentSEO(doc.title, finalLogo, finalEmail);
    }
    fetchData();

    return () => {
      resetOpenGraph();
    };
  }, [token, navigate]);

  const handleInputChange = (tagId: string, value: string) => {
    setResponses(prev => ({ ...prev, [tagId]: value }));
  };

  const openSignaturePad = (tagId: string) => {
    setActiveTagId(tagId);
    setSigTab('draw');
    setUploadedSigUrl(null);
    setShowSignaturePad(true);
  };

  const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showAlert("Please upload a valid image file (PNG, JPG, or JPEG).", "error", "Invalid File Type");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setUploadedSigUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const acceptSignature = () => {
    if (!activeTagId) return;

    if (sigTab === 'draw') {
      if (sigCanvas.current && !sigCanvas.current.isEmpty()) {
        const dataUrl = sigCanvas.current.toDataURL('image/png');
        handleInputChange(activeTagId, dataUrl);
        setShowSignaturePad(false);
        setActiveTagId(null);
      } else {
        showAlert("Please draw your signature first.", "warning", "Draw Signature");
      }
    } else {
      if (uploadedSigUrl) {
        handleInputChange(activeTagId, uploadedSigUrl);
        setShowSignaturePad(false);
        setActiveTagId(null);
      } else {
        showAlert("Please upload a signature image first.", "warning", "Upload Signature");
      }
    }
  };

  const submitDocument = async () => {
    if (!document || !token) return;

    // Identify all required visible tags (excluding watermarks, whiteout, branding logos, text overlays, etc.)
    const requiredTags = tags.filter(t => 
      t.type !== 'whiteout' && 
      !t.type.startsWith('text_overlay') && 
      t.type !== 'logo' && 
      t.type !== 'branding_logo' && 
      t.type !== 'branding_email'
    );

    // Verify all required tags have responses
    const incompleteTags = requiredTags.filter(t => {
      if (t.type === 'checkbox') return false; // Checkboxes can be checked or unchecked
      const val = responses[t.id];
      return !val || val.trim() === '';
    });

    if (incompleteTags.length > 0) {
      const missingNames = Array.from(new Set(incompleteTags.map(t => {
        if (t.type === 'signature') return 'Signature';
        if (t.type === 'date') return 'Date';
        if (t.type.startsWith('custom_tag:')) return t.type.split(':')[1] || 'Custom Field';
        return t.type.charAt(0).toUpperCase() + t.type.slice(1);
      })));
      showAlert(`Please fill in all required fields before submitting: ${missingNames.join(', ')}`, 'warning', 'Incomplete Fields');
      return;
    }

    try {
      // Build final payload array (ensuring checkboxes default to 'unchecked' if not interacted with)
      const payload = tags.map(t => {
        let val = responses[t.id] || '';
        if (t.type === 'checkbox' && !val) {
          val = 'unchecked';
        }
        return {
          tag_id: t.id,
          value: val
        };
      }).filter(p => p.value !== '');

      if (payload.length === 0) {
        showAlert("Please complete the signature and smart fields before submitting.", "warning", "No responses");
        return;
      }

      await db.submitSigning(token, payload, true);

      // Verify updated document status to send notifications
      const updatedDoc = await db.getDocument(document.id);
      if (updatedDoc && updatedDoc.status === 'Signed') {
        let recipientNotifyEmail = '';
        if (updatedDoc.owner_id) {
          try {
            recipientNotifyEmail = await db.getUserEmail(updatedDoc.owner_id);
          } catch (e) {}
        }
        if (!recipientNotifyEmail && updatedDoc.workspace_id) {
          try {
            const members = await db.getWorkspaceMembers(updatedDoc.workspace_id);
            const ownerMember = members.find((m: any) => m.role === 'Owner' || m.role === 'owner');
            if (ownerMember?.email) recipientNotifyEmail = ownerMember.email;
          } catch (e) {}
        }
        if (recipientNotifyEmail) {
          const baseUrl = window.location.origin;
          const viewUrl = `${baseUrl}/view/${document.id}`;
          await emailService.sendDocumentSignedEmail(recipientNotifyEmail, document.title, viewUrl);
        }
      }



      // Transition to gorgeous success lead-generation screen
      setIsSubmitted(true);
    } catch (err: any) {
      console.error("Signature submission failure:", err);
      showAlert(`Failed to submit signature: ${err.message || String(err)}`, "error", "Submission Error");
    }
  };

  if (isSubmitted && document) {
    return (
      <section className="page-section active" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '80vh', padding: '40px var(--xl)', position: 'relative' }}>
        <div className="glow-green" style={{ top: '20%', width: '500px', height: '500px', background: 'radial-gradient(circle, rgba(17,255,153,0.15) 0%, rgba(17,255,153,0) 70%)', position: 'absolute', pointerEvents: 'none' }}></div>
        <div className="modal-card" style={{ maxWidth: '480px', padding: '40px', textAlign: 'center', zIndex: 2, background: 'rgba(10, 10, 12, 0.85)', backdropFilter: 'blur(20px)', border: '1px solid rgba(17, 255, 153, 0.2)', boxShadow: '0 20px 40px rgba(0,0,0,0.5)' }}>
          <div style={{ background: 'rgba(17, 255, 153, 0.05)', width: '64px', height: '64px', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px', border: '1px solid rgba(17, 255, 153, 0.2)' }}>
            <span style={{ fontSize: '32px' }}>✅</span>
          </div>
          <h2 className="heading-md" style={{ marginBottom: '12px', fontSize: '26px', letterSpacing: '-0.5px' }}>Document Signed!</h2>
          <p className="body-sm mute" style={{ marginBottom: '32px', lineHeight: '1.6' }}>
            Your signature and entries have been securely captured, recorded, and finalized in the document audit trail.
          </p>
          
          <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--hairline)', borderRadius: 'var(--rounded-lg)', padding: '24px', marginBottom: '28px', textAlign: 'left' }}>
            <h4 className="body-sm font-medium" style={{ color: 'var(--ink)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              🔒 View & Download Signed Document
            </h4>
            <p className="caption mute" style={{ lineHeight: '1.5', marginBottom: '16px' }}>
              Your agreement is finalized and securely recorded. You can view it, print it, or export a certified PDF copy directly below.
            </p>
            <button 
              className="button-primary w-full" 
              onClick={() => {
                const searchStr = window.location.search;
                navigate(`/view/${document.id}${searchStr}`);
              }}
              style={{ height: '40px' }}
            >
              View & Download Document
            </button>
          </div>

          <button 
            className="button-outline w-full" 
            onClick={() => navigate('/')}
            style={{ height: '40px' }}
          >
            Return to Home Page
          </button>
        </div>
      </section>
    );
  }

  if (!document) return <div style={{ color: 'white', textAlign: 'center', marginTop: 100 }}>Loading...</div>;

  return (
    <section className="page-section active">
      {/* Dynamic Portal Header based on owner plan */}
      {ownerPlan !== 'Free' ? (
        <div style={{
          background: 'rgba(10, 10, 12, 0.6)',
          backdropFilter: 'blur(16px)',
          borderBottom: '1px solid var(--hairline)',
          padding: '16px var(--xl)',
          position: 'sticky',
          top: 0,
          zIndex: 99,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap' as const,
          gap: '12px',
          maxWidth: '100%',
          margin: '0 auto 20px',
          borderRadius: '0 0 var(--rounded-lg) var(--rounded-lg)'
        }}>
          <div>
            {branding.logoUrl ? (
              <img 
                src={branding.logoUrl} 
                alt="Agency Logo" 
                style={{ maxWidth: '180px', height: 'auto', objectFit: 'contain' }} 
              />
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '22px', height: '22px', borderRadius: '4px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--hairline)', color: '#fff', fontSize: '11px', fontWeight: 'bold' }}>📄</span>
                <span style={{ fontSize: '13px', fontWeight: '600', color: '#fff', letterSpacing: '-0.3px' }}>Client Portal</span>
              </div>
            )}
          </div>
          <div>
            {branding.email ? (
              <button 
                onClick={() => setShowContactModal(true)}
                className="caption"
                style={{ 
                  color: 'var(--accent-blue)', 
                  textDecoration: 'underline', 
                  fontSize: '13px', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '6px',
                  fontWeight: 500,
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer'
                }}
              >
                ✉️ Support: {branding.email}
              </button>
            ) : (
              <span className="caption mute" style={{ fontSize: '12px' }}>
                Certified Document Workspace
              </span>
            )}
          </div>
        </div>
      ) : (
        /* Free & Starter plans show standard Portaleap logo & text */
        <div style={{
          background: 'rgba(10, 10, 12, 0.6)',
          backdropFilter: 'blur(16px)',
          borderBottom: '1px solid var(--hairline)',
          padding: '16px var(--xl)',
          position: 'sticky',
          top: 0,
          zIndex: 99,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap' as const,
          gap: '12px',
          maxWidth: '100%',
          margin: '0 auto 20px',
          borderRadius: '0 0 var(--rounded-lg) var(--rounded-lg)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <img 
              src="/lib/logo.png" 
              alt="Portaleap Logo" 
              style={{ maxWidth: '130px', height: 'auto', objectFit: 'contain', filter: 'invert(1)' }} 
            />
            <span style={{ fontSize: '14px', fontWeight: 'bold', color: '#fff', letterSpacing: '-0.3px' }}>Portaleap</span>
          </div>
          <span className="caption mute" style={{ fontSize: '11px', color: 'var(--mute)' }}>
            Powered by Portaleap (Free Tier)
          </span>
        </div>
      )}

      <div className="client-signing-wrapper">
        <div className="glow-orange"></div>
        <div className="signing-header">
          <h2 className="display-xl text-center">Review & Sign</h2>
          <p className="subtitle text-center mt-sm">Please complete the required fields below.</p>
        </div>

      <div className="scrollable-wrapper" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start' }}>
        {totalPages > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '16px', background: 'rgba(255,255,255,0.05)', padding: '8px 16px', borderRadius: '8px', border: '1px solid var(--hairline)' }}>
            <button 
              className="button-ghost" 
              disabled={currentPage <= 1} 
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              style={{ padding: '4px 8px' }}
            >
              Previous
            </button>
            <span className="caption font-medium">Page {currentPage} of {totalPages}</span>
            <button 
              className="button-ghost" 
              disabled={currentPage >= totalPages} 
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              style={{ padding: '4px 8px' }}
            >
              Next
            </button>
          </div>
        )}
        <div className="email-mockup" id="client-document" style={{ position: 'relative', width: '100%', maxWidth: `min(100%, ${docDimensions.width}px)`, aspectRatio: `${docDimensions.width} / ${docDimensions.height}`, background: 'white', margin: '10px auto 40px', color: 'black', overflow: 'hidden', flexShrink: 0 }}>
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
            const pctLeft = `${(tag.x / docDimensions.width) * 100}%`;
            const pctTop = `${(tag.y / docDimensions.height) * 100}%`;
            const pctWidth = `${(tag.width / docDimensions.width) * 100}%`;
            const pctHeight = `${(tag.height / docDimensions.height) * 100}%`;

            if (tag.type === 'logo') {
              return (
                <div 
                  key={tag.id} 
                  className="client-field-input" 
                  style={{ 
                    left: pctLeft, 
                    top: pctTop, 
                    width: pctWidth, 
                    border: 'none',
                    background: 'transparent',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden'
                  }}
                >
                  {branding.logoUrl ? (
                    <img 
                      src={branding.logoUrl} 
                      alt="Agency Logo" 
                      style={{ width: '100%', objectFit: 'contain' }} 
                    />
                  ) : (
                    <div style={{ fontSize: '10px', color: 'var(--mute)' }}>Logo</div>
                  )}
                </div>
              );
            } else if (tag.type === 'branding_email') {
              return (
                <div 
                  key={tag.id} 
                  className="client-field-input" 
                  style={{ 
                    left: pctLeft, 
                    top: pctTop, 
                    width: pctWidth, 
                    height: pctHeight,
                    border: 'none',
                    background: 'transparent',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-start',
                    fontSize: '12px',
                    fontWeight: 500,
                    color: '#000',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {branding.email ? (
                    <button 
                      onClick={() => setShowContactModal(true)} 
                      style={{ 
                        color: 'var(--accent-blue)', 
                        textDecoration: 'underline', 
                        background: 'transparent',
                        border: 'none',
                        padding: 0,
                        font: 'inherit',
                        cursor: 'pointer'
                      }}
                    >
                      {branding.email}
                    </button>
                  ) : (
                    <span>portaleapofficial@gmail.com</span>
                  )}
                </div>
              );
            } else if (tag.type === 'signature') {
              const hasSignature = !!responses[tag.id];
              return (
                <button
                  type="button"
                  key={tag.id}
                  className="client-field-input signature-btn"
                  style={{ 
                    left: pctLeft, 
                    top: pctTop, 
                    width: pctWidth, 
                    height: pctHeight,
                    minWidth: '44px',
                    minHeight: '44px',
                    padding: 0,
                    outline: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: 'inherit'
                  }}
                  onClick={() => openSignaturePad(tag.id)}
                  aria-label={`Signature field. ${hasSignature ? 'Signed' : 'Click to sign.'}`}
                >
                  {hasSignature ? (
                    <img src={responses[tag.id]} alt="Signature" className="signed-img" />
                  ) : (
                    <span>Click to Sign</span>
                  )}
                </button>
              );
            } else if (tag.type === 'checkbox') {
              const isChecked = responses[tag.id] === 'checked';
              return (
                <button 
                  type="button"
                  key={tag.id} 
                  role="checkbox"
                  aria-checked={isChecked}
                  aria-label="Checkbox field"
                  className="client-field-input" 
                  style={{ 
                    left: pctLeft, 
                    top: pctTop, 
                    width: pctWidth, 
                    height: pctHeight,
                    minWidth: '44px',
                    minHeight: '44px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: isChecked ? 'rgba(59, 158, 255, 0.08)' : 'rgba(0,0,0,0.03)',
                    border: isChecked ? '1px solid var(--accent-blue)' : '1px dashed rgba(0,0,0,0.2)',
                    borderRadius: '4px',
                    color: 'var(--accent-blue)',
                    transition: 'all 0.15s ease',
                    outline: 'none'
                  }}
                  onClick={() => handleInputChange(tag.id, isChecked ? 'unchecked' : 'checked')}
                >
                  {isChecked && (
                    <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" style={{ animation: 'spin 0.2s ease-out' }}>
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </button>
              );
            } else if (tag.type === 'date') {
              return (
                <div 
                  key={tag.id} 
                  className="client-field-input" 
                  style={{ 
                    left: pctLeft, 
                    top: pctTop, 
                    width: pctWidth, 
                    height: pctHeight,
                    minWidth: '44px',
                    minHeight: '44px',
                    padding: '4px 6px' 
                  }}
                >
                  <input
                    type="date"
                    aria-label="Date field"
                    onChange={(e) => handleInputChange(tag.id, e.target.value)}
                    style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', height: '100%', fontFamily: 'inherit', fontSize: '13px', cursor: 'pointer' }}
                  />
                </div>
              );
            } else if (tag.type === 'whiteout') {
              return (
                <div 
                  key={tag.id} 
                  style={{ 
                    position: 'absolute',
                    left: pctLeft, 
                    top: pctTop, 
                    width: pctWidth, 
                    height: pctHeight,
                    background: '#ffffff',
                    border: 'none',
                    zIndex: 9,
                    pointerEvents: 'none'
                  }}
                />
              );
            } else if (tag.type.startsWith('shape:')) {
              const parts = tag.type.split(':');
              const shapeType = parts[1] || 'line';
              const strokeColor = parts[2] || '#0f172a';
              const thickness = parseInt(parts[3], 10) || 2;
              const fillColor = parts[4] || 'transparent';
              const shapeZIndex = shapeType === 'line' ? 2 : 1;

              return (
                <div key={tag.id} style={{ position: 'absolute', left: pctLeft, top: pctTop, width: pctWidth, height: pctHeight, zIndex: shapeZIndex, pointerEvents: 'none' }}>
                  {shapeType === 'line' && (
                    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <div style={{ width: '100%', height: `${thickness}px`, background: strokeColor, borderRadius: '2px' }} />
                    </div>
                  )}
                  {shapeType === 'circle' && (
                    <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                      <circle cx="50" cy="50" r="44" stroke={strokeColor} strokeWidth={thickness * 2} fill={fillColor} />
                    </svg>
                  )}
                  {shapeType === 'square' && (
                    <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                      <rect x="5" y="5" width="90" height="90" stroke={strokeColor} strokeWidth={thickness * 2} fill={fillColor} rx="4" />
                    </svg>
                  )}
                  {shapeType === 'hexagon' && (
                    <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                      <polygon points="50,5 95,27.5 95,72.5 50,95 5,72.5 5,27.5" stroke={strokeColor} strokeWidth={thickness * 2} fill={fillColor} strokeLinejoin="round" />
                    </svg>
                  )}
                </div>
              );
            } else if (tag.type.startsWith('text_overlay:')) {
              const parts = tag.type.split(':');
              const content = parts[1] || '';
              const fontSize = parseInt(parts[2], 10) || 14;
              const fontFamily = parts[3] || 'Arial';
              const isBold = parts[4] === 'true';
              const isItalic = parts[5] === 'true';
              const isUnderline = parts[6] === 'true';
              const color = parts[7] || '#000000';
              const align = parts[8] || 'left';
              return (
                <div 
                  key={tag.id} 
                  style={{ 
                    position: 'absolute',
                    left: pctLeft, 
                    top: pctTop, 
                    width: pctWidth, 
                    height: pctHeight,
                    border: 'none',
                    background: 'transparent',
                    display: 'block',
                    padding: '0 8px',
                    fontSize: `${fontSize}px`,
                    fontFamily: fontFamily,
                    fontWeight: isBold ? 'bold' : 'normal',
                    fontStyle: isItalic ? 'italic' : 'normal',
                    textDecoration: isUnderline ? 'underline' : 'none',
                    color: color,
                    textAlign: align as any,
                    wordBreak: 'break-word',
                    whiteSpace: 'pre-wrap',
                    lineHeight: '1.2',
                    zIndex: 9,
                    pointerEvents: 'none',
                    userSelect: 'none',
                    overflow: 'hidden'
                  }}
                >
                  {content.split('\n').map((line, i, arr) => (
                    <span key={i}>
                      {line}
                      {i < arr.length - 1 && <br />}
                    </span>
                  ))}
                </div>
              );
            } else if (tag.type.startsWith('custom_tag:')) {
              const parts = tag.type.split(':');
              const label = parts[1] || 'Custom Field';
              const placeholder = parts[2] || `Enter ${label}...`;
              return (
                <div 
                  key={tag.id} 
                  className="client-field-input" 
                  style={{ 
                    left: pctLeft, 
                    top: pctTop, 
                    width: pctWidth, 
                    height: pctHeight,
                    minWidth: '44px',
                    minHeight: '44px' 
                  }}
                >
                  <input
                    type="text"
                    placeholder={placeholder}
                    aria-label={label}
                    onChange={(e) => handleInputChange(tag.id, e.target.value)}
                  />
                </div>
              );
            } else {
              const fieldLabel = tag.type.charAt(0).toUpperCase() + tag.type.slice(1);
              return (
                <div 
                  key={tag.id} 
                  className="client-field-input" 
                  style={{ 
                    left: pctLeft, 
                    top: pctTop, 
                    width: pctWidth, 
                    height: pctHeight,
                    minWidth: '44px',
                    minHeight: '44px' 
                  }}
                >
                  <input
                    type="text"
                    placeholder={fieldLabel}
                    aria-label={fieldLabel}
                    onChange={(e) => handleInputChange(tag.id, e.target.value)}
                  />
                </div>
              );
            }
          })}
        </div>
      </div>

        <div className="text-center mt-xl mb-xl">
          <button className="button-primary" onClick={submitDocument}>Submit Document</button>
        </div>
      </div>

      {showSignaturePad && (
        <div className="modal-overlay" style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(12px)', zIndex: 9999 }}>
          <div 
            className="modal-card" 
            role="dialog"
            aria-modal="true"
            aria-labelledby="signature-modal-title"
            style={{ position: 'relative', width: '100%', maxWidth: 'min(500px, calc(100vw - 24px))', padding: '24px', background: 'rgba(10, 10, 12, 0.95)', border: '1px solid rgba(255, 255, 255, 0.08)' }}
          >
            {/* Close Button */}
            <button
              onClick={() => { setShowSignaturePad(false); setActiveTagId(null); }}
              style={{ position: 'absolute', top: '20px', right: '20px', color: 'var(--mute)', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--hairline)', cursor: 'pointer' }}
              className="button-ghost"
              aria-label="Close modal"
            >
              <X size={16} />
            </button>

            {/* Modal Title */}
            <h3 id="signature-modal-title" className="heading-md" style={{ marginBottom: '20px', letterSpacing: '-0.5px' }}>Provide Your Signature</h3>
            
            {/* Glassmorphic Tabs Navigation */}
            <div style={{ display: 'flex', background: 'rgba(255, 255, 255, 0.03)', padding: '4px', borderRadius: '8px', border: '1px solid var(--hairline)', marginBottom: '20px' }}>
              <button 
                onClick={() => setSigTab('draw')}
                style={{
                  flex: 1,
                  height: '34px',
                  borderRadius: '6px',
                  fontSize: '13px',
                  fontWeight: 500,
                  transition: 'all 0.2s',
                  background: sigTab === 'draw' ? 'var(--primary)' : 'transparent',
                  color: sigTab === 'draw' ? 'var(--primary-on)' : 'var(--mute)'
                }}
              >
                ✍️ Draw Signature
              </button>
              <button 
                onClick={() => setSigTab('upload')}
                style={{
                  flex: 1,
                  height: '34px',
                  borderRadius: '6px',
                  fontSize: '13px',
                  fontWeight: 500,
                  transition: 'all 0.2s',
                  background: sigTab === 'upload' ? 'var(--primary)' : 'transparent',
                  color: sigTab === 'upload' ? 'var(--primary-on)' : 'var(--mute)'
                }}
              >
                📤 Upload Image
              </button>
            </div>

            {/* Tab Contents */}
            {sigTab === 'draw' ? (
              <div
                ref={canvasWrapperRef}
                className="signature-canvas-wrapper mt-sm mb-md"
                style={{
                  background: 'white',
                  border: '1px solid var(--hairline-strong)',
                  borderRadius: 'var(--rounded-md)',
                  padding: '8px',
                  overflow: 'hidden',
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  touchAction: 'none'
                }}
              >
                <SignatureCanvas
                  ref={sigCanvas}
                  penColor="black"
                  canvasProps={{
                    width: canvasSize.width,
                    height: canvasSize.height,
                    className: 'sigCanvas',
                    style: {
                      width: `${canvasSize.width}px`,
                      height: `${canvasSize.height}px`,
                      display: 'block',
                      background: 'white',
                      touchAction: 'none',
                      cursor: 'crosshair'
                    }
                  }}
                />
              </div>
            ) : (
              <div className="mb-md" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{
                  border: '1px dashed var(--hairline-strong)',
                  background: 'rgba(255, 255, 255, 0.01)',
                  borderRadius: 'var(--rounded-md)',
                  padding: '24px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minHeight: '150px',
                  cursor: 'pointer',
                  position: 'relative'
                }}
                onClick={() => window.document.getElementById('sig-image-file')?.click()}
                >
                  <input 
                    type="file" 
                    id="sig-image-file" 
                    accept="image/png, image/jpeg, image/jpg" 
                    style={{ display: 'none' }}
                    onChange={handleSignatureUpload}
                  />
                  {uploadedSigUrl ? (
                    <img 
                      src={uploadedSigUrl} 
                      alt="Signature Preview" 
                      style={{ maxHeight: '120px', maxWidth: '100%', objectFit: 'contain', background: 'white', padding: '8px', borderRadius: '4px' }} 
                    />
                  ) : (
                    <>
                      <span style={{ fontSize: '28px', marginBottom: '8px' }}>📁</span>
                      <span className="body-sm font-medium" style={{ color: 'var(--ink)' }}>Choose file or Drag & Drop</span>
                      <span className="caption mute mt-xs">Supports PNG, JPEG up to 5MB</span>
                    </>
                  )}
                </div>
                {uploadedSigUrl && (
                  <button 
                    className="button-ghost" 
                    onClick={() => setUploadedSigUrl(null)}
                    style={{ height: '32px', fontSize: '12px', width: 'fit-content', alignSelf: 'center' }}
                  >
                    Clear Image
                  </button>
                )}
              </div>
            )}

            {/* Modal Actions */}
            <div style={{ display: 'flex', gap: '12px', marginTop: '24px', borderTop: '1px solid var(--divider-soft)', paddingTop: '16px', flexWrap: 'wrap' }}>
              <button className="button-primary" style={{ flex: '1 1 100%', height: '40px' }} onClick={acceptSignature}>Accept Signature</button>
              {sigTab === 'draw' && (
                <button className="button-ghost" style={{ flex: '1 1 calc(50% - 6px)', height: '40px', padding: 0 }} onClick={() => sigCanvas.current?.clear()}>Clear</button>
              )}
              <button className="button-outline" style={{ flex: sigTab === 'draw' ? '1 1 calc(50% - 6px)' : '1 1 100%', height: '40px', padding: 0 }} onClick={() => setShowSignaturePad(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
      <EmailContactModal
        isOpen={showContactModal}
        onClose={() => setShowContactModal(false)}
        email={branding.email || 'portaleapofficial@gmail.com'}
        title="Contact Agency"
        description="Need to reach the agency regarding this contract? You can copy their contact address or compose an email using the options below."
      />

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
    </section>
  );
}
