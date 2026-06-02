import { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
// @ts-ignore - Bypass missing default export typing in CommonJS package
import SignatureCanvas from 'react-signature-canvas';
import { db, Tag, Document } from '../lib/db';
import { emailService } from '../lib/email';
import { PdfViewer } from '../components/PdfViewer';
import { OWNER_EMAIL, supabase } from '../lib/supabase';
import { generateSignature } from '../lib/utils';
import { EmailContactModal } from '../components/EmailContactModal';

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
  
  // Custom Dual-Mode Signature (Draw vs Upload) states
  const [sigTab, setSigTab] = useState<'draw' | 'upload'>('draw');
  const [uploadedSigUrl, setUploadedSigUrl] = useState<string | null>(null);

  // Growth-loop post-signing success screen state
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);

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

      const doc = await db.getDocument(rec.document_id);
      if (!doc || doc.status === 'Signed') {
        navigate('/404', { replace: true });
        return;
      }

      setDocument(doc);
      
      db.getTags(doc.id).then(allTags => {
        const visibleTags = allTags.filter(t => !t.group_id || t.group_id === rec.group_id);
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
      const urlPlan = searchParams.get('plan');
      const urlEmail = searchParams.get('email');
      const urlLogo = searchParams.get('logo');
      const urlSig = searchParams.get('sig');

      let plan = 'Free';
      let finalEmail = '';
      let finalLogo = '';

      const hasWhitelabelParams = !!(urlPlan || urlEmail || urlLogo || urlSig);

      if (hasWhitelabelParams) {
        if (!urlPlan || !urlSig) {
          // If whitelabel parameters are present, they MUST include both plan and signature!
          navigate('/404', { replace: true });
          return;
        }

        const computedSig = await generateSignature(token, urlPlan, urlEmail || '', urlLogo || '');
        if (computedSig !== urlSig) {
          // Cryptographic signature check failed! URL parameters have been tampered with.
          navigate('/404', { replace: true });
          return;
        }

        plan = urlPlan;
        finalEmail = urlEmail || '';
        if (urlLogo) {
          if (urlLogo.startsWith('http') || urlLogo.startsWith('data:')) {
            finalLogo = urlLogo;
          } else if (supabase) {
            const { data } = supabase.storage.from('documents').getPublicUrl(urlLogo);
            finalLogo = data?.publicUrl || '';
          } else {
            finalLogo = urlLogo;
          }
        }
      }

      // Secure database backup fallback
      if (plan === 'Free') {
        const dbPlan = await db.getUserPlan(doc.owner_id);
        if (dbPlan !== 'Free') {
          plan = dbPlan;
          const settings = await db.getBrandingSettings(doc.owner_id);
          finalEmail = settings.email || await db.getUserEmail(doc.owner_id);
          finalLogo = settings.logoUrl;
        }
      }

      setOwnerPlan(plan);
      if (plan !== 'Free') {
        setBranding({ logoUrl: finalLogo, email: finalEmail });
      }
    }
    fetchData();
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
      alert("Please upload a valid image file (PNG, JPG, or JPEG).");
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
        alert("Please draw your signature first.");
      }
    } else {
      if (uploadedSigUrl) {
        handleInputChange(activeTagId, uploadedSigUrl);
        setShowSignaturePad(false);
        setActiveTagId(null);
      } else {
        alert("Please upload a signature image first.");
      }
    }
  };

  const submitDocument = async () => {
    if (!document) return;

    try {
      // Build payload array
      const payload = Object.keys(responses).map(key => ({
        tag_id: key,
        value: responses[key]
      }));

      if (payload.length === 0) {
        alert("Please complete the signature and smart fields before submitting.");
        return;
      }

      await db.saveResponses(payload);

      const allTags = await db.getTags(document.id);
      const allResponses = await db.getResponses(document.id);
      
      const requiredTags = allTags.filter((t: Tag) => t.type !== 'whiteout' && !t.type.startsWith('text_overlay'));
      const hasAllResponses = requiredTags.every((t: Tag) => allResponses.some((r: any) => r.tag_id === t.id));

      if (hasAllResponses) {
        await db.updateDocumentStatus(document.id, 'Signed');

        // Log signing event
        await db.addActivityLog({
          event: `Document "${document.title}" was completely signed by all parties`,
          type: 'signing',
          workspace_id: document.workspace_id
        });

        // Trigger Resend transactional email notification to the owner
        const ownerEmail = OWNER_EMAIL;
        const baseUrl = window.location.origin;
        const viewUrl = `${baseUrl}/view/${document.id}`;
        emailService.sendDocumentSignedEmail(ownerEmail, document.title, viewUrl);
      } else {
        // Log that ONE party signed
        await db.addActivityLog({
          event: `A signer completed their portion of "${document.title}"`,
          type: 'signing',
          workspace_id: document.workspace_id
        });
      }

      // Transition to gorgeous success lead-generation screen
      setIsSubmitted(true);
    } catch (err: any) {
      console.error("Signature submission failure:", err);
      alert(`Failed to submit signature: ${err.message || String(err)}`);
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
        /* Free & Starter plans show standard OmniFlow logo & text */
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
          maxWidth: '100%',
          margin: '0 auto 20px',
          borderRadius: '0 0 var(--rounded-lg) var(--rounded-lg)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <img 
              src="/lib/logo.png" 
              alt="OmniFlow Logo" 
              style={{ maxWidth: '130px', height: 'auto', objectFit: 'contain', filter: 'invert(1)' }} 
            />
            <span style={{ fontSize: '14px', fontWeight: 'bold', color: '#fff', letterSpacing: '-0.3px' }}>OmniFlow</span>
          </div>
          <span className="caption mute" style={{ fontSize: '11px', color: 'var(--mute)' }}>
            Powered by OmniFlow (Free Tier)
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
        <div className="email-mockup" id="client-document" style={{ position: 'relative', width: '100%', maxWidth: docDimensions.width, aspectRatio: `${docDimensions.width} / ${docDimensions.height}`, background: 'white', margin: '10px auto 40px', color: 'black', overflow: 'hidden', flexShrink: 0 }}>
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
                    <span>ominiflowofficial@gmail.com</span>
                  )}
                </div>
              );
            } else if (tag.type === 'signature') {
              const hasSignature = !!responses[tag.id];
              return (
                <div
                  key={tag.id}
                  className="client-field-input signature-btn"
                  style={{ left: pctLeft, top: pctTop, width: pctWidth, height: pctHeight }}
                  onClick={() => openSignaturePad(tag.id)}
                >
                  {hasSignature ? (
                    <img src={responses[tag.id]} alt="Signature" className="signed-img" />
                  ) : (
                    <span>Click to Sign</span>
                  )}
                </div>
              );
            } else if (tag.type === 'checkbox') {
              const isChecked = responses[tag.id] === 'checked';
              return (
                <div 
                  key={tag.id} 
                  className="client-field-input" 
                  style={{ 
                    left: pctLeft, 
                    top: pctTop, 
                    width: pctWidth, 
                    height: pctHeight,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: isChecked ? 'rgba(59, 158, 255, 0.08)' : 'rgba(0,0,0,0.03)',
                    border: isChecked ? '1px solid var(--accent-blue)' : '1px dashed rgba(0,0,0,0.2)',
                    borderRadius: '4px',
                    color: 'var(--accent-blue)',
                    transition: 'all 0.15s ease'
                  }}
                  onClick={() => handleInputChange(tag.id, isChecked ? 'unchecked' : 'checked')}
                >
                  {isChecked && (
                    <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" style={{ animation: 'spin 0.2s ease-out' }}>
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </div>
              );
            } else if (tag.type === 'date') {
              return (
                <div key={tag.id} className="client-field-input" style={{ left: pctLeft, top: pctTop, width: pctWidth, height: pctHeight, padding: '4px 6px' }}>
                  <input
                    type="date"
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
            } else if (tag.type.startsWith('text_overlay:')) {
              const parts = tag.type.split(':');
              const content = parts[1] || '';
              const fontSize = parseInt(parts[2], 10) || 14;
              const fontFamily = parts[3] || 'Arial';
              const isBold = parts[4] === 'true';
              const isItalic = parts[5] === 'true';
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
                    zIndex: 9,
                    pointerEvents: 'none',
                    userSelect: 'none'
                  }}
                >
                  {content}
                </div>
              );
            } else if (tag.type.startsWith('custom_tag:')) {
              const parts = tag.type.split(':');
              const label = parts[1] || 'Custom Field';
              const placeholder = parts[2] || `Enter ${label}...`;
              return (
                <div key={tag.id} className="client-field-input" style={{ left: pctLeft, top: pctTop, width: pctWidth, height: pctHeight }}>
                  <input
                    type="text"
                    placeholder={placeholder}
                    onChange={(e) => handleInputChange(tag.id, e.target.value)}
                  />
                </div>
              );
            } else {
              return (
                <div key={tag.id} className="client-field-input" style={{ left: pctLeft, top: pctTop, width: pctWidth, height: pctHeight }}>
                  <input
                    type="text"
                    placeholder={tag.type.charAt(0).toUpperCase() + tag.type.slice(1)}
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
          <div className="modal-card" style={{ maxWidth: 500, padding: '32px', background: 'rgba(10, 10, 12, 0.95)', border: '1px solid rgba(255, 255, 255, 0.08)' }}>
            
            {/* Modal Title */}
            <h3 className="heading-md" style={{ marginBottom: '20px', letterSpacing: '-0.5px' }}>Provide Your Signature</h3>
            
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
              <div className="signature-canvas-wrapper mt-sm mb-md" style={{ background: 'white', border: '1px solid var(--hairline-strong)', borderRadius: 'var(--rounded-md)', padding: '8px', overflow: 'hidden' }}>
                <SignatureCanvas
                  ref={sigCanvas}
                  penColor="black"
                  canvasProps={{ width: 420, height: 200, className: 'sigCanvas', style: { width: '100%', display: 'block', background: 'white' } }}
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
            <div style={{ display: 'flex', gap: '12px', marginTop: '24px', borderTop: '1px solid var(--divider-soft)', paddingTop: '16px' }}>
              <button className="button-primary" style={{ flex: 1, height: '40px' }} onClick={acceptSignature}>Accept Signature</button>
              {sigTab === 'draw' && (
                <button className="button-ghost" style={{ height: '40px', padding: '0 16px' }} onClick={() => sigCanvas.current?.clear()}>Clear</button>
              )}
              <button className="button-outline" style={{ height: '40px', padding: '0 16px' }} onClick={() => setShowSignaturePad(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
      <EmailContactModal
        isOpen={showContactModal}
        onClose={() => setShowContactModal(false)}
        email={branding.email || 'ominiflowofficial@gmail.com'}
        title="Contact Agency"
        description="Need to reach the agency regarding this contract? You can copy their contact address or compose an email using the options below."
      />
    </section>
  );
}
