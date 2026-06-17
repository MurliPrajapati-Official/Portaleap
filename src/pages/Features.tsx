import { Link } from 'react-router-dom';
import { 
  FileText, PenTool, Eye, BarChart3, Shield, Zap, 
  Upload, Layers, Users, Lock, Globe, Palette,
  ArrowRight, CheckCircle2, Sparkles
} from 'lucide-react';

const features = [
  {
    title: 'Document Builder',
    desc: 'Upload any PDF and transform it into a smart, signable contract in seconds. Drag and drop signature blocks, date fields, text inputs, checkboxes, and custom fields exactly where you need them.',
    icon: <PenTool size={24} />,
    color: 'var(--accent-orange)',
    capabilities: [
      'Drag-and-drop field placement',
      'Multi-page PDF support',
      'Custom tag types (signature, date, text, checkbox)',
      'White-out & text overlay tools',
      'Multi-signer group assignment',
      'Real-time preview'
    ]
  },
  {
    title: 'Client Portal',
    desc: 'Give your clients a clean, professional portal experience. No registration, no app downloads, no confusion — just a secure link that works instantly on any device.',
    icon: <Globe size={24} />,
    color: 'var(--accent-blue)',
    capabilities: [
      'Zero-registration client access',
      'Works on any device & browser',
      'Custom white-label branding',
      'Secure token-based authentication',
      'Professional branded header',
      'Instant loading, no setup required'
    ]
  },
  {
    title: 'eSignature Engine',
    desc: 'Legally binding electronic signatures compliant with ESIGN Act and eIDAS. Clients can draw, type, or upload their signature — with a complete audit trail for every document.',
    icon: <FileText size={24} />,
    color: 'var(--accent-green)',
    capabilities: [
      'Draw or upload signature options',
      'ESIGN Act & eIDAS compliant',
      'Comprehensive audit trails',
      'IP address & timestamp logging',
      'Automatic status updates',
      'Email notifications on completion'
    ]
  },
  {
    title: 'Project Tracker',
    desc: 'Monitor every document from draft to signed. See real-time analytics, activity timelines, and team performance metrics — all from one dashboard.',
    icon: <BarChart3 size={24} />,
    color: 'var(--accent-red)',
    capabilities: [
      'Real-time document status tracking',
      'Google Analytics-style metrics',
      'Activity audit log with filters',
      'Time-range analytics (1w, 1m, 3m)',
      'Team member performance views',
      'Document lifecycle visualization'
    ]
  }
];

const additionalFeatures = [
  { icon: <Upload size={20} />, title: 'PDF Upload', desc: 'Upload contracts up to 50MB with 20-page support on paid plans.' },
  { icon: <Layers size={20} />, title: 'Template Library', desc: 'Pre-built contract templates. Clone and customize in seconds.' },
  { icon: <Users size={20} />, title: 'Team Collaboration', desc: 'Invite team members with role-based access — Admin, Member, or Viewer.' },
  { icon: <Lock size={20} />, title: 'Document Security', desc: 'Private bucket storage, signed URLs, and encrypted audit trails.' },
  { icon: <Palette size={20} />, title: 'White Labeling', desc: 'Custom logo, brand colors, and sender email on Agency plans.' },
  { icon: <Zap size={20} />, title: 'Instant Delivery', desc: 'Generate secure signing links instantly. Clients sign in under 60 seconds.' }
];

