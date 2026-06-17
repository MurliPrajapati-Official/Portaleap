import { useState } from 'react';
import { Mail, MessageSquare, Send, CheckCircle2, MapPin } from 'lucide-react';
import { SUPPORT_EMAIL } from '../lib/supabase';

export default function Contact() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !message) return;
    
    // Simulate sending
    setTimeout(() => {
      setSubmitted(true);
      setName('');
      setEmail('');
      setMessage('');
    }, 800);
  };

  return (
    <div className="page-section active" style={{ minHeight: '80vh', padding: 'var(--section) var(--xl)', position: 'relative' }}>
      <div className="glow-orange"></div>
      
      <div style={{ maxWidth: '800px', margin: '0 auto', position: 'relative', zIndex: 2 }}>
        <div style={{ textAlign: 'center', marginBottom: 'var(--xxxl)' }}>
          <div style={{ 
            display: 'inline-flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            width: '48px', 
            height: '48px', 
            borderRadius: '12px', 
            background: 'rgba(255, 128, 31, 0.1)', 
            color: 'var(--accent-orange)', 
            marginBottom: '16px',
            border: '1px solid rgba(255, 128, 31, 0.2)'
          }}>
            <MessageSquare size={24} />
          </div>
          <h1 className="display-xl" style={{ fontSize: 'clamp(32px, 5vw, 48px)', marginBottom: '16px' }}>Get in Touch</h1>
          <p className="subtitle mute" style={{ maxWidth: '600px', margin: '0 auto' }}>
            Have a question about our platform, enterprise pricing, or need technical support? Our team is here to help.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '36px' }}>
          {/* Contact Info */}
          <div>
            <h3 className="heading-sm mb-lg">Contact Information</h3>
            <p className="body-sm mute mb-xl" style={{ lineHeight: '1.6' }}>
              We're dedicated to providing exceptional support. Reach out to us through the form or using the direct contact details below.
            </p>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
                <div style={{ background: 'var(--surface-elevated)', padding: '12px', borderRadius: '8px', color: 'var(--ink)' }}>
                  <Mail size={20} />
                </div>
                <div>
                  <h4 className="body-md font-medium mb-xs">Email Support</h4>
                  <p className="caption mute mb-xs">For general inquiries and technical support:</p>
                  <a href={`mailto:${SUPPORT_EMAIL}`} style={{ color: 'var(--accent-blue)', textDecoration: 'none', fontWeight: 500 }}>{SUPPORT_EMAIL}</a>
                </div>
              </div>
              
              <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
                <div style={{ background: 'var(--surface-elevated)', padding: '12px', borderRadius: '8px', color: 'var(--ink)' }}>
                  <MapPin size={20} />
                </div>
                <div>
                  <h4 className="body-md font-medium mb-xs">Office Address</h4>
                  <p className="caption mute">
                    Portaleap Inc.<br />
                    123 Innovation Drive, Suite 400<br />
                    San Francisco, CA 94105<br />
                    United States
                  </p>
                </div>
              </div>
            </div>
          </div>
          
          {/* Contact Form */}
          <div style={{ background: 'var(--surface-card)', borderRadius: 'var(--rounded-lg)', padding: '32px', border: '1px solid var(--hairline-strong)', boxShadow: '0 20px 40px rgba(0,0,0,0.2)' }}>
            {submitted ? (
              <div style={{ textAlign: 'center', padding: '40px 20px' }}>
                <div style={{ display: 'inline-flex', background: 'rgba(17, 255, 153, 0.1)', color: 'var(--accent-green)', padding: '16px', borderRadius: '50%', marginBottom: '24px' }}>
                  <CheckCircle2 size={48} />
                </div>
                <h3 className="heading-md mb-sm">Message Sent!</h3>
                <p className="body-sm mute">Thank you for reaching out. A member of our support team will get back to you within 24 hours.</p>
                <button className="button-outline mt-xl w-full" onClick={() => setSubmitted(false)}>Send Another Message</button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <h3 className="heading-sm mb-xs">Send us a message</h3>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label htmlFor="contact-name" className="caption mute font-medium">Your Name</label>
                  <input 
                    id="contact-name"
                    type="text" 
                    className="text-input" 
                    placeholder="Jane Doe" 
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required 
                  />
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label htmlFor="contact-email" className="caption mute font-medium">Email Address</label>
                  <input 
                    id="contact-email"
                    type="email" 
                    className="text-input" 
                    placeholder="jane@company.com" 
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required 
                  />
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label htmlFor="contact-message" className="caption mute font-medium">How can we help?</label>
                  <textarea 
                    id="contact-message"
                    className="text-input" 
                    placeholder="Tell us about your inquiry..." 
                    style={{ minHeight: '120px', padding: '12px 14px', resize: 'vertical' }}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    required
                  />
                </div>
                
                <button type="submit" className="button-primary w-full mt-sm" style={{ gap: '8px' }}>
                  <Send size={16} /> Send Message
                </button>
                
                <p className="caption mute text-center mt-xs">
                  By submitting this form, you agree to our <a href="/privacy" style={{ color: 'var(--mute)' }}>Privacy Policy</a>.
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
