
import { Cookie, ShieldCheck, Settings } from 'lucide-react';

export default function Cookies() {
  return (
    <div className="page-section active" style={{ minHeight: '80vh', padding: 'var(--section) var(--xl)', position: 'relative' }}>
      <div style={{ maxWidth: '800px', margin: '0 auto', position: 'relative', zIndex: 2 }}>
        
        <div style={{ textAlign: 'center', marginBottom: 'var(--xxxl)' }}>
          <div style={{ 
            display: 'inline-flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            width: '48px', 
            height: '48px', 
            borderRadius: '12px', 
            background: 'rgba(255, 255, 255, 0.05)', 
            color: 'var(--ink)', 
            marginBottom: '16px',
            border: '1px solid var(--hairline-strong)'
          }}>
            <Cookie size={24} />
          </div>
          <h1 className="display-xl" style={{ fontSize: 'clamp(32px, 5vw, 48px)', marginBottom: '16px' }}>Cookie Policy</h1>
          <p className="subtitle mute">Last updated: May 30, 2026</p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '32px', color: 'var(--body)', lineHeight: '1.7' }}>
          
          <section>
            <h2 className="heading-md mb-sm" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={20} className="mute" /> Introduction
            </h2>
            <p className="mb-md">
              AgencyFlow ("we", "us", or "our") uses cookies and similar tracking technologies to enhance your experience on our platform, analyze site usage, and assist in our marketing efforts. This Cookie Policy explains what cookies are, how we use them, and your choices regarding their use.
            </p>
          </section>

          <section>
            <h2 className="heading-md mb-sm">What are Cookies?</h2>
            <p className="mb-md">
              Cookies are small text files that are placed on your computer or mobile device when you visit a website. They are widely used to make websites work more efficiently, provide a secure login session, and provide information to the owners of the site.
            </p>
          </section>

          <section>
            <h2 className="heading-md mb-sm">How We Use Cookies</h2>
            <p className="mb-sm">We use different types of cookies for various purposes:</p>
            <ul style={{ listStyleType: 'disc', paddingLeft: '24px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <li>
                <strong style={{ color: 'var(--ink)' }}>Essential/Strictly Necessary Cookies:</strong> 
                <br />These cookies are crucial for the basic functionality of the platform. They include authentication cookies that keep you logged into your dashboard securely and session cookies that remember your actions during a document signing flow.
              </li>
              <li>
                <strong style={{ color: 'var(--ink)' }}>Performance & Analytics Cookies:</strong> 
                <br />We use these cookies to understand how visitors interact with our website. This helps us improve our platform's performance, user interface, and overall user experience.
              </li>
              <li>
                <strong style={{ color: 'var(--ink)' }}>Functional Cookies:</strong> 
                <br />These cookies allow our platform to remember choices you make (such as your active workspace or UI preferences) and provide enhanced, more personal features.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="heading-md mb-sm" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Settings size={20} className="mute" /> Managing Your Cookie Preferences
            </h2>
            <p className="mb-md">
              You have the right to decide whether to accept or reject cookies. You can exercise your cookie rights by setting your preferences in your web browser. Most browsers allow you to block or delete cookies. 
            </p>
            <p className="mb-md">
              Please note that if you choose to reject strictly necessary cookies, you may still use our website, but your access to some functionality and areas of our platform (such as logging into the dashboard or signing a document) will be restricted or broken.
            </p>
          </section>

          <section>
            <h2 className="heading-md mb-sm">Changes to This Policy</h2>
            <p className="mb-md">
              We may update this Cookie Policy from time to time in order to reflect changes to the cookies we use or for other operational, legal, or regulatory reasons. Please revisit this Cookie Policy regularly to stay informed about our use of cookies and related technologies.
            </p>
          </section>

          <div style={{ marginTop: '32px', paddingTop: '32px', borderTop: '1px solid var(--hairline)' }}>
            <p className="caption mute">
              If you have any questions about our use of cookies, please <a href="/contact" style={{ color: 'var(--ink)' }}>contact us</a>.
            </p>
          </div>

        </div>
      </div>
    </div>
  );
}
