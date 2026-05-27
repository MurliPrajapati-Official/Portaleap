import { Link } from 'react-router-dom';
import { OWNER_EMAIL } from '../lib/supabase';
import { ScrollText, FileText, Users, AlertTriangle, Scale, Clock, CreditCard, XCircle, Globe, ArrowRight } from 'lucide-react';

export default function Terms() {
  const lastUpdated = 'May 27, 2026';
  const effectiveDate = 'May 27, 2026';

  return (
    <section className="page-section active">
      {/* Header */}
      <div className="hero-stripe" style={{ paddingBottom: '48px' }}>
        <div className="glow-orange" style={{ opacity: 0.4 }}></div>
        <div className="hero-content">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', marginBottom: '24px' }}>
            <div style={{
              width: '48px', height: '48px', borderRadius: '14px',
              background: 'rgba(255, 128, 31, 0.1)', border: '1px solid rgba(255, 128, 31, 0.2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-orange)'
            }}>
              <ScrollText size={24} />
            </div>
          </div>
          <h1 className="display-xl" style={{ fontSize: 'clamp(32px, 5vw, 56px)', marginBottom: '16px' }}>
            Terms of Service
          </h1>
          <p className="body-md mute">Effective date: {effectiveDate} · Last updated: {lastUpdated}</p>
        </div>
      </div>

      {/* Content */}
      <div className="section-padding" style={{ paddingTop: 0 }}>
        <div style={{ maxWidth: '760px', margin: '0 auto' }}>

          {/* Important Notice */}
          <div style={{
            display: 'flex', alignItems: 'flex-start', gap: '12px',
            background: 'rgba(255, 128, 31, 0.04)', border: '1px solid rgba(255, 128, 31, 0.15)',
            borderRadius: 'var(--rounded-lg)', padding: '16px 20px', marginBottom: '48px'
          }}>
            <AlertTriangle size={18} style={{ color: 'var(--accent-orange)', flexShrink: 0, marginTop: '2px' }} />
            <p className="body-sm mute" style={{ lineHeight: '1.6' }}>
              <strong style={{ color: 'var(--accent-orange)' }}>Important:</strong> AgencyFlow is a 
              <strong style={{ color: 'var(--ink)' }}> document workflow and client onboarding platform</strong>. 
              It facilitates digital approvals and document signing but does not constitute a legally certified 
              electronic signature service under regulations such as eIDAS or ESIGN Act. For legally binding 
              contracts requiring regulatory compliance, please consult legal counsel.
            </p>
          </div>

          {/* Sections */}
          {[
            {
              icon: <FileText size={20} />,
              title: '1. Acceptance of Terms',
              color: 'var(--accent-blue)',
              content: (
                <p className="body-sm mute" style={{ lineHeight: '1.7' }}>
                  By accessing or using AgencyFlow ("the Service"), you agree to be bound by these Terms of Service. 
                  If you do not agree to these terms, you may not use the Service. We may update these terms from 
                  time to time, and continued use of the Service after changes constitutes acceptance of the updated terms.
                </p>
              )
            },
            {
              icon: <Users size={20} />,
              title: '2. Account Responsibilities',
              color: 'var(--accent-green)',
              content: (
                <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {[
                    'You must provide accurate and complete information when creating an account.',
                    'You are responsible for maintaining the security of your account credentials.',
                    'You must immediately notify us of any unauthorized access to your account.',
                    'You are responsible for all activity that occurs under your account.',
                    'You must be at least 18 years old to use the Service.',
                    'One person or organization may not maintain more than one free account.'
                  ].map((item, i) => (
                    <li key={i} className="body-sm mute" style={{ display: 'flex', gap: '8px', lineHeight: '1.6' }}>
                      <span style={{ color: 'var(--accent-green)', flexShrink: 0 }}>•</span>
                      {item}
                    </li>
                  ))}
                </ul>
              )
            },
            {
              icon: <AlertTriangle size={20} />,
              title: '3. Acceptable Use',
              color: 'var(--accent-orange)',
              content: (
                <>
                  <p className="body-sm mute" style={{ lineHeight: '1.7', marginBottom: '16px' }}>
                    You agree NOT to use AgencyFlow to:
                  </p>
                  <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {[
                      'Upload, transmit, or distribute any content that is illegal, harmful, threatening, or infringing.',
                      'Impersonate any person or entity, or falsely represent your affiliation with any entity.',
                      'Attempt to gain unauthorized access to other users\' accounts or data.',
                      'Use the Service for spamming, phishing, or distributing malware.',
                      'Reverse-engineer, decompile, or attempt to extract the source code of the Service.',
                      'Upload malicious files (viruses, trojans, ransomware) disguised as documents.'
                    ].map((item, i) => (
                      <li key={i} className="body-sm mute" style={{ display: 'flex', gap: '8px', lineHeight: '1.6' }}>
                        <span style={{ color: 'var(--accent-red)', flexShrink: 0 }}>✗</span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </>
              )
            },
            {
              icon: <Scale size={20} />,
              title: '4. Intellectual Property',
              color: 'var(--accent-blue)',
              content: (
                <>
                  <p className="body-sm mute" style={{ lineHeight: '1.7', marginBottom: '12px' }}>
                    <strong style={{ color: 'var(--ink)' }}>Your content is yours.</strong> You retain all ownership 
                    rights to the documents, templates, and data you upload to AgencyFlow. We do not claim any 
                    intellectual property rights over your content.
                  </p>
                  <p className="body-sm mute" style={{ lineHeight: '1.7' }}>
                    The AgencyFlow name, logo, and all related branding, software, and design elements are the 
                    property of AgencyFlow and are protected by applicable intellectual property laws. You may not 
                    use our branding without prior written consent.
                  </p>
                </>
              )
            },
            {
              icon: <CreditCard size={20} />,
              title: '5. Subscriptions & Billing',
              color: 'var(--accent-orange)',
              content: (
                <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {[
                    'Free tier accounts have usage limits (document count, storage). Exceeding these limits requires upgrading to a paid plan.',
                    'Paid subscriptions are billed monthly or annually, depending on your chosen billing cycle.',
                    'You can upgrade or downgrade your plan at any time. Downgrades take effect at the end of the current billing period.',
                    'Refunds may be issued on a case-by-case basis within 7 days of payment. Contact support for refund requests.',
                    'If payment fails, we will attempt to charge your payment method again. After 3 failed attempts, your account may be downgraded to the Free tier.'
                  ].map((item, i) => (
                    <li key={i} className="body-sm mute" style={{ display: 'flex', gap: '8px', lineHeight: '1.6' }}>
                      <span style={{ color: 'var(--accent-orange)', flexShrink: 0 }}>→</span>
                      {item}
                    </li>
                  ))}
                </ul>
              )
            },
            {
              icon: <Clock size={20} />,
              title: '6. Service Availability',
              color: 'var(--mute)',
              content: (
                <p className="body-sm mute" style={{ lineHeight: '1.7' }}>
                  We strive to maintain 99.9% uptime, but we do not guarantee uninterrupted access to the Service. 
                  Scheduled maintenance, infrastructure upgrades, and unforeseen issues may cause temporary 
                  unavailability. We will make reasonable efforts to notify users in advance of planned downtime. 
                  AgencyFlow shall not be liable for any losses resulting from temporary service unavailability.
                </p>
              )
            },
            {
              icon: <AlertTriangle size={20} />,
              title: '7. Limitation of Liability',
              color: 'var(--accent-red)',
              content: (
                <>
                  <p className="body-sm mute" style={{ lineHeight: '1.7', marginBottom: '12px' }}>
                    To the maximum extent permitted by applicable law, AgencyFlow and its founder, employees, 
                    and affiliates shall not be liable for any indirect, incidental, special, consequential, or 
                    punitive damages, including but not limited to loss of profits, data, or business opportunities.
                  </p>
                  <p className="body-sm mute" style={{ lineHeight: '1.7' }}>
                    Our total liability to you for any claims arising from or relating to the Service shall not 
                    exceed the amount you paid us in the twelve (12) months preceding the claim.
                  </p>
                </>
              )
            },
            {
              icon: <XCircle size={20} />,
              title: '8. Termination',
              color: 'var(--accent-red)',
              content: (
                <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {[
                    'You may terminate your account at any time by contacting support or through your account settings.',
                    'We reserve the right to suspend or terminate accounts that violate these Terms or engage in abusive behavior.',
                    'Upon termination, your data will be retained for 30 days to allow for recovery, after which it will be permanently deleted.',
                    'Termination of a paid account during an active billing period will not result in a prorated refund unless otherwise required by law.'
                  ].map((item, i) => (
                    <li key={i} className="body-sm mute" style={{ display: 'flex', gap: '8px', lineHeight: '1.6' }}>
                      <span style={{ color: 'var(--accent-red)', flexShrink: 0 }}>•</span>
                      {item}
                    </li>
                  ))}
                </ul>
              )
            },
            {
              icon: <Globe size={20} />,
              title: '9. Governing Law',
              color: 'var(--accent-blue)',
              content: (
                <p className="body-sm mute" style={{ lineHeight: '1.7' }}>
                  These Terms of Service shall be governed by and construed in accordance with the laws of India. 
                  Any disputes arising from or relating to these Terms shall be subject to the exclusive 
                  jurisdiction of the courts located in India. If any provision of these Terms is found to be 
                  unenforceable, the remaining provisions shall remain in full force and effect.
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

          {/* Contact & Links */}
          <div style={{
            display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px',
            marginTop: '48px'
          }}>
            <div style={{
              background: 'var(--surface-card)', border: '1px solid var(--hairline-strong)',
              borderRadius: 'var(--rounded-lg)', padding: '24px', textAlign: 'center'
            }}>
              <h3 className="body-sm font-medium" style={{ color: 'var(--ink)', marginBottom: '8px' }}>Questions?</h3>
              <p className="caption mute" style={{ marginBottom: '12px', lineHeight: '1.5' }}>
                Email us at <strong style={{ color: 'var(--ink)' }}>{OWNER_EMAIL}</strong>
              </p>
            </div>
            <div style={{
              background: 'var(--surface-card)', border: '1px solid var(--hairline-strong)',
              borderRadius: 'var(--rounded-lg)', padding: '24px', textAlign: 'center'
            }}>
              <h3 className="body-sm font-medium" style={{ color: 'var(--ink)', marginBottom: '8px' }}>Related Policies</h3>
              <Link to="/privacy" className="caption" style={{ color: 'var(--accent-blue)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                Privacy Policy <ArrowRight size={12} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