export default function Features() {
  return (
    <section className="page-section active">
      {/* Hero */}
      <div className="hero-stripe" style={{ paddingBottom: '48px' }}>
        <div className="glow-blue"></div>
        <div className="hero-content">
          <span className="section-eyebrow blue animate-slide-up">
            <Sparkles size={12} /> Platform Features
          </span>
          <h1 className="display-xxl animate-slide-up delay-1" style={{ fontSize: 'clamp(32px, 5vw, 56px)' }}>
            Everything you need to<br />manage client work.
          </h1>
          <p className="subtitle animate-slide-up delay-2" style={{ maxWidth: '580px', margin: '0 auto', lineHeight: '1.65' }}>
            From document creation to legally binding signatures — Portaleap replaces your entire stack of scattered tools with one unified platform.
          </p>
          <div className="hero-actions animate-slide-up delay-3">
            <Link to="/dashboard">
              <button className="button-primary" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                Start Building Free <ArrowRight size={16} />
              </button>
            </Link>
            <Link to="/how-it-works">
              <button className="button-ghost">See How It Works</button>
            </Link>
          </div>
        </div>
      </div>

      {/* Core Features Grid */}
      <div className="section-padding" style={{ paddingTop: '32px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '48px', maxWidth: '1100px', margin: '0 auto' }}>
          {features.map((feature, i) => (
            <div 
              key={i}
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
                gap: '40px',
                alignItems: 'start',
                background: 'var(--surface-card)',
                border: '1px solid var(--hairline-strong)',
                borderRadius: 'var(--rounded-lg)',
                padding: 'clamp(24px, 4vw, 48px)',
                position: 'relative',
                overflow: 'hidden',
                animation: `fadeInUp 0.5s cubic-bezier(0.22, 1, 0.36, 1) ${i * 0.1}s both`
              }}
            >
              {/* Subtle glow */}
              <div style={{
                position: 'absolute', top: '-80px', right: '-80px',
                width: '200px', height: '200px',
                background: `radial-gradient(circle, ${feature.color}15 0%, transparent 70%)`,
                pointerEvents: 'none'
              }} />

              <div style={{ position: 'relative', zIndex: 2 }}>
                <div className="feature-icon" style={{ background: `${feature.color}15`, border: `1px solid ${feature.color}30`, color: feature.color }}>
                  {feature.icon}
                </div>
                <h3 className="heading-md" style={{ marginBottom: '12px', fontSize: '22px' }}>{feature.title}</h3>
                <p className="body-sm mute" style={{ lineHeight: '1.7' }}>{feature.desc}</p>
              </div>

              <div style={{ position: 'relative', zIndex: 2 }}>
                <p className="caption font-semibold" style={{ color: feature.color, marginBottom: '14px', textTransform: 'uppercase', letterSpacing: '0.5px', fontSize: '10px' }}>
                  Key Capabilities
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {feature.capabilities.map((cap, j) => (
                    <div key={j} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <CheckCircle2 size={14} style={{ color: feature.color, flexShrink: 0 }} />
                      <span className="body-sm" style={{ color: 'var(--body)' }}>{cap}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Additional Features Grid */}
      <div className="section-padding">
        <div style={{ textAlign: 'center', marginBottom: '48px' }}>
          <span className="section-eyebrow orange">And so much more</span>
          <h2 className="display-xl" style={{ fontSize: 'clamp(28px, 4vw, 42px)' }}>
            Built for real agency workflows.
          </h2>
        </div>

        <div className="feature-grid" style={{ maxWidth: '1100px', margin: '0 auto' }}>
          {additionalFeatures.map((f, i) => (
            <div key={i} className="feature-card" style={{ textAlign: 'center' }}>
              <div style={{
                width: '44px', height: '44px', borderRadius: '12px',
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid var(--hairline)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                margin: '0 auto 16px', color: 'var(--ink)'
              }}>
                {f.icon}
              </div>
              <h3 className="heading-sm" style={{ marginBottom: '8px', fontSize: '16px' }}>{f.title}</h3>
              <p className="caption mute" style={{ lineHeight: '1.6' }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Security Section */}
      <div className="section-padding" style={{ paddingTop: '32px' }}>
        <div style={{
          maxWidth: '800px', margin: '0 auto', textAlign: 'center',
          background: 'var(--surface-card)', border: '1px solid var(--hairline-strong)',
          borderRadius: 'var(--rounded-lg)', padding: '48px 32px',
          position: 'relative', overflow: 'hidden'
        }}>
          <div style={{
            position: 'absolute', top: '-100px', left: '50%', transform: 'translateX(-50%)',
            width: '300px', height: '300px',
            background: 'radial-gradient(circle, rgba(17, 255, 153, 0.08) 0%, transparent 70%)',
            pointerEvents: 'none'
          }} />
          <div style={{ position: 'relative', zIndex: 2 }}>
            <div style={{
              width: '56px', height: '56px', borderRadius: '14px',
              background: 'rgba(17, 255, 153, 0.08)', border: '1px solid rgba(17, 255, 153, 0.2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 20px', color: 'var(--accent-green)'
            }}>
              <Shield size={24} />
            </div>
            <h3 className="heading-md" style={{ marginBottom: '12px' }}>Enterprise-Grade Security</h3>
            <p className="body-sm mute" style={{ maxWidth: '500px', margin: '0 auto 24px', lineHeight: '1.65' }}>
              Every document is stored in private encrypted buckets with signed URLs. We log IP addresses, timestamps, and cryptographic hashes for complete non-repudiation evidence.
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <span className="trust-badge"><Lock size={14} /> SSL Encrypted</span>
              <span className="trust-badge"><Shield size={14} /> ESIGN Compliant</span>
              <span className="trust-badge"><Eye size={14} /> Full Audit Trail</span>
            </div>
          </div>
        </div>
      </div>

      {/* CTA */}
      <div className="section-padding" style={{ textAlign: 'center', paddingBottom: '96px' }}>
        <h3 className="heading-md" style={{ marginBottom: '12px' }}>Ready to consolidate your client workflow?</h3>
        <p className="body-sm mute" style={{ marginBottom: '28px', maxWidth: '480px', margin: '0 auto 28px' }}>
          Start free. No credit card required. Upgrade when you're ready.
        </p>
        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to="/dashboard">
            <button className="button-primary" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              Get Started Free <ArrowRight size={16} />
            </button>
          </Link>
          <Link to="/#pricing">
            <button className="button-ghost">View Pricing</button>
          </Link>
        </div>
      </div>
    </section>
  );
}
