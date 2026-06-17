import { Link } from 'react-router-dom';
import { SUPPORT_EMAIL } from '../lib/supabase';
import { Shield, Lock, Eye, Database, Trash2, Cookie, Mail, ArrowRight } from 'lucide-react';

export default function Privacy() {
  const lastUpdated = 'May 27, 2026';

  return (
    <section className="page-section active">
      {/* Header */}
      <div className="hero-stripe" style={{ paddingBottom: '48px' }}>
        <div className="glow-blue" style={{ opacity: 0.5 }}></div>
        <div className="hero-content">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', marginBottom: '24px' }}>
            <div style={{
              width: '48px', height: '48px', borderRadius: '14px',
              background: 'rgba(59, 158, 255, 0.1)', border: '1px solid rgba(59, 158, 255, 0.2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-blue)'
            }}>
              <Shield size={24} />
            </div>
          </div>
          <h1 className="display-xl" style={{ fontSize: 'clamp(32px, 5vw, 56px)', marginBottom: '16px' }}>
            Privacy Policy
          </h1>
          <p className="body-md mute">Last updated: {lastUpdated}</p>
        </div>
      </div>

      {/* Content */}
      <div className="section-padding" style={{ paddingTop: 0 }}>
        <div style={{ maxWidth: '760px', margin: '0 auto' }}>
          {/* Trust Banner */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: '12px',
            background: 'rgba(17, 255, 153, 0.04)', border: '1px solid rgba(17, 255, 153, 0.15)',
            borderRadius: 'var(--rounded-lg)', padding: '16px 20px', marginBottom: '48px'
          }}>
            <Lock size={18} style={{ color: 'var(--accent-green)', flexShrink: 0 }} />
            <p className="body-sm" style={{ color: 'var(--accent-green)', lineHeight: '1.5' }}>
              <strong>Your data is safe with us.</strong> We believe transparency builds trust. This policy 
              explains exactly what we collect, why, and what we never touch.
            </p>
          </div>

          {/* Sections */}
          {[
            {
              icon: <Database size={20} />,
              title: '1. Data We Collect',
              color: 'var(--accent-blue)',
              content: (
                <>
                  <p className="body-sm mute" style={{ lineHeight: '1.7', marginBottom: '16px' }}>
                    We collect only the minimum data necessary to provide our service:
                  </p>
                  <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {[
                      { label: 'Account information', detail: 'Email address and display name when you register.' },
                      { label: 'Uploaded documents', detail: 'PDF files you upload for client signing workflows.' },
                      { label: 'Signature data', detail: 'Digital signatures your clients provide when completing documents.' },
                      { label: 'Usage analytics', detail: 'Anonymous page views and feature usage to improve our product.' },
                      { label: 'Team data', detail: 'Names and emails of team members you invite to your workspace.' }
                    ].map((item, i) => (
                      <li key={i} className="body-sm" style={{ display: 'flex', gap: '8px', lineHeight: '1.6' }}>
                        <span style={{ color: 'var(--accent-blue)', flexShrink: 0 }}>•</span>
                        <span><strong style={{ color: 'var(--ink)' }}>{item.label}:</strong> <span className="mute">{item.detail}</span></span>
                      </li>
                    ))}
                  </ul>
                </>
              )
            },
            {
              icon: <Eye size={20} />,
              title: '2. Data We Do NOT Access',
              color: 'var(--accent-green)',
              content: (
                <>
                  <p className="body-sm mute" style={{ lineHeight: '1.7', marginBottom: '16px' }}>
                    This is equally important. We want you to know what we <strong style={{ color: 'var(--ink)' }}>never</strong> do:
                  </p>
                  <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {[
                      'We do NOT read, scan, or analyze the content of your uploaded documents for advertising or any commercial purpose.',
                      'We do NOT store credit card numbers. All payment processing is handled securely by our payment processor (Razorpay/Stripe).',
                      'We do NOT sell, rent, or share your personal data with third parties for marketing.',
                      'We do NOT track your clients outside of the document signing workflow.',
                      'We do NOT use your data to train AI models or any machine learning systems.'
                    ].map((item, i) => (
                      <li key={i} className="body-sm" style={{ display: 'flex', gap: '8px', lineHeight: '1.6' }}>
                        <span style={{ color: 'var(--accent-green)', flexShrink: 0 }}>✓</span>
                        <span className="mute">{item}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )
            },
            {
              icon: <Lock size={20} />,
              title: '3. Data Storage & Encryption',
              color: 'var(--accent-orange)',
              content: (
                <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {[
                    'All data is encrypted in transit using TLS 1.3 (HTTPS) encryption.',
                    'Uploaded documents are stored in encrypted cloud storage with access controls.',
                    'Authentication uses industry-standard protocols (Supabase Auth with bcrypt password hashing).',
                    'Session tokens are securely managed and automatically expire after periods of inactivity.'
                  ].map((item, i) => (
                    <li key={i} className="body-sm mute" style={{ display: 'flex', gap: '8px', lineHeight: '1.6' }}>
                      <span style={{ color: 'var(--accent-orange)', flexShrink: 0 }}>🔐</span>
                      {item}
                    </li>
                  ))}
                </ul>
              )
            },
            {
              icon: <Shield size={20} />,
              title: '4. Third-Party Services',
              color: 'var(--accent-blue)',
              content: (
                <>
                  <p className="body-sm mute" style={{ lineHeight: '1.7', marginBottom: '16px' }}>
                    We use the following trusted third-party services to operate Portaleap:
                  </p>
                  <div style={{ display: 'grid', gap: '12px' }}>
                    {[
                      { name: 'Supabase', purpose: 'Authentication and database hosting', url: 'https://supabase.com/privacy' },
                      { name: 'Razorpay / Stripe', purpose: 'Payment processing (we never see your card details)', url: '#' },
                      { name: 'Resend / SMTP', purpose: 'Transactional email delivery', url: '#' },
                    ].map((service, i) => (
                      <div key={i} style={{
                        background: 'rgba(255,255,255,0.02)', border: '1px solid var(--hairline)',
                        borderRadius: 'var(--rounded-md)', padding: '12px 16px'
                      }}>
                        <p className="body-sm font-medium" style={{ color: 'var(--ink)', marginBottom: '2px' }}>{service.name}</p>
                        <p className="caption mute">{service.purpose}</p>
                      </div>
                    ))}
                  </div>
                </>
              )
            },
            {
              icon: <Trash2 size={20} />,
              title: '5. Your Rights & Data Deletion',
              color: 'var(--accent-red)',
              content: (
                <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {[
                    'You can export all your data at any time from your dashboard.',
                    'You can request complete deletion of your account and all associated data by emailing us.',
                    'Upon account deletion, all uploaded documents, signatures, and personal data are permanently removed within 30 days.',
                    'You can update your profile information at any time from your account settings.'
                  ].map((item, i) => (
                    <li key={i} className="body-sm mute" style={{ display: 'flex', gap: '8px', lineHeight: '1.6' }}>
                      <span style={{ color: 'var(--accent-red)', flexShrink: 0 }}>→</span>
                      {item}
                    </li>
                  ))}
                </ul>
              )
            },
            {
              icon: <Cookie size={20} />,
              title: '6. Cookies',
              color: 'var(--mute)',
              content: (
                <p className="body-sm mute" style={{ lineHeight: '1.7' }}>
                  Portaleap uses <strong style={{ color: 'var(--ink)' }}>essential cookies only</strong> — 
                  specifically for maintaining your login session and remembering your preferences. We do not use 
                  advertising cookies, tracking pixels, or any third-party analytics cookies that follow you 
                  across the web. Your browsing stays private.
                </p>
              )
            }
          ].map((section, i) => (
            <div key={i} style={{ marginBottom: '40px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                <div style={{
                  width: '36px', height: '36px', borderRadius: '10px',
                  background: `${section.color}10`, border: `1px solid ${section.color}25`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: section.color, flexShrink: 0
                }}>
                  {section.icon}
                </div>
                <h2 className="heading-sm">{section.title}</h2>
              </div>
              {section.content}
            </div>
          ))}

          {/* Contact */}
          <div style={{
            background: 'var(--surface-card)', border: '1px solid var(--hairline-strong)',
            borderRadius: 'var(--rounded-lg)', padding: '32px', textAlign: 'center', marginTop: '48px'
          }}>
            <Mail size={24} style={{ color: 'var(--accent-blue)', marginBottom: '16px' }} />
            <h3 className="heading-sm" style={{ marginBottom: '8px' }}>Questions about your data?</h3>
            <p className="body-sm mute" style={{ marginBottom: '20px', lineHeight: '1.6' }}>
              Reach out at <strong style={{ color: 'var(--ink)' }}>{SUPPORT_EMAIL}</strong> and we'll respond within 48 hours.
            </p>
            <Link to="/about">
              <button className="button-ghost" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                Learn more about us <ArrowRight size={14} />
              </button>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
