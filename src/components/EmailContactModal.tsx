import { useState, useEffect } from 'react';
import { Mail, Copy, Check, ExternalLink, X } from 'lucide-react';

interface EmailContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  email: string;
  subject?: string;
  body?: string;
  title?: string;
  description?: string;
}

export function EmailContactModal({
  isOpen,
  onClose,
  email,
  subject = '',
  body = '',
  title = 'Contact Support',
  description
}: EmailContactModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setCopied(false);
    } else {
      window.document.body.style.overflow = 'hidden';
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        window.document.body.style.overflow = '';
      };
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const outlookUrl = `https://outlook.live.com/mail/0/deeplink/compose?to=${encodeURIComponent(email)}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return (
    <div 
      className="email-contact-modal-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        animation: 'fadeIn 0.2s ease-out'
      }}
    >
      {/* Backdrop */}
      <div 
        onClick={onClose}
        style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.8)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)'
        }}
      />
      
      {/* Modal Content */}
      <div 
        className="email-contact-modal-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-modal-title"
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: '420px',
          background: 'var(--surface-card, #0a0a0c)',
          border: '1px solid var(--hairline-strong, rgba(255, 255, 255, 0.12))',
          borderRadius: '16px',
          padding: '24px',
          boxShadow: '0 24px 48px rgba(0,0,0,0.8)',
          color: 'var(--ink, #fff)',
          fontFamily: 'var(--font-sans, Inter, sans-serif)'
        }}
      >
        {/* Close Button */}
        <button 
          onClick={onClose}
          aria-label="Close contact support modal"
          style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            color: 'var(--mute, #a1a4a5)',
            transition: 'color 0.2s',
            cursor: 'pointer',
            background: 'transparent',
            border: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '4px',
            borderRadius: '50%'
          }}
          onMouseEnter={(e) => e.currentTarget.style.color = '#fff'}
          onMouseLeave={(e) => e.currentTarget.style.color = 'var(--mute, #a1a4a5)'}
        >
          <X size={18} />
        </button>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
          <div style={{
            width: '36px',
            height: '36px',
            borderRadius: '10px',
            background: 'rgba(59, 158, 255, 0.1)',
            border: '1px solid rgba(59, 158, 255, 0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--accent-blue, #3b9eff)'
          }}>
            <Mail size={18} />
          </div>
          <h3 id="contact-modal-title" style={{ fontSize: '18px', fontWeight: 600, margin: 0, letterSpacing: '-0.3px', color: 'var(--ink, #fff)' }}>
            {title}
          </h3>
        </div>

        {description && (
          <p style={{ fontSize: '13px', color: 'var(--charcoal, rgba(255, 255, 255, 0.7))', margin: '0 0 18px 0', lineHeight: 1.5 }}>
            {description}
          </p>
        )}

        {/* Email Copy Card */}
        <div style={{
          background: 'rgba(255, 255, 255, 0.02)',
          border: '1px solid var(--hairline, rgba(255, 255, 255, 0.06))',
          borderRadius: '10px',
          padding: '12px 14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          marginBottom: '20px'
        }}>
          <span style={{ fontSize: '14px', fontWeight: 500, color: 'var(--ink, #fff)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {email}
          </span>
          <button
            onClick={handleCopy}
            style={{
              padding: '6px 12px',
              borderRadius: '6px',
              background: copied ? 'rgba(17, 255, 153, 0.1)' : 'rgba(255,255,255,0.05)',
              border: `1px solid ${copied ? 'rgba(17, 255, 153, 0.2)' : 'var(--hairline-strong, rgba(255,255,255,0.1))'}`,
              color: copied ? '#11ff99' : 'var(--ink, #fff)',
              fontSize: '12px',
              fontWeight: 500,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              flexShrink: 0
            }}
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>

        {/* Webmail Options */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--mute, #a1a4a5)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Compose message in browser
          </span>
          
          <a
            href={gmailUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 16px',
              borderRadius: '10px',
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid var(--hairline, rgba(255, 255, 255, 0.06))',
              color: 'var(--ink, #fff)',
              textDecoration: 'none',
              fontSize: '14px',
              fontWeight: 500,
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
              e.currentTarget.style.borderColor = 'var(--hairline-strong, rgba(255, 255, 255, 0.12))';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)';
              e.currentTarget.style.borderColor = 'var(--hairline, rgba(255, 255, 255, 0.06))';
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent-red, #ff2047)' }} />
              <span>Open in Gmail</span>
            </div>
            <ExternalLink size={14} style={{ opacity: 0.5 }} />
          </a>

          <a
            href={outlookUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 16px',
              borderRadius: '10px',
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid var(--hairline, rgba(255, 255, 255, 0.06))',
              color: 'var(--ink, #fff)',
              textDecoration: 'none',
              fontSize: '14px',
              fontWeight: 500,
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
              e.currentTarget.style.borderColor = 'var(--hairline-strong, rgba(255, 255, 255, 0.12))';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)';
              e.currentTarget.style.borderColor = 'var(--hairline, rgba(255, 255, 255, 0.06))';
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent-blue, #3b9eff)' }} />
              <span>Open in Outlook Web</span>
            </div>
            <ExternalLink size={14} style={{ opacity: 0.5 }} />
          </a>
        </div>
      </div>
    </div>
  );
}
