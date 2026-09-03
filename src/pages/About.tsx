import { useState } from 'react';
import { Link } from 'react-router-dom';
import { SUPPORT_EMAIL } from '../lib/constants';
import { ArrowRight, Mail, RefreshCw, Eye, Sparkles, UserCheck } from 'lucide-react';
import { EmailContactModal } from '../components/EmailContactModal';

export default function About() {
  const [showContactModal, setShowContactModal] = useState(false);
  
  return (
    <section className="page-section active">
      {/* Hero */}
      <div className="hero-stripe" style={{ paddingBottom: '64px' }}>
        <div className="glow-blue"></div>
        <div className="hero-content">

          <h1 className="display-xxl animate-slide-up delay-1" style={{ fontSize: 'clamp(32px, 5vw, 56px)' }}>
            Client work shouldn't<br />feel chaotic.
          </h1>
          <p className="subtitle animate-slide-up delay-2" style={{ maxWidth: '580px', margin: '0 auto', lineHeight: '1.65' }}>
            Portaleap is the Operating System for Client Work. We help digital agencies, freelancers, and service businesses run an organized, professional client onboarding and delivery process.
          </p>
        </div>
      </div>

      {/* Founder & Customer Pain Section */}
      <div className="section-padding" style={{ paddingTop: 0, maxWidth: '1200px', margin: '0 auto', paddingLeft: '24px', paddingRight: '24px', boxSizing: 'border-box' }}>
        <div style={{ maxWidth: '100%', margin: '0 auto', position: 'relative', zIndex: 2 }}>
          <div style={{
            background: 'var(--surface-card)',
            border: '1px solid var(--hairline-strong)',
            borderRadius: 'var(--rounded-lg)',
            padding: '48px',
            textAlign: 'left',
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
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '24px', alignItems: 'center', marginBottom: '32px' }}>
                {/* Avatar */}
                <div style={{
                  width: '80px', height: '80px', borderRadius: '50%',
                  background: 'linear-gradient(135deg, var(--accent-orange), var(--accent-blue))',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '28px', fontWeight: 700, color: 'white',
                  boxShadow: '0 8px 32px rgba(255, 128, 31, 0.2)'
                }}>
                  MP
                </div>
                <div>
                  <h2 className="heading-md" style={{ fontSize: '24px', marginBottom: '2px', color: 'var(--ink)' }}>
                    Murli Prajapati
                  </h2>
                  <p className="body-sm" style={{ color: 'var(--accent-orange)', fontWeight: 500, margin: 0 }}>
                    Founder & Developer
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <p className="body-md" style={{ color: 'var(--ink)', fontWeight: 500, fontSize: '17px', lineHeight: '1.6' }}>
                  "I built Portaleap as an agency owner who wanted a clean, unified portal. I needed a single place where my clients could find everything from day one, rather than switching between a dozen tabs."
                </p>
                <p className="body-md mute" style={{ lineHeight: '1.7' }}>
                  But the real problem isn't the software — it's the customer experience. Most service businesses force their clients to jump through hoops: too many scattered apps, lost PDF agreements, endless email chains, random WhatsApp follow-ups, lost files, and completely manual tracking.
                </p>
                <p className="body-md mute" style={{ lineHeight: '1.7' }}>
                  Before a client even gets to see your work, they are already exhausted by an unorganized onboarding process. Managing one client shouldn't require five different single-purpose tools. That's why we built Portaleap: to consolidate onboarding, agreements, files, and deliverables into one secure workspace.
                </p>
              </div>

              {/* Contact link */}
              <div style={{ display: 'flex', gap: '12px', marginTop: '28px' }}>
                <button 
                  onClick={() => setShowContactModal(true)}
                  className="button-outline"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', height: '36px', fontSize: '13px' }}
                >
                  <Mail size={14} /> Contact Founder
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Journey Timeline + Stats */}
      <div className="section-padding" style={{ paddingTop: '16px', paddingBottom: '32px', maxWidth: '1200px', margin: '0 auto', paddingLeft: '24px', paddingRight: '24px', boxSizing: 'border-box' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '32px', marginBottom: '48px', overflow: 'hidden' }}>
          {/* Timeline */}
          <div style={{
            background: 'var(--surface-card)',
            border: '1px solid var(--hairline-strong)',
            borderRadius: 'var(--rounded-lg)',
            padding: '28px',
            boxSizing: 'border-box'
          }}>
            <h3 className="heading-sm" style={{ marginBottom: '20px', color: 'var(--ink)', fontWeight: 700 }}>Our Journey</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', borderLeft: '2px solid rgba(255, 128, 31, 0.3)', paddingLeft: '20px', marginLeft: '8px' }}>
              <div className="timeline-item" style={{ position: 'relative' }}>
                <div style={{ position: 'absolute', left: '-27px', top: '4px', width: '12px', height: '12px', borderRadius: '50%', background: 'var(--accent-orange)' }} />
                <p className="body-sm font-semibold" style={{ color: 'var(--ink)', marginBottom: '4px', fontSize: '15px' }}>Founded</p>
                <p className="caption mute" style={{ margin: 0, lineHeight: 1.5 }}>Started as a personal tool to manage freelance clients. Grew into a full platform.</p>
              </div>
              <div className="timeline-item" style={{ position: 'relative' }}>
                <div style={{ position: 'absolute', left: '-27px', top: '4px', width: '12px', height: '12px', borderRadius: '50%', background: 'var(--accent-blue)' }} />
                <p className="body-sm font-semibold" style={{ color: 'var(--ink)', marginBottom: '4px', fontSize: '15px' }}>Beta Launch</p>
                <p className="caption mute" style={{ margin: 0, lineHeight: 1.5 }}>Invited 30 agencies to test the platform. 94% retention after first month.</p>
              </div>
              <div className="timeline-item" style={{ position: 'relative' }}>
                <div style={{ position: 'absolute', left: '-27px', top: '4px', width: '12px', height: '12px', borderRadius: '50%', background: 'var(--accent-green)' }} />
                <p className="body-sm font-semibold" style={{ color: 'var(--ink)', marginBottom: '4px', fontSize: '15px' }}>Public Launch</p>
                <p className="caption mute" style={{ margin: 0, lineHeight: 1.5 }}>Now serving agencies, freelancers, and consultants worldwide with document workflows.</p>
              </div>
            </div>
          </div>

          {/* Stats */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
              <div style={{ background: 'var(--surface-card)', border: '1px solid var(--hairline-strong)', borderRadius: 'var(--rounded-lg)', padding: '20px', textAlign: 'center' }}>
                <div style={{ fontSize: '28px', fontWeight: 700, color: 'var(--accent-orange)', letterSpacing: '-1px' }}>50+</div>
                <div className="caption mute" style={{ marginTop: '4px' }}>Agencies</div>
              </div>
              <div style={{ background: 'var(--surface-card)', border: '1px solid var(--hairline-strong)', borderRadius: 'var(--rounded-lg)', padding: '20px', textAlign: 'center' }}>
                <div style={{ fontSize: '28px', fontWeight: 700, color: 'var(--accent-blue)', letterSpacing: '-1px' }}>1,000+</div>
                <div className="caption mute" style={{ marginTop: '4px' }}>Docs Signed</div>
              </div>
              <div style={{ background: 'var(--surface-card)', border: '1px solid var(--hairline-strong)', borderRadius: 'var(--rounded-lg)', padding: '20px', textAlign: 'center' }}>
                <div style={{ fontSize: '28px', fontWeight: 700, color: 'var(--accent-green)', letterSpacing: '-1px' }}>60s</div>
                <div className="caption mute" style={{ marginTop: '4px' }}>Avg Sign Time</div>
              </div>
              <div style={{ background: 'var(--surface-card)', border: '1px solid var(--hairline-strong)', borderRadius: 'var(--rounded-lg)', padding: '20px', textAlign: 'center' }}>
                <div style={{ fontSize: '28px', fontWeight: 700, color: 'var(--accent-red)', letterSpacing: '-1px' }}>99.9%</div>
                <div className="caption mute" style={{ marginTop: '4px' }}>Uptime</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* The Problem Section */}
      <div className="section-padding" style={{ paddingTop: '32px' }}>
        <div style={{ maxWidth: '100%', margin: '0 auto', textAlign: 'center' }}>
          <div style={{ marginBottom: '48px' }}>

            <h2 className="display-xl" style={{ fontSize: 'clamp(26px, 4vw, 42px)', marginBottom: '16px', lineHeight: '1.25' }}>
              "Businesses don't lose clients because of bad work. They lose them because their process feels unorganized."
            </h2>
            <p className="body-md mute" style={{ maxWidth: '600px', margin: '0 auto', lineHeight: '1.65' }}>
              A chaotic client experience damages trust. When onboarding feels scattered and assets get lost in long email threads, it signals a lack of control. Portaleap gives you one portal to run a structured, professional delivery process.
            </p>
          </div>
        </div>
      </div>

      {/* Values Section */}
      <div className="section-padding" style={{ paddingTop: '16px' }}>
        <div style={{ textAlign: 'center', marginBottom: '48px' }}>

          <h2 className="display-xl" style={{ fontSize: 'clamp(28px, 4vw, 48px)' }}>
            What drives us.
          </h2>
        </div>

        <div className="feature-grid" style={{ maxWidth: '1100px', margin: '0 auto' }}>
          {[
            {
              icon: <RefreshCw size={24} />,
              title: 'Less Switching',
              desc: 'Stop jumping between forms, email, Drive folders, and chat apps. One Workspace for everything.',
              color: 'var(--accent-orange)'
            },
            {
              icon: <Eye size={24} />,
              title: 'More Visibility',
              desc: 'Know exactly when client agreements are signed, when information is collected, and what files are delivered.',
              color: 'var(--accent-blue)'
            },
            {
              icon: <Sparkles size={24} />,
              title: 'Better Client Experience',
              desc: 'Treat your clients to a clean, professional dashboard. No registration, no downloads, no fuss.',
              color: 'var(--accent-green)'
            },
            {
              icon: <UserCheck size={24} />,
              title: 'Professional By Default',
              desc: 'Establish authority from the first link you send. A unified portal that elevates your business.',
              color: 'var(--accent-red)'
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
          maxWidth: '760px',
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
            <h3 className="heading-md" style={{ marginBottom: '12px' }}>Ready to streamline client work?</h3>
            <p className="body-sm mute" style={{ marginBottom: '28px', lineHeight: '1.6' }}>
              Consolidate onboarding, agreements, and deliverables into one workspace.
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
        description="Want to reach the founder of Portaleap? Copy their email address or compose a message below."
      />
    </section>
  );
}
