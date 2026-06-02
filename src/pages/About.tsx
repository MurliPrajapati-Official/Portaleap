import { useState } from 'react';
import { Link } from 'react-router-dom';
import { SUPPORT_EMAIL } from '../lib/supabase';
import { Lightbulb, Shield, Zap, ArrowRight, Mail } from 'lucide-react';
import { EmailContactModal } from '../components/EmailContactModal';

export default function About() {
  const [showContactModal, setShowContactModal] = useState(false);
  
  return (
    <section className="page-section active">
      {/* Hero */}
      <div className="hero-stripe" style={{ paddingBottom: '64px' }}>
        <div className="glow-blue"></div>
        <div className="hero-content">
          <span className="badge-pill animate-slide-up" style={{ background: 'rgba(59, 158, 255, 0.1)', color: 'var(--accent-blue)', border: '1px solid rgba(59, 158, 255, 0.2)' }}>
            Our Story
          </span>
          <h1 className="display-xxl animate-slide-up delay-1" style={{ fontSize: 'clamp(32px, 5vw, 56px)' }}>
            Built for agencies,<br />by an agency builder.
          </h1>
          <p className="subtitle animate-slide-up delay-2" style={{ maxWidth: '560px', margin: '0 auto', lineHeight: '1.65' }}>
            OmniFlow was born from a simple frustration — sending contracts and onboarding documents 
            should not take longer than the work itself.
          </p>
        </div>
      </div>

      {/* Founder Section */}
      <div className="section-padding" style={{ paddingTop: 0 }}>
        <div style={{ maxWidth: '800px', margin: '0 auto', position: 'relative', zIndex: 2 }}>
          <div style={{
            background: 'var(--surface-card)',
            border: '1px solid var(--hairline-strong)',
            borderRadius: 'var(--rounded-lg)',
            padding: '48px',
            textAlign: 'center',
            position: 'relative',
            overflow: 'hidden'
          }}>
            {/* Subtle gradient glow behind */}
            <div style={{
              position: 'absolute', top: '-120px', left: '50%', transform: 'translateX(-50%)',
              width: '400px', height: '400px',
              background: 'radial-gradient(circle, rgba(255, 128, 31, 0.08) 0%, transparent 70%)',
              pointerEvents: 'none'
            }} />

            <div style={{ position: 'relative', zIndex: 2 }}>
              {/* Avatar */}
              <div style={{
                width: '96px', height: '96px', borderRadius: '50%',
                background: 'linear-gradient(135deg, var(--accent-orange), var(--accent-blue))',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                margin: '0 auto 24px', fontSize: '36px', fontWeight: 700, color: 'white',
                boxShadow: '0 8px 32px rgba(255, 128, 31, 0.2)'
              }}>
                MP
              </div>

              <h2 className="heading-md" style={{ fontSize: '28px', marginBottom: '4px' }}>
                Murli Prajapati
              </h2>
              <p className="body-sm" style={{ color: 'var(--accent-orange)', fontWeight: 500, marginBottom: '20px' }}>
                Founder & Developer
              </p>
              <p className="body-md mute" style={{ maxWidth: '560px', margin: '0 auto', lineHeight: '1.7' }}>
                I built OmniFlow because I watched agencies lose clients — not because of bad work, 
                but because their onboarding experience was confusing, slow, and unprofessional. Clients 
                were asked to download PDFs, print them, sign with a pen, scan them, and email them back.
              </p>
              <p className="body-md mute" style={{ maxWidth: '560px', margin: '16px auto 0', lineHeight: '1.7' }}>
                That process should take 60 seconds, not 3 days. So I built the tool that makes it happen.
              </p>

              {/* Social links */}
              <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginTop: '28px' }}>
                <button 
                  onClick={() => setShowContactModal(true)}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    width: '40px', height: '40px', borderRadius: '50%',
                    background: 'rgba(255,255,255,0.03)', border: '1px solid var(--hairline-strong)',
                    color: 'var(--mute)', transition: 'all 0.2s ease', cursor: 'pointer'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.color = '#fff';
                    e.currentTarget.style.background = 'rgba(255,255,255,0.06)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.color = 'var(--mute)';
                    e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
                  }}
                >
                  <Mail size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* The Problem → Solution Story */}
      <div className="section-padding" style={{ paddingTop: '32px' }}>
        <div style={{ maxWidth: '800px', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: '48px' }}>
            <span className="badge-pill">The Problem We Solve</span>
            <h2 className="display-xl" style={{ fontSize: 'clamp(28px, 4vw, 48px)', marginBottom: '16px' }}>
              Client onboarding is broken.
            </h2>
            <p className="body-md mute" style={{ maxWidth: '580px', margin: '0 auto', lineHeight: '1.6' }}>
              Agencies spend more time chasing signatures than doing creative work. 
              We fix that with one link, one click, and zero friction.
            </p>
          </div>

          {/* Before → After */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '24px' }}>
            <div className="feature-card" style={{ borderColor: 'rgba(255, 32, 71, 0.2)' }}>
              <p className="caption font-medium" style={{ color: 'var(--accent-red)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '16px' }}>
                ❌ Before OmniFlow
              </p>
              <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {[
                  'Email PDF → Client downloads → Prints → Signs → Scans → Emails back',
                  'Chase clients for days to get signatures',
                  'No tracking — did they even open it?',
                  'Unprofessional experience that loses clients'
                ].map((item, i) => (
                  <li key={i} className="body-sm mute" style={{ display: 'flex', gap: '8px', lineHeight: '1.5' }}>
                    <span style={{ color: 'var(--accent-red)', flexShrink: 0 }}>•</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="feature-card" style={{ borderColor: 'rgba(17, 255, 153, 0.2)' }}>
              <p className="caption font-medium" style={{ color: 'var(--accent-green)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '16px' }}>
                ✓ With OmniFlow
              </p>
              <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {[
                  'Upload PDF → Add fields → Send link → Client signs online',
                  'Documents signed in under 60 seconds',
                  'Real-time tracking: viewed, opened, signed',
                  'Professional white-labeled experience'
                ].map((item, i) => (
                  <li key={i} className="body-sm" style={{ display: 'flex', gap: '8px', lineHeight: '1.5', color: 'var(--body)' }}>
                    <span style={{ color: 'var(--accent-green)', flexShrink: 0 }}>✓</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Company Values */}
      <div className="section-padding">
        <div style={{ textAlign: 'center', marginBottom: '48px' }}>
          <span className="badge-pill" style={{ background: 'rgba(255, 128, 31, 0.1)', color: 'var(--accent-orange)', border: '1px solid rgba(255, 128, 31, 0.2)' }}>
            Our Values
          </span>
          <h2 className="display-xl" style={{ fontSize: 'clamp(28px, 4vw, 48px)' }}>
            What drives us.
          </h2>
        </div>

        <div className="feature-grid" style={{ maxWidth: '900px', margin: '0 auto' }}>
          {[
            {
              icon: <Lightbulb size={24} />,
              title: 'Simplicity First',
              desc: 'Every feature we build must pass one test: does it make things simpler for the user? If not, we don\'t ship it.',
              color: 'var(--accent-orange)'
            },
            {
              icon: <Shield size={24} />,
              title: 'Security by Default',
              desc: 'Documents contain sensitive data. Encryption, access control, and data privacy are non-negotiable foundations — not afterthoughts.',
              color: 'var(--accent-blue)'
            },
            {
              icon: <Zap size={24} />,
              title: 'Speed Matters',
              desc: 'Your clients shouldn\'t wait. We optimize every interaction to be as fast as possible — document signing in under a minute.',
              color: 'var(--accent-green)'
            }
          ].map((value, i) => (
            <div key={i} className="feature-card" style={{ textAlign: 'center' }}>
              <div style={{
                width: '52px', height: '52px', borderRadius: '14px',
                background: `${value.color}10`, border: `1px solid ${value.color}30`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                margin: '0 auto 20px', color: value.color
              }}>
                {value.icon}
              </div>
              <h3 className="heading-sm" style={{ marginBottom: '10px' }}>{value.title}</h3>
              <p className="body-sm mute" style={{ lineHeight: '1.6' }}>{value.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* CTA */}
      <div className="section-padding" style={{ textAlign: 'center', paddingBottom: '96px' }}>
        <div style={{
          background: 'var(--surface-card)',
          border: '1px solid var(--hairline-strong)',
          borderRadius: 'var(--rounded-lg)',
          padding: '48px 32px',
          maxWidth: '640px',
          margin: '0 auto',
          position: 'relative',
          overflow: 'hidden'
        }}>
          <div style={{
            position: 'absolute', top: '-100px', right: '-100px',
            width: '300px', height: '300px',
            background: 'radial-gradient(circle, rgba(59, 158, 255, 0.08) 0%, transparent 70%)',
            pointerEvents: 'none'
          }} />
          <div style={{ position: 'relative', zIndex: 2 }}>
            <h3 className="heading-md" style={{ marginBottom: '12px' }}>Ready to streamline your onboarding?</h3>
            <p className="body-sm mute" style={{ marginBottom: '28px', lineHeight: '1.6' }}>
              Start sending contracts your clients will actually enjoy signing.
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to="/dashboard">
                <button className="button-primary" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  Start Building <ArrowRight size={16} />
                </button>
              </Link>
              <Link to="/#pricing">
                <button className="button-ghost">View Pricing</button>
              </Link>
            </div>
          </div>
        </div>
      </div>
      <EmailContactModal
        isOpen={showContactModal}
        onClose={() => setShowContactModal(false)}
        email={SUPPORT_EMAIL}
        title="Contact Founder"
        description="Want to reach the founder of OmniFlow? Copy their email address or compose a message below."
      />
    </section>
  );
}
