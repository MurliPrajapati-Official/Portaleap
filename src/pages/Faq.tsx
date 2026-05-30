import { useState } from 'react';
import { ChevronDown, HelpCircle, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const faqs = [
  {
    question: "Are signatures on AgencyFlow legally binding?",
    answer: "Yes. AgencyFlow complies with major eSignature laws including the ESIGN Act (U.S.) and eIDAS (EU). We provide secure audit trails, digital certificates, and immutable records for every signed document."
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
    answer: "Every document signed on AgencyFlow comes with a comprehensive audit trail detailing IP addresses, timestamps, email verification, and cryptographic hashes to provide strong non-repudiation evidence."
  },
  {
    question: "Can I upload my existing PDF contracts?",
    answer: "Yes, you can upload any standard PDF document and use our Builder to drag-and-drop signature blocks, date fields, and text inputs exactly where you need them."
  },
  {
    question: "What is your policy on illegal deals or fraudulent use?",
    answer: "We maintain a strict Acceptable Use Policy. AgencyFlow provides software as a service and is not a party to any agreement. If we detect that the platform is being used for illegal, fraudulent, or abusive purposes, we reserve the right to immediately suspend or terminate the offending accounts."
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
          <div style={{ 
            display: 'inline-flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            width: '48px', 
            height: '48px', 
            borderRadius: '12px', 
            background: 'rgba(59, 158, 255, 0.1)', 
            color: 'var(--accent-blue)', 
            marginBottom: '16px',
            border: '1px solid rgba(59, 158, 255, 0.2)'
          }}>
            <HelpCircle size={24} />
          </div>
          <h1 className="display-xl" style={{ fontSize: 'clamp(32px, 5vw, 48px)', marginBottom: '16px' }}>Frequently Asked Questions</h1>
          <p className="subtitle mute" style={{ maxWidth: '600px', margin: '0 auto' }}>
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

        <div style={{ marginTop: '64px', textAlign: 'center', padding: '32px', background: 'var(--surface-elevated)', borderRadius: 'var(--rounded-lg)', border: '1px solid var(--hairline)' }}>
          <h3 className="heading-sm mb-sm">Still have questions?</h3>
          <p className="body-sm mute mb-lg">Our support team is ready to help you get the most out of AgencyFlow.</p>
          <button className="button-primary" onClick={() => navigate('/contact')} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            Contact Support <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
