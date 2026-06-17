import { Link } from 'react-router-dom';
import { 
  Upload, MousePointerClick, Send, PenTool, BarChart3,
  ArrowRight, Sparkles, ChevronDown
} from 'lucide-react';

const steps = [
  {
    number: '01',
    title: 'Upload Your PDF',
    desc: 'Drag and drop any PDF contract, agreement, or onboarding form. Supports multi-page documents up to 50MB on paid plans.',
    icon: <Upload size={24} />,
    color: 'var(--accent-blue)',
    detail: 'Portaleap instantly renders every page with crisp quality. Your original formatting, fonts, and layout are preserved exactly as designed.'
  },
  {
    number: '02',
    title: 'Place Signature Fields',
    desc: 'Use the drag-and-drop builder to place signature blocks, date fields, text inputs, and checkboxes exactly where you need them.',
    icon: <MousePointerClick size={24} />,
    color: 'var(--accent-orange)',
    detail: 'Create multi-signer workflows with groups. Assign specific fields to specific signers. Set required vs optional fields for maximum flexibility.'
  },
  {
    number: '03',
    title: 'Send a Secure Link',
    desc: 'Generate a unique, encrypted signing link. Share it via email, WhatsApp, Slack, or any channel — no app download or account creation required.',
    icon: <Send size={24} />,
    color: 'var(--accent-green)',
    detail: 'Each link is tokenized with military-grade encryption. Only the intended recipient can access the document. Links can be revoked at any time from your dashboard.'
  },
  {
    number: '04',
    title: 'Client Signs Instantly',
    desc: 'Your client opens the link, reviews the document, and signs — right from their browser. Draw a signature, type it, or upload an image.',
    icon: <PenTool size={24} />,
    color: 'var(--accent-red)',
    detail: 'The signing experience is optimized for mobile, tablet, and desktop. No registration walls, no confusing UIs — just a clean, branded portal that reflects your agency.'
  },
  {
    number: '05',
    title: 'Track & Manage',
    desc: 'Monitor document status in real-time from your dashboard. View analytics, audit trails, and receive instant notifications when documents are signed.',
    icon: <BarChart3 size={24} />,
    color: 'var(--accent-blue)',
    detail: 'Every action is logged: opens, views, signatures, IP addresses, and timestamps. Export completed documents with full audit certificates.'
  }
];

