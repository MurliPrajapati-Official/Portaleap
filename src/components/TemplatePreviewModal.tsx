import { useState, useEffect } from 'react';
import { X, Layers, ArrowRight, Edit3, Eye, Plus, Trash2 } from 'lucide-react';

export interface TemplateClause {
  title: string;
  body: string;
}

export interface TemplatePreviewData {
  id: string;
  name: string;
  category: string;
  description: string;
  clauses?: TemplateClause[];
}

interface TemplatePreviewModalProps {
  show: boolean;
  template: TemplatePreviewData | null;
  onClose: () => void;
  onUseTemplate: (templateName: string, templateId: string, customClauses?: TemplateClause[]) => void;
  isCreating: boolean;
}

export function TemplatePreviewModal({
  show,
  template,
  onClose,
  onUseTemplate,
  isCreating
}: TemplatePreviewModalProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedTitle, setEditedTitle] = useState('');
  const [editedClauses, setEditedClauses] = useState<TemplateClause[]>([]);

  useEffect(() => {
    if (template) {
      setEditedTitle(template.name);
      if (template.clauses && template.clauses.length > 0) {
        setEditedClauses(template.clauses);
      } else {
        setEditedClauses([
          {
            title: '1. PURPOSE & SCOPE OF AGREEMENT',
            body: `This ${template.name} ("Agreement") governs the mutual obligations, scope of work, and performance standards between the contracting parties.`
          },
          {
            title: '2. CONFIDENTIALITY & PROPRIETARY DATA',
            body: 'All non-public business strategies, customer details, and trade secrets shared under this Agreement shall remain strictly confidential.'
          },
          {
            title: '3. COMPENSATION & PAYMENT TERMS',
            body: 'Payments shall be remitted in full according to agreed milestone schedules within fourteen (14) business days of invoice receipt.'
          },
          {
            title: '4. INTELLECTUAL PROPERTY RIGHTS',
            body: 'All custom deliverables, inventions, and code created hereunder shall vest exclusively with the Client upon settlement of account.'
          },
          {
            title: '5. GOVERNING LAW & JURISDICTION',
            body: 'This Agreement shall be governed by and enforced under applicable corporate commercial regulations.'
          }
        ]);
      }
    }
  }, [template]);

  if (!show || !template) return null;

  const handleUpdateClauseTitle = (index: number, newTitle: string) => {
    setEditedClauses(prev => prev.map((c, i) => i === index ? { ...c, title: newTitle } : c));
  };

  const handleUpdateClauseBody = (index: number, newBody: string) => {
    setEditedClauses(prev => prev.map((c, i) => i === index ? { ...c, body: newBody } : c));
  };

  const handleAddClause = () => {
    setEditedClauses(prev => [
      ...prev,
      {
        title: `${prev.length + 1}. ADDITIONAL CUSTOM CLAUSE`,
        body: 'Enter your custom agreement terms, conditions, or specific obligations here.'
      }
    ]);
  };

  const handleDeleteClause = (index: number) => {
    if (editedClauses.length <= 1) return;
    setEditedClauses(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(0, 0, 0, 0.8)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
        animation: 'fadeIn 0.2s ease-out'
      }}
      onClick={onClose}
    >
      <div
        className="card-surface"
        style={{
          width: '100%',
          maxWidth: '820px',
          maxHeight: '92vh',
          background: 'var(--surface-elevated)',
          border: '1px solid var(--hairline-strong)',
          borderRadius: '16px',
          boxShadow: '0 28px 60px rgba(0, 0, 0, 0.5)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '16px 24px',
            borderBottom: '1px solid var(--hairline)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'rgba(255, 255, 255, 0.02)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                background: 'rgba(59, 130, 246, 0.12)',
                border: '1px solid rgba(59, 130, 246, 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--accent-blue)'
              }}
            >
              <Layers size={20} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className="caption font-medium text-uppercase" style={{ color: 'var(--accent-blue)', fontSize: '11px', letterSpacing: '0.5px' }}>
                  {template.category} Template
                </span>
                <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '4px', background: isEditing ? 'rgba(255, 128, 31, 0.15)' : 'rgba(34, 197, 94, 0.15)', color: isEditing ? 'var(--accent-orange)' : 'var(--accent-green)', fontWeight: 'bold' }}>
                  {isEditing ? '✏️ Edit Mode' : '👁️ Preview Mode'}
                </span>
              </div>
              <h2 className="heading-md" style={{ margin: 0, fontSize: '19px' }}>{editedTitle}</h2>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {/* Toggle Edit/Preview Mode */}
            <button
              className="button-outline"
              onClick={() => setIsEditing(!isEditing)}
              style={{
                height: '34px',
                fontSize: '12px',
                padding: '0 14px',
                borderColor: isEditing ? 'var(--accent-orange)' : 'var(--hairline-strong)',
                color: isEditing ? 'var(--accent-orange)' : 'var(--ink)'
              }}
            >
              {isEditing ? <><Eye size={14} style={{ marginRight: '6px' }} /> View Paper Sheet</> : <><Edit3 size={14} style={{ marginRight: '6px' }} /> Edit Clauses</>}
            </button>

            <button
              className="button-ghost"
              onClick={onClose}
              style={{ width: '34px', height: '34px', padding: 0, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '24px', background: 'rgba(0, 0, 0, 0.2)' }}>
          {isEditing ? (
            /* EDITABLE MODE: Custom clause forms */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div style={{ background: 'var(--surface-card)', border: '1px solid var(--hairline-strong)', borderRadius: '10px', padding: '16px' }}>
                <label className="caption font-medium mute" style={{ fontSize: '11px', textTransform: 'uppercase' }}>Contract Title</label>
                <input
                  type="text"
                  className="text-input mt-xs"
                  value={editedTitle}
                  onChange={(e) => setEditedTitle(e.target.value)}
                  style={{ fontSize: '15px', fontWeight: 'bold' }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <h3 className="heading-sm" style={{ margin: 0, fontSize: '15px' }}>Template Clauses ({editedClauses.length})</h3>
                <button className="button-outline" onClick={handleAddClause} style={{ height: '30px', fontSize: '11px', padding: '0 12px' }}>
                  <Plus size={14} style={{ marginRight: '4px' }} /> Add Clause
                </button>
              </div>

              {editedClauses.map((clause, idx) => (
                <div key={idx} style={{ background: 'var(--surface-card)', border: '1px solid var(--hairline)', borderRadius: '10px', padding: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <input
                      type="text"
                      className="text-input"
                      value={clause.title}
                      onChange={(e) => handleUpdateClauseTitle(idx, e.target.value)}
                      style={{ fontSize: '12.5px', fontWeight: 'bold', color: 'var(--accent-orange)', width: '80%' }}
                    />
                    {editedClauses.length > 1 && (
                      <button
                        className="button-ghost"
                        onClick={() => handleDeleteClause(idx)}
                        style={{ color: 'var(--accent-red)', padding: '4px 8px', height: 'auto' }}
                        title="Remove Clause"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                  <textarea
                    className="text-input"
                    value={clause.body}
                    onChange={(e) => handleUpdateClauseBody(idx, e.target.value)}
                    rows={3}
                    style={{ fontSize: '12px', lineHeight: '1.5', width: '100%', resize: 'vertical' }}
                  />
                </div>
              ))}
            </div>
          ) : (
            /* PREVIEW MODE: Document Paper Sheet Mockup */
            <div>
              <p className="caption mute mb-md" style={{ fontSize: '13px' }}>
                {template.description} Click <strong>&quot;Edit Clauses&quot;</strong> above to customize terms before creating.
              </p>

              <div
                style={{
                  background: '#ffffff',
                  color: '#0f172a',
                  borderRadius: '8px',
                  padding: '36px 40px',
                  boxShadow: '0 10px 30px rgba(0, 0, 0, 0.2)',
                  fontFamily: 'serif',
                  lineHeight: '1.6'
                }}
              >
                {/* Paper Header */}
                <div style={{ borderBottom: '2px solid #0f172a', paddingBottom: '16px', marginBottom: '24px', textAlign: 'center' }}>
                  <h1 style={{ fontSize: '22px', fontWeight: 'bold', margin: 0, letterSpacing: '1px', textTransform: 'uppercase', color: '#0f172a' }}>
                    {editedTitle}
                  </h1>
                  <p style={{ fontSize: '11px', color: '#64748b', margin: '6px 0 0', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Standard Form Agreement • Portaleap Verified Template
                  </p>
                </div>

                {/* Recitals */}
                <div style={{ fontSize: '13px', marginBottom: '24px', color: '#334155' }}>
                  <p style={{ margin: 0 }}>
                    This <strong>{editedTitle}</strong> (&quot;Agreement&quot;) is entered into on ________________, by and between:
                  </p>
                  <div style={{ marginTop: '12px', paddingLeft: '16px', borderLeft: '3px solid #cbd5e1' }}>
                    <p style={{ margin: 0 }}><strong>PARTY A:</strong> [Disclosing Party / Company Name]</p>
                    <p style={{ margin: '4px 0 0' }}><strong>PARTY B:</strong> [Receiving Party / Contractor Name]</p>
                  </div>
                </div>

                {/* Clauses List */}
                <div style={{ fontSize: '12.5px', color: '#1e293b', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {editedClauses.map((clause, idx) => (
                    <div key={idx} style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                      <p style={{ margin: '0 0 4px', fontWeight: 'bold', color: '#0f172a' }}>{clause.title}</p>
                      <p style={{ margin: 0, color: '#334155', whiteSpace: 'pre-wrap' }}>{clause.body}</p>
                    </div>
                  ))}
                </div>

                {/* Signature Box */}
                <div style={{ marginTop: '36px', paddingTop: '24px', borderTop: '1px dashed #cbd5e1', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px' }}>
                  <div style={{ border: '1px dashed #94a3b8', borderRadius: '6px', padding: '16px', background: '#f1f5f9' }}>
                    <span style={{ fontSize: '10px', textTransform: 'uppercase', color: '#64748b', fontWeight: 'bold', display: 'block' }}>Party A Signature Block</span>
                    <div style={{ height: '36px', margin: '8px 0', borderBottom: '1px solid #94a3b8', display: 'flex', alignItems: 'center', color: '#2563eb', fontSize: '12px', fontStyle: 'italic' }}>
                      🖊️ [ Signature Field Placed ]
                    </div>
                    <span style={{ fontSize: '11px', color: '#475569' }}>Date: __ / __ / 2026</span>
                  </div>

                  <div style={{ border: '1px dashed #94a3b8', borderRadius: '6px', padding: '16px', background: '#f1f5f9' }}>
                    <span style={{ fontSize: '10px', textTransform: 'uppercase', color: '#64748b', fontWeight: 'bold', display: 'block' }}>Party B Signature Block</span>
                    <div style={{ height: '36px', margin: '8px 0', borderBottom: '1px solid #94a3b8', display: 'flex', alignItems: 'center', color: '#2563eb', fontSize: '12px', fontStyle: 'italic' }}>
                      🖊️ [ Signature Field Placed ]
                    </div>
                    <span style={{ fontSize: '11px', color: '#475569' }}>Date: __ / __ / 2026</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div
          style={{
            padding: '16px 24px',
            borderTop: '1px solid var(--hairline)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'rgba(255, 255, 255, 0.02)'
          }}
        >
          <button className="button-outline" onClick={onClose} style={{ height: '38px', fontSize: '13px', padding: '0 20px' }}>
            Cancel
          </button>

          <button
            className="button-primary"
            disabled={isCreating}
            onClick={() => {
              onUseTemplate(editedTitle, template.id, editedClauses);
            }}
            style={{ height: '40px', fontSize: '13px', padding: '0 24px', display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            {isCreating ? 'Generating Agreement...' : 'Generate & Edit in Builder'} <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
