import { Link } from 'react-router-dom';
import { SUPPORT_EMAIL } from '../lib/constants';
import { AlertTriangle, ShieldCheck, XCircle } from 'lucide-react';

export default function AcceptableUse() {
  const lastUpdated = 'June 17, 2026';

  return (
    <section className="page-section active">
      {/* Header */}
      <div className="hero-stripe" style={{ paddingBottom: '48px' }}>
        <div className="glow-red" style={{ opacity: 0.3 }}></div>
        <div className="hero-content">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', marginBottom: '24px' }}>
            <div style={{
              width: '48px', height: '48px', borderRadius: '14px',
              background: 'rgba(255, 32, 71, 0.1)', border: '1px solid rgba(255, 32, 71, 0.2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-red)'
            }}>
              <AlertTriangle size={24} />
            </div>
          </div>
          <h1 className="display-xl" style={{ fontSize: 'clamp(32px, 5vw, 56px)', marginBottom: '16px' }}>
            Acceptable Use Policy
          </h1>
          <p className="body-md mute">Last updated: {lastUpdated}</p>
        </div>
      </div>

      {/* Content */}
      <div className="section-padding" style={{ paddingTop: 0 }}>
        <div style={{ maxWidth: '760px', margin: '0 auto' }}>
          <p className="body-md mute" style={{ lineHeight: '1.7', marginBottom: '32px' }}>
            This Acceptable Use Policy defines the rules and restrictions governing your use of Portaleap. By accessing or using the platform, you agree to comply with this policy. Portaleap reserves the right to immediately suspend, restrict, or terminate accounts involved in violations of these terms.
          </p>

          <div style={{ marginBottom: '40px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <div style={{
                width: '36px', height: '36px', borderRadius: '10px',
                background: 'rgba(255, 32, 71, 0.1)', border: '1px solid rgba(255, 32, 71, 0.25)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'var(--accent-red)', flexShrink: 0
              }}>
                <XCircle size={20} />
              </div>
              <h2 className="heading-sm">Prohibited Activities</h2>
            </div>
            <p className="body-sm mute" style={{ lineHeight: '1.7', marginBottom: '16px' }}>
              You may not use Portaleap to facilitate or engage in:
            </p>
            <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {[
                { title: 'Fraudulent Activities & Scams', desc: 'Operating financial scams, fraudulent schemes, or deceptive offerings.' },
                { title: 'Forged Signatures & Identity Theft', desc: 'Signing documents on behalf of others without authorization, impersonation, or stealing identity credentials.' },
                { title: 'Money Laundering & Unauthorized Transactions', desc: 'Facilitating illicit financial flows or processing unauthorized payment collections.' },
                { title: 'Illegal Agreements', desc: 'Drafting, distributing, or requesting execution of employment or commercial agreements that violate local or national laws.' },
                { title: 'Intellectual Property Infringement', desc: 'Uploading materials or requesting signatures on documents containing copyrighted content without ownership rights.' },
                { title: 'Malicious Software Distribution', desc: 'Uploading, embedding, or distributing malware, ransomware, executable code (.exe, .msi), or scripts (.sh, .js, .bat).' },
                { title: 'Platform Harassment & Security Abuse', desc: 'Attempting to breach platform security, execute scanning scripts, or scrape user information.' }
              ].map((item, idx) => (
                <li key={idx} className="body-sm" style={{ display: 'flex', gap: '8px', lineHeight: '1.6' }}>
                  <span style={{ color: 'var(--accent-red)', flexShrink: 0, marginTop: '2px' }}>✗</span>
                  <span>
                    <strong style={{ color: 'var(--ink)' }}>{item.title}:</strong> <span className="mute">{item.desc}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div style={{ marginBottom: '40px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <div style={{
                width: '36px', height: '36px', borderRadius: '10px',
                background: 'rgba(59, 158, 255, 0.1)', border: '1px solid rgba(59, 158, 255, 0.25)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'var(--accent-blue)', flexShrink: 0
              }}>
                <ShieldCheck size={20} />
              </div>
              <h2 className="heading-sm">Enforcement and Penalties</h2>
            </div>
            <p className="body-sm mute" style={{ lineHeight: '1.7', marginBottom: '12px' }}>
              We actively monitor the platform for indicators of abuse, malicious files, and fraudulent signatures. If we discover a violation of this policy:
            </p>
            <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {[
                'We may immediately remove offending files and terminate active signature requests.',
                'We may temporarily restrict dashboard access while investigations take place.',
                'We may permanently terminate your account and blacklist your email address from future registrations.',
                'We will cooperate fully with law enforcement authorities and report illegal activities where required.'
              ].map((item, idx) => (
                <li key={idx} className="body-sm mute" style={{ display: 'flex', gap: '8px', lineHeight: '1.6' }}>
                  <span style={{ color: 'var(--accent-blue)', flexShrink: 0 }}>•</span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div style={{
            background: 'var(--surface-card)', border: '1px solid var(--hairline-strong)',
            borderRadius: 'var(--rounded-lg)', padding: '24px', textAlign: 'center', marginTop: '48px'
          }}>
            <h3 className="body-sm font-medium" style={{ color: 'var(--ink)', marginBottom: '8px' }}>Report Abuse</h3>
            <p className="caption mute" style={{ marginBottom: '16px', lineHeight: '1.5' }}>
              If you suspect that a Portaleap user is violating this policy or sending fraudulent signature requests, please contact us immediately.
            </p>
            <p className="caption mute" style={{ lineHeight: '1.5' }}>
              Email: <strong style={{ color: 'var(--ink)' }}>{SUPPORT_EMAIL}</strong>
            </p>
            <p className="caption mute" style={{ marginTop: '12px' }}>
              Or fill out a report via our <Link to="/contact" style={{ color: 'var(--accent-blue)', textDecoration: 'none' }}>Contact Us</Link> page.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
