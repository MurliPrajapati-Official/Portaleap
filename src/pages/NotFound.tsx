import { useNavigate } from 'react-router-dom';
import { Home, ChevronLeft } from 'lucide-react';

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <section className="page-section active" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '80vh', padding: '40px var(--xl)', position: 'relative', overflow: 'hidden' }}>
      {/* Background glowing gradients */}
      <div className="glow-blue" style={{ top: '25%', left: '50%', transform: 'translate(-50%, -50%)', width: '600px', height: '600px', background: 'radial-gradient(circle, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0) 70%)', position: 'absolute', pointerEvents: 'none' }}></div>
      
      <div className="modal-card" style={{ maxWidth: '440px', padding: '48px 40px', textAlign: 'center', zIndex: 2, background: 'rgba(8, 8, 10, 0.85)', backdropFilter: 'blur(20px)', border: '1px solid var(--hairline)', boxShadow: '0 30px 60px rgba(0,0,0,0.6)' }}>
        
        {/* Sleek Alert Icon Container */}
        <div style={{ background: 'rgba(255, 255, 255, 0.02)', width: '64px', height: '64px', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px', border: '1px solid var(--hairline)' }}>
          <span style={{ fontSize: '28px' }}>🔍</span>
        </div>

        {/* Dynamic Headings */}
        <h1 className="heading-md" style={{ marginBottom: '12px', fontSize: '28px', letterSpacing: '-0.5px', color: 'var(--ink)' }}>
          404: Page Not Found
        </h1>
        
        <p className="body-sm mute" style={{ marginBottom: '32px', lineHeight: '1.6', fontSize: '13px' }}>
          The page you are looking for does not exist, has been removed, or has been relocated.
        </p>

        {/* Action Buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <button 
            className="button-primary w-full" 
            onClick={() => navigate('/')}
            style={{ height: '42px', gap: '8px' }}
          >
            <Home size={15} /> Return to Homepage
          </button>
          
          <button 
            className="button-outline w-full" 
            onClick={() => navigate(-1)}
            style={{ height: '42px', gap: '8px' }}
          >
            <ChevronLeft size={15} /> Go Back
          </button>
        </div>
      </div>
    </section>
  );
}
