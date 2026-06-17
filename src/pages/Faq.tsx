import { useState } from 'react';
import { ChevronDown, HelpCircle, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const faqs = [
  {
    question: "Are signatures on Portaleap legally binding?",
    answer: "Yes. Portaleap complies with major eSignature laws including the ESIGN Act (U.S.) and eIDAS (EU). We provide secure audit trails, digital certificates, and immutable records for every signed document."
  },
  {
    question: "Do my clients need an account to sign?",
    answer: "No, your clients do not need to create an account or download any app. They receive a secure, one-time link via email that allows them to sign instantly on any device."
  },
  {
    question: "Can I use my own domain and branding?",
    answer: "Absolutely! Our Agency plan and above include full white-labeling. You can add your custom logo, brand colors, and configure custom sender email domains."
  },
  {
    question: "What happens if a client disputes a contract?",
    answer: "Every document signed on Portaleap comes with a comprehensive audit trail detailing IP addresses, timestamps, email verification, and cryptographic hashes to provide strong non-repudiation evidence."
  },
  {
    question: "Can I upload my existing PDF contracts?",
    answer: "Yes, you can upload any standard PDF document and use our Builder to drag-and-drop signature blocks, date fields, and text inputs exactly where you need them."
  },
  {
    question: "What is your policy on illegal deals or fraudulent use?",
    answer: "We maintain a strict Acceptable Use Policy. Portaleap provides software as a service and is not a party to any agreement. If we detect that the platform is being used for illegal, fraudulent, or abusive purposes, we reserve the right to immediately suspend or terminate the offending accounts."
  },
  {
    question: "How secure is my data on Portaleap?",
    answer: "All documents are stored in private encrypted storage buckets with signed URLs. We use SSL/TLS encryption for all data in transit, and every signature event is logged with IP addresses, timestamps, and cryptographic hashes for complete non-repudiation."
  },
  {
    question: "Can I cancel or change my plan anytime?",
    answer: "Yes. You can upgrade, downgrade, or cancel your subscription at any time from your dashboard. If you downgrade, your current plan remains active until the billing cycle ends. No hidden cancellation fees."
  },
  {
    question: "Do you integrate with other tools?",
    answer: "Portaleap is designed to be your all-in-one portal, replacing the need for multiple tools. We currently support PDF upload from any source, email notifications, and secure link sharing via any channel (email, WhatsApp, Slack, etc). API integrations are on our roadmap."
  }
];

export default function Faq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const navigate = useNavigate();

  return (
    <div className="page-section active" style={{ minHeight: '80vh', padding: 'var(--section) var(--xl)', position: 'relative' }}>
      <div className="glow-blue"></div>
      
      <div style={{ maxWidth: '800px', margin: '0 auto', position: 'relative', zIndex: 2 }}>
        <div style={{ textAlign: 'center', marginBottom: 'var(--xxxl)' }}>
          <span className="section-eyebrow blue animate-slide-up">
            <HelpCircle size={10} /> Support Center
          </span>
          <h1 className="display-xl animate-slide-up delay-1" style={{ fontSize: 'clamp(32px, 5vw, 48px)', marginBottom: '16px' }}>Frequently Asked Questions</h1>
          <p className="subtitle mute animate-slide-up delay-2" style={{ maxWidth: '600px', margin: '0 auto' }}>
            Everything you need to know about the product, billing, and legally binding eSignatures.
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {faqs.map((faq, index) => (
            <div 
              key={index} 
              style={{ 
                background: 'var(--surface-card)', 
                border: `1px solid ${openIndex === index ? 'var(--hairline-strong)' : 'var(--hairline)'}`, 
                borderRadius: 'var(--rounded-lg)', 
                overflow: 'hidden',
                transition: 'all 0.2s ease'
              }}
            >
              <button
                onClick={() => setOpenIndex(openIndex === index ? null : index)}
                style={{ 
                  width: '100%', 
                  padding: '24px', 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center', 
                  background: 'none', 
                  border: 'none', 
                  color: 'var(--ink)', 
                  textAlign: 'left',
                  cursor: 'pointer'
                }}
              >
                <span className="body-lg font-medium">{faq.question}</span>
                <ChevronDown 
                  size={20} 
                  style={{ 
                    transform: openIndex === index ? 'rotate(180deg)' : 'rotate(0deg)', 
                    transition: 'transform 0.3s ease',
                    color: openIndex === index ? 'var(--accent-blue)' : 'var(--mute)'
                  }} 
                />
              </button>
              
              {openIndex === index && (
                <div style={{ padding: '0 24px 24px', color: 'var(--mute)', lineHeight: '1.6', animation: 'fadeIn 0.3s ease' }}>
                  {faq.answer}
                </div>
              )}
            </div>
          ))}
        </div>

        <div style={{ marginTop: '64px', textAlign: 'center', padding: '40px 32px', background: 'var(--surface-card)', borderRadius: 'var(--rounded-lg)', border: '1px solid var(--hairline-strong)', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: '-80px', right: '-80px', width: '200px', height: '200px', background: 'radial-gradient(circle, rgba(59, 158, 255, 0.08) 0%, transparent 70%)', pointerEvents: 'none' }} />
          <div style={{ position: 'relative', zIndex: 2 }}>
            <h3 className="heading-sm mb-sm">Still have questions?</h3>
            <p className="body-sm mute mb-lg" style={{ maxWidth: '400px', margin: '0 auto 24px' }}>Our support team typically responds within 24 hours.</p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button className="button-primary" onClick={() => navigate('/contact')} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                Contact Support <ArrowRight size={16} />
              </button>
              <button className="button-ghost" onClick={() => navigate('/features')} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                Explore Features
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
