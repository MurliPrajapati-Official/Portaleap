import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import FaqSection, { FaqSectionData } from '../components/ui/habit-faq-scroller';

const faqData: FaqSectionData = {
  mainTitle: "Frequently Asked Questions",
  mainSubtitle: "Everything you need to know about legally binding eSignatures, client portals, white-labeling, and billing.",
  rows: [
    {
      id: 'row1',
      speed: '55s',
      direction: 'left',
      faqItems: [
        {
          id: 'q1',
          tag: 'LEGAL VALIDITY',
          question: 'Are signatures on Portaleap legally binding?',
          answer: 'Yes. Portaleap complies with major eSignature laws including the ESIGN Act (U.S.) and eIDAS (EU). We provide secure audit trails, digital certificates, and immutable records for every signed document.'
        },
        {
          id: 'q2',
          tag: 'CLIENT EXPERIENCE',
          question: 'Do my clients need an account to sign?',
          answer: 'No, your clients do not need to create an account or download any app. They receive a secure, one-time link via email that allows them to sign instantly on any device.'
        },
        {
          id: 'q3',
          tag: 'SECURITY',
          question: 'How secure is my data on Portaleap?',
          answer: 'All documents are stored in private encrypted storage buckets with signed URLs. We use SSL/TLS encryption for all data in transit, and every signature event is logged with IP addresses, timestamps, and cryptographic hashes.'
        }
      ]
    },
    {
      id: 'row2',
      speed: '45s',
      direction: 'right',
      faqItems: [
        {
          id: 'q4',
          tag: 'WHITE-LABELING',
          question: 'Can I use my own domain and branding?',
          answer: 'Absolute white-labeling! Starter and Agency plans include custom agency logos, support email headers, and customized document header previews for signees.'
        },
        {
          id: 'q5',
          tag: 'AUDIT & DISPUTES',
          question: 'What happens if a client disputes a contract?',
          answer: 'Every document signed on Portaleap comes with a comprehensive audit trail detailing IP addresses, timestamps, email verification, and cryptographic hashes to provide strong non-repudiation evidence.'
        },
        {
          id: 'q6',
          tag: 'PDF BUILDER',
          question: 'Can I upload my existing PDF contracts?',
          answer: 'Yes, you can upload any standard PDF document and use our Builder to drag-and-drop signature blocks, date fields, and text inputs exactly where you need them.'
        }
      ]
    },
    {
      id: 'row3',
      speed: '60s',
      direction: 'left',
      faqItems: [
        {
          id: 'q7',
          tag: 'BILLING & PLANS',
          question: 'Can I cancel or change my plan anytime?',
          answer: 'Yes. You can upgrade, downgrade, or cancel your subscription at any time from your dashboard settings. No hidden cancellation fees or long-term lock-ins.'
        },
        {
          id: 'q8',
          tag: 'COMPLIANCE',
          question: 'What is your policy on fraudulent use?',
          answer: 'We maintain a strict Acceptable Use Policy. If we detect that the platform is being used for illegal, fraudulent, or abusive purposes, we reserve the right to immediately suspend offending accounts.'
        },
        {
          id: 'q9',
          tag: 'INTEGRATIONS',
          question: 'Do you integrate with other tools?',
          answer: 'Portaleap is designed to be your all-in-one portal. We support PDF uploads, instant email links, WhatsApp/Slack sharing links, and webhooks.'
        }
      ]
    }
  ]
};

export default function Faq() {
  const navigate = useNavigate();

  return (
    <div className="page-section active" style={{ minHeight: '80vh', padding: 'var(--section) 0', position: 'relative', overflow: 'hidden' }}>
      <div className="glow-blue" />
      
      <div style={{ maxWidth: '100%', margin: '0 auto', position: 'relative', zIndex: 2 }}>
        <FaqSection data={faqData} />

        <div style={{ maxWidth: '900px', margin: '48px auto 0', textAlign: 'center', padding: '40px 32px', background: 'var(--surface-card)', borderRadius: 'var(--rounded-lg)', border: '1px solid var(--hairline-strong)', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: '-80px', right: '-80px', width: '200px', height: '200px', background: 'radial-gradient(circle, rgba(59, 158, 255, 0.08) 0%, transparent 70%)', pointerEvents: 'none' }} />
          <div style={{ position: 'relative', zIndex: 2 }}>
            <h3 className="heading-sm mb-sm" style={{ color: 'var(--ink)' }}>Still have questions?</h3>
            <p className="body-sm mute mb-lg" style={{ maxWidth: '400px', margin: '0 auto 24px', color: 'var(--mute)' }}>Our support team typically responds within 24 hours.</p>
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
