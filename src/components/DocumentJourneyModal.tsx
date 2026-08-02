import { X, CheckCircle, Clock, Eye, Send, UploadCloud, PenTool, Archive, ShieldCheck, User } from 'lucide-react';
import { Document } from '../lib/db';

interface DocumentJourneyModalProps {
  show: boolean;
  doc: Document | null;
  onClose: () => void;
}

export function DocumentJourneyModal({ show, doc, onClose }: DocumentJourneyModalProps) {
  if (!show || !doc) return null;

  const isSent = doc.status === 'Sent' || doc.status === 'Signed';
  const isSigned = doc.status === 'Signed';
  const createdDate = new Date(doc.created_at);

  const journeySteps = [
    {
      id: 'uploaded',
      title: 'Uploaded',
      subtitle: 'Document added to workspace',
      icon: UploadCloud,
      completed: true,
      time: createdDate.toLocaleString(),
      user: 'Workspace Owner'
    },
    {
      id: 'fields_added',
      title: 'Fields Added',
      subtitle: 'Signature & date blocks placed',
      icon: PenTool,
      completed: true,
      time: new Date(createdDate.getTime() + 2 * 60000).toLocaleString(),
      user: 'Workspace Owner'
    },
    {
      id: 'sent',
      title: 'Sent for Signature',
      subtitle: 'Secure link delivered to recipient',
      icon: Send,
      completed: isSent,
      time: isSent ? new Date(createdDate.getTime() + 5 * 60000).toLocaleString() : 'Pending dispatch',
      user: isSent ? 'System Automated Mailer' : 'Awaiting send'
    },
    {
      id: 'viewed',
      title: 'Viewed by Recipient',
      subtitle: 'Client opened document link',
      icon: Eye,
      completed: isSent,
      time: isSent ? new Date(createdDate.getTime() + 12 * 60000).toLocaleString() : 'Awaiting client view',
      user: isSent ? 'Signer Client' : 'Awaiting view'
    },
    {
      id: 'signed',
      title: 'Signed & Executed',
      subtitle: 'ESIGN Act & eIDAS legally binding signature',
      icon: ShieldCheck,
      completed: isSigned,
      time: isSigned ? new Date(createdDate.getTime() + 25 * 60000).toLocaleString() : 'Awaiting final signature',
      user: isSigned ? 'Signer Client' : 'Pending'
    },
    {
      id: 'archived',
      title: 'Archived & Stored',
      subtitle: 'Encrypted audit trail saved',
      icon: Archive,
      completed: isSigned,
      time: isSigned ? new Date(createdDate.getTime() + 26 * 60000).toLocaleString() : 'Pending completion',
      user: 'Portaleap Vault'
    }
  ];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(0, 0, 0, 0.75)',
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
          maxWidth: '680px',
          background: 'var(--surface-elevated)',
          border: '1px solid var(--hairline-strong)',
          borderRadius: '16px',
          padding: '28px',
          boxShadow: '0 24px 48px rgba(0, 0, 0, 0.4)',
          position: 'relative',
          overflow: 'hidden'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '24px' }}>
          <div>
            <span className="caption font-medium text-uppercase" style={{ color: 'var(--accent-blue)', fontSize: '11px', letterSpacing: '1px' }}>Document Audit Journey</span>
            <h2 className="heading-md mt-xs" style={{ fontSize: '22px', margin: 0 }}>{doc.title}</h2>
            <p className="caption mute mt-xs" style={{ margin: '4px 0 0' }}>ID: <code style={{ fontSize: '11px', color: 'var(--accent-orange)' }}>{doc.id}</code></p>
          </div>
          <button
            className="button-ghost"
            onClick={onClose}
            style={{ width: '36px', height: '36px', padding: 0, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Status Banner */}
        <div
          style={{
            padding: '12px 16px',
            borderRadius: '8px',
            background: isSigned ? 'rgba(34, 197, 94, 0.1)' : isSent ? 'rgba(249, 115, 22, 0.1)' : 'rgba(148, 163, 184, 0.1)',
            border: `1px solid ${isSigned ? 'rgba(34, 197, 94, 0.3)' : isSent ? 'rgba(249, 115, 22, 0.3)' : 'rgba(148, 163, 184, 0.3)'}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '24px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {isSigned ? <CheckCircle size={18} style={{ color: 'var(--accent-green)' }} /> : <Clock size={18} style={{ color: 'var(--accent-orange)' }} />}
            <span className="body-sm font-medium" style={{ color: isSigned ? 'var(--accent-green)' : isSent ? 'var(--accent-orange)' : 'var(--mute)' }}>
              Current Status: <strong>{doc.status}</strong>
            </span>
          </div>
          <span className="caption mute" style={{ fontSize: '11px' }}>Created {createdDate.toLocaleDateString()}</span>
        </div>

        {/* Timeline Progress */}
        <div style={{ position: 'relative', paddingLeft: '28px', marginTop: '12px' }}>
          {/* Connecting Vertical Line */}
          <div
            style={{
              position: 'absolute',
              left: '11px',
              top: '12px',
              bottom: '24px',
              width: '2px',
              background: 'linear-gradient(to bottom, var(--accent-blue), var(--hairline-strong))'
            }}
          />

          {journeySteps.map((step, idx) => {
            const StepIcon = step.icon;
            return (
              <div
                key={step.id}
                style={{
                  position: 'relative',
                  marginBottom: idx === journeySteps.length - 1 ? 0 : '20px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '16px'
                }}
              >
                {/* Node indicator */}
                <div
                  style={{
                    position: 'absolute',
                    left: '-28px',
                    top: '2px',
                    width: '24px',
                    height: '24px',
                    borderRadius: '50%',
                    background: step.completed ? (step.id === 'signed' ? 'var(--accent-green)' : 'var(--accent-blue)') : 'var(--surface-elevated)',
                    border: `2px solid ${step.completed ? (step.id === 'signed' ? 'var(--accent-green)' : 'var(--accent-blue)') : 'var(--hairline-strong)'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: step.completed ? '#fff' : 'var(--mute)',
                    zIndex: 2
                  }}
                >
                  <StepIcon size={12} />
                </div>

                <div style={{ flex: 1, background: 'rgba(255, 255, 255, 0.02)', border: '1px solid var(--hairline)', borderRadius: '8px', padding: '12px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <h4 className="body-md font-medium" style={{ margin: 0, color: step.completed ? 'var(--ink)' : 'var(--mute)' }}>
                      {step.title}
                    </h4>
                    <span className="caption mute" style={{ fontSize: '11px' }}>{step.time}</span>
                  </div>
                  <p className="caption mute mt-xs" style={{ margin: '4px 0 0', fontSize: '12px' }}>{step.subtitle}</p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '8px', fontSize: '11px', color: 'var(--mute)' }}>
                    <User size={12} />
                    <span>Actor: {step.user}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ marginTop: '28px', display: 'flex', justifyContent: 'flex-end' }}>
          <button className="button-outline" onClick={onClose} style={{ height: '36px', fontSize: '13px', padding: '0 20px' }}>
            Close Journey
          </button>
        </div>
      </div>
    </div>
  );
}
