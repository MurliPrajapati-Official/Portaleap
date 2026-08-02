import { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { db, Tag, Document, Response } from '../lib/db';
import { PdfViewer } from '../components/PdfViewer';
import { ChevronLeft, Download, ShieldCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { EmailContactModal } from '../components/EmailContactModal';
import { setSigningDocumentSEO, resetOpenGraph } from '../lib/seo';


export default function Viewer() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [document, setDocument] = useState<Document | null>(null);
  const [tags, setTags] = useState<Tag[]>([]);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [docDimensions, setDocDimensions] = useState({ width: 640, height: 900 });
  const [loading, setLoading] = useState(true);
  const [ownerPlan, setOwnerPlan] = useState<string>('Free');
  const [branding, setBranding] = useState({ logoUrl: '', email: '' });
  const [isOwnerLoggedIn, setIsOwnerLoggedIn] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [groupStatuses, setGroupStatuses] = useState<Record<string, boolean>>({});
  const [alertConfig, setAlertConfig] = useState<{ show: boolean; title: string; message: string; type: 'success' | 'error' | 'warning' | 'info'; onConfirm?: () => void; isConfirm?: boolean } | null>(null);

  const showAlert = (message: string, type: 'success' | 'error' | 'warning' | 'info' = 'info', title: string = 'Notice') => {
    setAlertConfig({ show: true, title, message, type });
  };

  useEffect(() => {
    if (alertConfig && alertConfig.show) {
      window.document.body.style.overflow = 'hidden';
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setAlertConfig(null);
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        window.document.body.style.overflow = '';
      };
    }
  }, [alertConfig]);

  useEffect(() => {
    async function fetchCompletedDoc() {
      if (!id) return;
      try {
        setLoading(true);
        const user = await db.getUser();
        setIsOwnerLoggedIn(!!user);

        const doc = await db.getDocument(id);
        if (!doc) {
          setAlertConfig({
            show: true,
            title: "Not Found",
            message: "Document not found",
            type: "error",
            onConfirm: () => navigate('/dashboard')
          });
          return;
        }

        const tagList = await db.getTags(id);
        const respList = await db.getResponses(id);

        // Get secure signed URL for the document file to render (private bucket storage)
        if (doc.file_url) {
          const tokenParam = searchParams.get('token') || '';
          const signedFileUrl = await db.getSignedUrl(doc.file_url, tokenParam);
          doc.file_url = signedFileUrl;
        }

        setDocument(doc);
        setTags(tagList);

        let plan = 'Free';
        let finalEmail = '';
        let finalLogo = '';

        // Secure database resolution (avoids relying on easily forgeable query parameters)
        const dbPlan = await db.getUserPlan(doc.owner_id);
        if (dbPlan !== 'Free') {
          plan = dbPlan;
          const settings = await db.getBrandingSettings(doc.owner_id);
          finalEmail = settings.email || await db.getUserEmail(doc.owner_id);
          finalLogo = settings.logoUrl;
          if (finalLogo && !finalLogo.startsWith('http') && !finalLogo.startsWith('data:') && supabase) {
            const { data } = supabase.storage.from('documents').getPublicUrl(finalLogo);
            finalLogo = data?.publicUrl || '';
          }
        }

        setOwnerPlan(plan);
        if (plan !== 'Free') {
          setBranding({ logoUrl: finalLogo, email: finalEmail });
        }

        // Convert responses list to a fast mapping of tag_id -> value
        const respMap: Record<string, string> = {};
        respList.forEach((r: Response) => {
          respMap[r.tag_id] = r.value;
        });
        setResponses(respMap);

        // Calculate group statuses
        const groups = new Set<string>();
        tagList.forEach((t: Tag) => {
          if (t.group_id) groups.add(t.group_id);
        });
        
        const gStatus: Record<string, boolean> = {};
        groups.forEach(g => {
          const reqTags = tagList.filter((t: Tag) => t.group_id === g && t.type !== 'whiteout' && !t.type.startsWith('text_overlay'));
          if (reqTags.length > 0) {
            gStatus[g] = reqTags.every((t: Tag) => respList.some((r: Response) => r.tag_id === t.id));
          }
        });
        setGroupStatuses(gStatus);

        // Update Open Graph Social Share Meta Tags for Shared Link
        setSigningDocumentSEO(doc.title, finalLogo);
      } catch (err) {
        console.error(err);
        showAlert("Failed to load document data.", "error", "Error");
      } finally {
        setLoading(false);
      }
    }

    fetchCompletedDoc();

    return () => {
      resetOpenGraph();
    };
  }, [id, navigate, searchParams]);

  if (loading) {
    return <div style={{ color: 'white', textAlign: 'center', marginTop: 100 }}>Loading completed document...</div>;
  }

  if (!document) return null;

  return (
    <section className="page-section active" style={{ padding: '40px var(--xl) var(--section)' }}>
      <div className="glow-blue"></div>
      
      {/* Header with back button & metadata */}
      <div className="no-print" style={{ maxWidth: '100%', margin: '0 auto 32px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative', zIndex: 10 }}>
        <div>
          <button 
            className="button-ghost" 
            onClick={() => navigate(isOwnerLoggedIn ? '/dashboard' : '/')}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', height: '32px', padding: '0 12px', fontSize: '13px', marginBottom: '16px' }}
          >
            <ChevronLeft size={16} /> {isOwnerLoggedIn ? 'Back to Dashboard' : 'Return to Home'}
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <h2 className="heading-md" style={{ fontSize: '28px', letterSpacing: '-0.5px' }}>{document.title}</h2>
            {document.status === 'Signed' ? (
              <span className="section-eyebrow green" style={{ margin: 0 }}>
                <ShieldCheck size={14} /> Signed Securely
              </span>
            ) : (
              <span className="section-eyebrow orange" style={{ margin: 0 }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent-orange)', display: 'inline-block' }}></span>
                Pending Client Signatures
              </span>
            )}
          </div>
          <p className="caption mute mt-xs">
            {document.status === 'Signed' ? 'Completed Document Record' : 'Active Document (Unsigned)'} • ID: {document.id}
          </p>

          {Object.keys(groupStatuses).length > 0 && document.status !== 'Signed' && (
            <div className="no-print" style={{ 
              marginTop: '16px', 
              padding: '12px 16px', 
              background: 'rgba(255,255,255,0.02)', 
              border: '1px solid var(--hairline)', 
              borderRadius: '8px',
              display: 'flex',
              gap: '12px',
              flexWrap: 'wrap',
              alignItems: 'center'
            }}>
              <span className="caption mute font-medium" style={{ marginRight: '8px' }}>Signer Status:</span>
              {Object.entries(groupStatuses).map(([group, isSigned]) => (
                <div key={group} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
                  <span style={{ 
                    width: 16, 
                    height: 16, 
                    borderRadius: '50%', 
                    background: isSigned ? 'rgba(17, 255, 153, 0.2)' : 'rgba(255, 128, 31, 0.2)',
                    color: isSigned ? 'var(--accent-green)' : 'var(--accent-orange)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '10px',
                    fontWeight: 'bold'
                  }}>
                    {isSigned ? '✓' : '—'}
                  </span>
                  <span style={{ color: isSigned ? 'var(--ink)' : 'var(--mute)' }}>{group}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <button 
          className="button-primary"
          onClick={() => window.print()}
          style={{ gap: '8px' }}
        >
          <Download size={16} /> Print / Export Record
        </button>
      </div>

      {/* PDF Canvas Overlaying the Client Responses */}
      <div className="scrollable-wrapper" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {totalPages > 1 && (
          <div className="no-print" style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '16px', background: 'rgba(255,255,255,0.05)', padding: '8px 16px', borderRadius: '8px', border: '1px solid var(--hairline)' }}>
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
        <div 
          className="email-mockup" 
          id="completed-document-viewer" 
          style={{ 
            position: 'relative', 
            width: docDimensions.width, 
            height: docDimensions.height, 
            background: 'white', 
            margin: '0 auto', 
            color: 'black', 
            overflow: 'hidden',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
            // @ts-ignore
            '--doc-aspect-ratio': `${docDimensions.width} / ${docDimensions.height}`
          }}
        >
        {document.file_url ? (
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
            <p>This is a mockup representation of your document.</p>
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

        {ownerPlan === 'Free' && (
          <div 
            className="print-only-logo"
            style={{
              position: 'absolute',
              bottom: '20px',
              left: '20px',
              height: '100px',
              zIndex: 100,
              pointerEvents: 'none',
              display: 'none'
            }}
          >
            <img 
              src="/lib/logo.png" 
              alt="Logo" 
              style={{
                height: '100px',
                width: 'auto',
                objectFit: 'contain',
                filter: 'invert(1)'
              }} 
            />
          </div>
        )}

        {/* Overlay Responses as Read-only elements */}
        {tags.filter(tag => tag.page === currentPage || tag.page === undefined).map(tag => {
          const value = responses[tag.id] || '';
          
          // Calculate percentage-based positioning for perfect print & screen scaling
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
                  cursor: 'default',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden'
                }}
              >
                {branding.logoUrl ? (
                  <img src={branding.logoUrl} alt="Agency Logo" style={{ maxWidth: '100%', objectFit: 'contain' }} />
                ) : (
                  <span style={{ fontSize: '10px', color: 'var(--mute)' }}>Logo</span>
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
                  cursor: 'default',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-start',
                  fontSize: '11px',
                  fontWeight: 500,
                  color: '#1d1d1f',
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
            return (
              <div 
                key={tag.id} 
                className="client-field-input" 
                style={{ 
                  left: pctLeft, 
                  top: pctTop, 
                  width: pctWidth, 
                  height: pctHeight,
                  border: value ? '1px solid rgba(17, 255, 153, 0.3)' : '1px dashed rgba(255, 128, 31, 0.4)',
                  background: value ? 'rgba(17, 255, 153, 0.05)' : 'rgba(255, 128, 31, 0.03)',
                  cursor: 'default',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'black'
                }}
              >
                {value ? (
                  <img src={value} alt="Signature" className="signed-img" style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }} />
                ) : (
                  <span className="caption mute" style={{ fontSize: '10px', fontWeight: 500 }}>✍️ Pending Signature</span>
                )}
              </div>
            );
          } else if (tag.type === 'checkbox') {
            const isChecked = value === 'checked';
            return (
              <div 
                key={tag.id} 
                className="client-field-input" 
                style={{ 
                  left: pctLeft, 
                  top: pctTop, 
                  width: pctWidth, 
                  height: pctHeight,
                  border: isChecked ? '1px solid rgba(17, 255, 153, 0.4)' : '1px dashed rgba(0, 0, 0, 0.15)',
                  background: isChecked ? 'rgba(17, 255, 153, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                  borderRadius: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--accent-green)',
                  cursor: 'default'
                }}
              >
                {isChecked && (
                  <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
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
          } else {
            return (
              <div 
                key={tag.id} 
                className="client-field-input" 
                style={{ 
                  left: pctLeft, 
                  top: pctTop, 
                  width: pctWidth, 
                  height: pctHeight,
                  border: value ? '1px solid rgba(0, 0, 0, 0.08)' : '1px dashed rgba(255, 128, 31, 0.4)',
                  background: value ? 'rgba(255, 255, 255, 0.8)' : 'rgba(255, 128, 31, 0.03)',
                  padding: '4px 8px',
                  display: 'flex',
                  alignItems: 'center',
                  fontSize: '11px',
                  fontWeight: 500,
                  color: '#1d1d1f',
                  cursor: 'default'
                }}
              >
                {value || <span className="mute" style={{ fontStyle: 'italic', fontSize: '10px', opacity: 0.7 }}>Pending client input</span>}
              </div>
            );
          }
        })}
      </div>
    </div>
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
