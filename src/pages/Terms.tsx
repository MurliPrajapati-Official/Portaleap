import { Link } from 'react-router-dom';
import { SUPPORT_EMAIL } from '../lib/constants';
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
              <strong style={{ color: 'var(--accent-orange)' }}>Important:</strong> Portaleap is a 
              <strong style={{ color: 'var(--ink)' }}> document workflow and client onboarding platform</strong>. 
              It facilitates digital approvals and document signing but does not constitute a legally certified 
              electronic signature service under regulations such as eIDAS or ESIGN Act. Users are responsible for determining whether documents created, signed, or distributed through Portaleap satisfy legal requirements and regulatory obligations in their jurisdiction.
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
                  By accessing or using Portaleap ("the Service"), you agree to be bound by these Terms of Service. 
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
              title: '3. Platform Policies, Disclaimers & Responsibilities',
              color: 'var(--accent-orange)',
              content: (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                  <div>
                    <h3 className="body-md font-medium" style={{ color: 'var(--ink)', marginBottom: '8px' }}>3.1 User Content Responsibility</h3>
                    <p className="body-sm mute" style={{ lineHeight: '1.7' }}>
                      Users are solely responsible for all content, documents, agreements, signatures, templates, files, and information uploaded, created, distributed, or shared through Portaleap.
                    </p>
                    <p className="body-sm mute" style={{ lineHeight: '1.7', marginTop: '8px' }}>
                      Portaleap does not review, verify, endorse, validate, or guarantee the authenticity, legality, accuracy, enforceability, or completeness of any user-generated content. Users are responsible for ensuring they have all necessary rights, permissions, and legal authority to upload, send, or request signatures on documents.
                    </p>
                  </div>

                  <div>
                    <h3 className="body-md font-medium" style={{ color: 'var(--ink)', marginBottom: '8px' }}>3.2 Prohibited Activities</h3>
                    <p className="body-sm mute" style={{ lineHeight: '1.7', marginBottom: '8px' }}>
                      In addition to general terms, users may not use Portaleap to facilitate or engage in:
                    </p>
                    <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {[
                        'Fraudulent activities',
                        'Forged signatures',
                        'Identity theft or impersonation',
                        'Money laundering',
                        'Scam operations',
                        'Unauthorized financial transactions',
                        'Illegal employment agreements',
                        'Intellectual property infringement',
                        'Distribution of malicious software',
                        'Any activity that violates applicable local, national, or international laws'
                      ].map((item, idx) => (
                        <li key={idx} className="body-sm mute" style={{ display: 'flex', gap: '8px', lineHeight: '1.5' }}>
                          <span style={{ color: 'var(--accent-red)', flexShrink: 0 }}>✗</span>
                          {item}
                        </li>
                      ))}
                    </ul>
                    <p className="body-sm mute" style={{ lineHeight: '1.7', marginTop: '8px' }}>
                      Portaleap reserves the right to investigate, suspend, restrict, or permanently terminate accounts involved in prohibited activities without prior notice.
                    </p>
                  </div>

                  <div>
                    <h3 className="body-md font-medium" style={{ color: 'var(--ink)', marginBottom: '8px' }}>3.3 No Legal Advice</h3>
                    <p className="body-sm mute" style={{ lineHeight: '1.7' }}>
                      Portaleap is a client operations and document workflow platform. Portaleap is not a law firm, legal service provider, notary service, or governmental authority. Nothing provided by Portaleap constitutes legal advice. Users are solely responsible for obtaining independent legal counsel regarding the validity, enforceability, and compliance of their agreements or documents.
                    </p>
                  </div>

                  <div>
                    <h3 className="body-md font-medium" style={{ color: 'var(--ink)', marginBottom: '8px' }}>3.4 Electronic Signatures Disclaimer</h3>
                    <p className="body-sm mute" style={{ lineHeight: '1.7', marginBottom: '8px' }}>
                      Portaleap facilitates digital approvals and electronic signing workflows. Portaleap does not independently verify:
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
                          <span style={{ color: 'var(--accent-orange)', flexShrink: 0 }}>•</span>
                          {item}
                        </li>
                      ))}
                    </ul>
                    <p className="body-sm mute" style={{ lineHeight: '1.7', marginTop: '8px' }}>
                      Users are responsible for determining whether their documents satisfy legal requirements in their jurisdiction.
                    </p>
                  </div>

                  <div>
                    <h3 className="body-md font-medium" style={{ color: 'var(--ink)', marginBottom: '8px' }}>3.5 Trust & Safety Enforcement</h3>
                    <p className="body-sm mute" style={{ lineHeight: '1.7', marginBottom: '8px' }}>
                      To protect the integrity of the platform, Portaleap may:
                    </p>
                    <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {[
                        'Monitor suspicious activity patterns',
                        'Temporarily suspend accounts',
                        'Restrict access to specific features',
                        'Remove harmful content',
                        'Investigate abuse reports',
                        'Cooperate with lawful requests from authorities when legally required'
                      ].map((item, idx) => (
                        <li key={idx} className="body-sm mute" style={{ display: 'flex', gap: '8px', lineHeight: '1.5' }}>
                          <span style={{ color: 'var(--accent-blue)', flexShrink: 0 }}>•</span>
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="body-md font-medium" style={{ color: 'var(--ink)', marginBottom: '8px' }}>3.6 Data Retention</h3>
                    <p className="body-sm mute" style={{ lineHeight: '1.7' }}>
                      Following account deletion or termination, data may be retained for up to 30 days for recovery, security investigations, legal obligations, and fraud prevention purposes. After the retention period, data will be permanently deleted unless otherwise required by law.
                    </p>
                  </div>

                  <div>
                    <h3 className="body-md font-medium" style={{ color: 'var(--ink)', marginBottom: '8px' }}>3.7 Service Scope</h3>
                    <p className="body-sm mute" style={{ lineHeight: '1.7' }}>
                      Portaleap is designed to help businesses manage client onboarding, document workflows, approvals, and collaboration. Portaleap does not guarantee that documents created, signed, or distributed through the platform will be legally binding in every jurisdiction. Users are responsible for ensuring compliance with applicable laws and regulations.
                    </p>
                  </div>

                  <div>
                    <h3 className="body-md font-medium" style={{ color: 'var(--ink)', marginBottom: '8px' }}>3.8 Contact Information</h3>
                    <p className="body-sm mute" style={{ lineHeight: '1.7' }}>
                      For legal, privacy, abuse, or compliance matters, contact:
                    </p>
                    <p className="body-sm mute" style={{ lineHeight: '1.7', marginTop: '4px' }}>
                      Email: <a href={`mailto:${SUPPORT_EMAIL}`} style={{ color: 'var(--accent-blue)', textDecoration: 'none' }}>{SUPPORT_EMAIL}</a>
                    </p>
                    <p className="body-sm mute" style={{ lineHeight: '1.7', marginTop: '2px' }}>
                      Report Abuse: <Link to="/contact" style={{ color: 'var(--accent-blue)', textDecoration: 'none' }}>portaleap.com/report-abuse (via our Contact Support page)</Link>
                    </p>
                  </div>

                  <div>
                    <h3 className="body-md font-medium" style={{ color: 'var(--ink)', marginBottom: '8px' }}>3.9 Privacy & Data Processing</h3>
                    <p className="body-sm mute" style={{ lineHeight: '1.7' }}>
                      Portaleap collects only the information necessary to operate and secure the platform, including account information, uploaded documents, activity logs, device information, and technical metadata. We do not sell user data to third parties. Information may be processed for providing the Service, security monitoring, fraud prevention, customer support, analytics and performance improvements, and legal obligations. Data handling practices are further described in our Privacy Policy.
                    </p>
                  </div>

                  <div>
                    <h3 className="body-md font-medium" style={{ color: 'var(--ink)', marginBottom: '8px' }}>3.10 File Upload Restrictions</h3>
                    <p className="body-sm mute" style={{ lineHeight: '1.7', marginBottom: '8px' }}>
                      Users may not upload:
                    </p>
                    <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {[
                        'Executable files (.exe)',
                        'Scripts (.js, .sh, .bat)',
                        'Malware',
                        'Encrypted archives intended to bypass security checks',
                        'Excessively large files',
                        'Any files designed to disrupt platform performance'
                      ].map((item, idx) => (
                        <li key={idx} className="body-sm mute" style={{ display: 'flex', gap: '8px', lineHeight: '1.5' }}>
                          <span style={{ color: 'var(--accent-red)', flexShrink: 0 }}>✗</span>
                          {item}
                        </li>
                      ))}
                    </ul>
                    <p className="body-sm mute" style={{ lineHeight: '1.7', marginTop: '8px' }}>
                      Portaleap reserves the right to reject or remove files that may present security risks.
                    </p>
                  </div>

                  <div>
                    <h3 className="body-md font-medium" style={{ color: 'var(--ink)', marginBottom: '8px' }}>3.11 Security Disclaimer</h3>
                    <p className="body-sm mute" style={{ lineHeight: '1.7' }}>
                      Portaleap implements reasonable administrative, technical, and organizational safeguards to protect user information. However, no internet-based service can guarantee absolute security. Users acknowledge and accept the inherent risks associated with storing and transmitting information electronically.
                    </p>
                  </div>

                  <div>
                    <h3 className="body-md font-medium" style={{ color: 'var(--ink)', marginBottom: '8px' }}>3.12 Third-Party Services</h3>
                    <p className="body-sm mute" style={{ lineHeight: '1.7' }}>
                      Portaleap may rely on third-party service providers to deliver portions of the Service. These providers may include payment processors, cloud infrastructure providers, analytics services, communication tools, and authentication services. Portaleap is not responsible for interruptions, errors, or outages originating from third-party services.
                    </p>
                  </div>

                  <div>
                    <h3 className="body-md font-medium" style={{ color: 'var(--ink)', marginBottom: '8px' }}>3.13 Force Majeure</h3>
                    <p className="body-sm mute" style={{ lineHeight: '1.7' }}>
                      Portaleap shall not be liable for delays or failures resulting from circumstances beyond our reasonable control, including natural disasters, internet outages, cyberattacks, government actions, power failures, infrastructure disruptions, and labor disputes.
                    </p>
                  </div>
                </div>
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
                    rights to the documents, templates, and data you upload to Portaleap. We do not claim any 
                    intellectual property rights over your content.
                  </p>
                  <p className="body-sm mute" style={{ lineHeight: '1.7' }}>
                    The Portaleap name, logo, and all related branding, software, and design elements are the 
                    property of Portaleap and are protected by applicable intellectual property laws. You may not 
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
                  Portaleap shall not be liable for any losses resulting from temporary service unavailability.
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
                    To the maximum extent permitted by applicable law, Portaleap and its founder, employees, 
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
                Email us at <strong style={{ color: 'var(--ink)' }}>{SUPPORT_EMAIL}</strong>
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