export default function HowItWorks() {
  return (
    <section className="page-section active">
      {/* Hero */}
      <div className="hero-stripe" style={{ paddingBottom: '48px' }}>
        <div className="glow-orange"></div>
        <div className="hero-content">
          <span className="section-eyebrow orange animate-slide-up">
            <Sparkles size={12} /> 5-Step Process
          </span>
          <h1 className="display-xxl animate-slide-up delay-1" style={{ fontSize: 'clamp(32px, 5vw, 56px)' }}>
            From upload to signed<br />in under 60 seconds.
          </h1>
          <p className="subtitle animate-slide-up delay-2" style={{ maxWidth: '580px', margin: '0 auto', lineHeight: '1.65' }}>
            No complex setup. No onboarding calls. Just upload a PDF, place your fields, and send. Your client signs without ever creating an account.
          </p>
          <div className="animate-slide-up delay-3" style={{ marginTop: '28px', display: 'flex', justifyContent: 'center' }}>
            <ChevronDown size={24} className="mute" style={{ animation: 'float 2s ease-in-out infinite' }} />
          </div>
        </div>
      </div>

      {/* Steps */}
      <div className="section-padding" style={{ paddingTop: '24px' }}>
        <div style={{ maxWidth: '800px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '0' }}>
          {steps.map((step, i) => (
            <div
              key={i}
              style={{
                position: 'relative',
                paddingLeft: '68px',
                paddingBottom: i < steps.length - 1 ? '48px' : '0',
                animation: `fadeInUp 0.5s cubic-bezier(0.22, 1, 0.36, 1) ${i * 0.1}s both`
              }}
            >
              {/* Vertical connector line */}
              {i < steps.length - 1 && (
                <div style={{
                  position: 'absolute',
                  left: '27px',
                  top: '56px',
                  bottom: '0',
                  width: '2px',
                  background: `linear-gradient(180deg, ${step.color}40, var(--hairline))`,
                  borderRadius: '1px'
                }} />
              )}

              {/* Step number circle */}
              <div style={{
                position: 'absolute',
                left: '0',
                top: '0',
                width: '56px',
                height: '56px',
                borderRadius: '16px',
                background: `${step.color}12`,
                border: `1px solid ${step.color}30`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: step.color,
                zIndex: 2
              }}>
                {step.icon}
              </div>

              {/* Content */}
              <div style={{
                background: 'var(--surface-card)',
                border: '1px solid var(--hairline-strong)',
                borderRadius: 'var(--rounded-lg)',
                padding: '28px',
                transition: 'transform 0.25s ease, border-color 0.25s ease'
              }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-2px)';
                  (e.currentTarget as HTMLDivElement).style.borderColor = 'rgba(255, 255, 255, 0.12)';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLDivElement).style.transform = 'translateY(0)';
                  (e.currentTarget as HTMLDivElement).style.borderColor = '';
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
                  <span style={{
                    fontFamily: "'Outfit', var(--font-sans)",
                    fontSize: '12px',
                    fontWeight: 700,
                    color: step.color,
                    letterSpacing: '0.5px',
                    textTransform: 'uppercase'
                  }}>
                    Step {step.number}
                  </span>
                </div>
                <h3 className="heading-md" style={{ fontSize: '20px', marginBottom: '8px' }}>{step.title}</h3>
                <p className="body-sm mute" style={{ lineHeight: '1.65', marginBottom: '14px' }}>{step.desc}</p>
                <div style={{
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid var(--hairline)',
                  borderRadius: 'var(--rounded-md)',
                  padding: '14px 16px',
                }}>
                  <p className="caption" style={{ color: 'var(--charcoal)', lineHeight: '1.6', fontStyle: 'italic' }}>
                    {step.detail}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Stats Bar */}
      <div className="section-padding" style={{ paddingTop: '64px' }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
          gap: '24px',
          maxWidth: '700px',
          margin: '0 auto',
          background: 'var(--surface-card)',
          border: '1px solid var(--hairline-strong)',
          borderRadius: 'var(--rounded-lg)',
          padding: '32px 24px'
        }}>
          <div className="stat-counter">
            <div className="stat-value">60s</div>
            <div className="stat-label">Average Sign Time</div>
          </div>
          <div className="stat-counter">
            <div className="stat-value" style={{ background: 'linear-gradient(135deg, var(--ink), var(--accent-orange))', WebkitBackgroundClip: 'text' }}>0</div>
            <div className="stat-label">Steps for Clients</div>
          </div>
          <div className="stat-counter">
            <div className="stat-value" style={{ background: 'linear-gradient(135deg, var(--ink), var(--accent-green))', WebkitBackgroundClip: 'text' }}>100%</div>
            <div className="stat-label">Legal Compliance</div>
          </div>
        </div>
      </div>

      {/* CTA */}
      <div className="section-padding" style={{ textAlign: 'center', paddingBottom: '96px', paddingTop: '64px' }}>
        <h3 className="heading-md" style={{ marginBottom: '12px' }}>Ready to try it yourself?</h3>
        <p className="body-sm mute" style={{ marginBottom: '28px', maxWidth: '420px', margin: '0 auto 28px' }}>
          Upload your first document for free. No credit card required.
        </p>
        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to="/dashboard">
            <button className="button-primary" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              Start Free Now <ArrowRight size={16} />
            </button>
          </Link>
          <Link to="/features">
            <button className="button-ghost">Explore All Features</button>
          </Link>
        </div>
      </div>
    </section>
  );
}
