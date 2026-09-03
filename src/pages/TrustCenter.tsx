import { Link } from 'react-router-dom';
import { SUPPORT_EMAIL } from '../lib/constants';
import { ShieldCheck, Lock, Eye, Scale, Server, ArrowRight } from 'lucide-react';

export default function TrustCenter() {
  const lastUpdated = 'June 17, 2026';

  return (
    <section className="page-section active">
      {/* Header */}
      <div className="hero-stripe" style={{ paddingBottom: '48px' }}>
        <div className="glow-blue" style={{ opacity: 0.4 }}></div>
        <div className="hero-content">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', marginBottom: '24px' }}>
            <div style={{
              width: '48px', height: '48px', borderRadius: '14px',
              background: 'rgba(17, 255, 153, 0.1)', border: '1px solid rgba(17, 255, 153, 0.2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-green)'
            }}>
              <ShieldCheck size={24} />
            </div>
          </div>
          <h1 className="display-xl" style={{ fontSize: 'clamp(32px, 5vw, 56px)', marginBottom: '16px' }}>
            Trust Center
          </h1>
          <p className="body-md mute" style={{ marginBottom: '8px' }}>Security, Compliance, and Platform Disclaimers</p>
          <p className="body-sm mute" style={{ fontSize: '12px' }}>Last updated: {lastUpdated}</p>
        </div>
      </div>

      {/* Content */}
      <div className="section-padding" style={{ paddingTop: 0 }}>
        <div style={{ maxWidth: '760px', margin: '0 auto' }}>
          <p className="body-md mute" style={{ lineHeight: '1.7', marginBottom: '32px' }}>
            At Portaleap, security and user responsibility are at the core of our operations. We maintain administrative, technical, and organizational safeguards to ensure document confidentiality. This Trust Center provides transparency on our operational compliance, security controls, and liability disclaimers.
          </p>

          {/* Core Safeguards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px', marginBottom: '48px' }}>
            <div style={{
              background: 'var(--surface-card)', border: '1px solid var(--hairline-strong)',
              borderRadius: 'var(--rounded-lg)', padding: '24px'
            }}>
              <h3 className="body-md font-medium" style={{ color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <Lock size={18} style={{ color: 'var(--accent-blue)' }} /> Document Encryption
              </h3>
              <p className="body-sm mute" style={{ lineHeight: '1.6' }}>
                All document uploads are encrypted in transit using SSL/TLS protocols and stored securely at rest. Database connections are handled using high-entropy keys with strict access control lists.
              </p>
            </div>
            <div style={{
              background: 'var(--surface-card)', border: '1px solid var(--hairline-strong)',
              borderRadius: 'var(--rounded-lg)', padding: '24px'
            }}>
              <h3 className="body-md font-medium" style={{ color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <Server size={18} style={{ color: 'var(--accent-green)' }} /> Infrastructure Security
              </h3>
              <p className="body-sm mute" style={{ lineHeight: '1.6' }}>
                We rely on leading enterprise cloud infrastructure providers (Google Cloud, Firebase, Cloudflare). These facilities deploy automated security patching, physical access controls, and DDoS mitigation.
              </p>
            </div>
          </div>

          {/* Security and Compliance Disclaimers */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '40px' }}>
            {[
              {
                icon: <Scale size={20} />,
                title: 'No Legal Advice Disclaimer',
                color: 'var(--accent-orange)',
                content: (
                  <p className="body-sm mute" style={{ lineHeight: '1.7' }}>
                    Portaleap is a client operations and document workflow platform. We are not a law firm, notary service, legal advisor, or government authority. Nothing provided by Portaleap constitutes legal counsel. Users are solely responsible for obtaining independent legal counsel regarding the validity, compliance, and enforceability of their contracts and agreements.
                  </p>
                )
              },
              {
                icon: <ShieldCheck size={20} />,
                title: 'Electronic Signatures Disclaimer',
                color: 'var(--accent-blue)',
                content: (
                  <>
                    <p className="body-sm mute" style={{ lineHeight: '1.7', marginBottom: '8px' }}>
                      Portaleap facilitates digital approvals and electronic signing workflows. We do not independently verify:
                    </p>
                    <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {[
                        'The identity of signers',
                        'The authority of signers',
                        'The legality of agreements',
                        'The enforceability of contracts',
                        'Regulatory compliance requirements'
                      ].map((item, idx) => (
                        <li key={idx} className="body-sm mute" style={{ display: 'flex', gap: '8px', lineHeight: '1.5' }}>
                          <span style={{ color: 'var(--accent-blue)', flexShrink: 0 }}>•</span>
                          {item}
                        </li>
                      ))}
                    </ul>
                    <p className="body-sm mute" style={{ lineHeight: '1.7', marginTop: '8px' }}>
                      Users are responsible for determining whether documents created, signed, or distributed through Portaleap satisfy legal requirements and regulatory obligations in their jurisdiction.
                    </p>
                  </>
                )
              },
              {
                icon: <Eye size={20} />,
                title: 'Audit Trail and Non-Repudiation',
                color: 'var(--accent-green)',
                content: (
                  <p className="body-sm mute" style={{ lineHeight: '1.7' }}>
                    Every signing session logs structural metadata, including signer IP addresses, email verification tokens, and timestamps. This secure audit trail is compiled and appended to the final PDF file to provide robust non-repudiation proof in accordance with standard business procedures.
                  </p>
                )
              }
            ].map((section, idx) => (
              <div key={idx}>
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
          </div>

          <div style={{
            display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px',
            marginTop: '48px'
          }}>
            <div style={{
              background: 'var(--surface-card)', border: '1px solid var(--hairline-strong)',
              borderRadius: 'var(--rounded-lg)', padding: '24px', textAlign: 'center'
            }}>
              <h3 className="body-sm font-medium" style={{ color: 'var(--ink)', marginBottom: '8px' }}>Security & Abuse Matters</h3>
              <p className="caption mute" style={{ marginBottom: '12px', lineHeight: '1.5' }}>
                Contact the compliance and safety desk at <strong style={{ color: 'var(--ink)' }}>{SUPPORT_EMAIL}</strong>
              </p>
            </div>
            <div style={{
              background: 'var(--surface-card)', border: '1px solid var(--hairline-strong)',
              borderRadius: 'var(--rounded-lg)', padding: '24px', textAlign: 'center'
            }}>
              <h3 className="body-sm font-medium" style={{ color: 'var(--ink)', marginBottom: '8px' }}>Related Documentation</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center' }}>
                <Link to="/legal/terms-of-service" className="caption" style={{ color: 'var(--accent-blue)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  Terms of Service <ArrowRight size={12} />
                </Link>
                <Link to="/legal/privacy-policy" className="caption" style={{ color: 'var(--accent-blue)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  Privacy Policy <ArrowRight size={12} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
