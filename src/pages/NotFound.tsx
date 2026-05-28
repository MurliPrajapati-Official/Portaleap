import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Home, ChevronLeft } from 'lucide-react';

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <section className="page-section active" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '80vh', padding: '40px var(--xl)', position: 'relative', overflow: 'hidden' }}>
      {/* Background glowing gradients */}
      <div className="glow-red" style={{ top: '25%', left: '50%', transform: 'translate(-50%, -50%)', width: '600px', height: '600px', background: 'radial-gradient(circle, rgba(255,50,75,0.1) 0%, rgba(255,50,75,0) 70%)', position: 'absolute', pointerEvents: 'none' }}></div>
      
      <div className="modal-card" style={{ maxWidth: '540px', padding: '48px 40px', textAlign: 'center', zIndex: 2, background: 'rgba(8, 8, 10, 0.85)', backdropFilter: 'blur(20px)', border: '1px solid rgba(255, 50, 75, 0.15)', boxShadow: '0 30px 60px rgba(0,0,0,0.6)' }}>
        
        {/* Sleek Alert Icon Container */}
        <div style={{ background: 'rgba(255, 50, 75, 0.04)', width: '72px', height: '72px', borderRadius: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 28px', border: '1px solid rgba(255, 50, 75, 0.2)' }}>
          <AlertTriangle size={32} style={{ color: 'var(--accent-red)' }} />
        </div>

        {/* Dynamic Headings */}
        <h1 className="heading-md" style={{ marginBottom: '16px', fontSize: '32px', letterSpacing: '-0.75px', color: 'var(--ink)' }}>
          404: Link Integrity Failure
        </h1>
        
        <p className="body-sm mute" style={{ marginBottom: '36px', lineHeight: '1.6', fontSize: '14px' }}>
          This secure agreement URL is invalid or has been modified. In order to protect document privacy, white-label credentials, and plan constraints, this session has been locked.
        </p>

        {/* Security Warning Panel */}
        <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid var(--hairline)', borderRadius: 'var(--rounded-lg)', padding: '20px 24px', marginBottom: '32px', textAlign: 'left' }}>
          <h4 className="caption font-semibold" style={{ color: 'var(--accent-orange)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Security Advisory
          </h4>
          <p className="caption mute" style={{ lineHeight: '1.5', margin: 0 }}>
            Modifying URL search parameters (such as whitelabel brands, tier details, or client security tokens) will automatically trigger cryptographic signature mismatch locks, rendering the document vault inaccessible.
          </p>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <button 
            className="button-primary w-full" 
            onClick={() => navigate('/')}
            style={{ height: '44px', gap: '8px', background: 'linear-gradient(135deg, #ff801f 0%, #ff5e3a 100%)', border: 'none', color: '#000', fontWeight: 'bold' }}
          >
            <Home size={16} /> Return to Homepage
          </button>
          
          <button 
            className="button-outline w-full" 
            onClick={() => navigate(-1)}
            style={{ height: '44px', gap: '8px' }}
          >
            <ChevronLeft size={16} /> Go Back
          </button>
        </div>
      </div>
    </section>
  );
}
