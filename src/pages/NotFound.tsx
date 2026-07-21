import { useNavigate, Link } from 'react-router-dom';
import { Home, ChevronLeft, Search, Layers, CreditCard } from 'lucide-react';

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <section className="page-section active" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '80vh', padding: '40px var(--xl)', position: 'relative', overflow: 'hidden' }}>
      {/* Background glow */}
      <div className="glow-blue" style={{ top: '25%', left: '50%', transform: 'translate(-50%, -50%)', width: '600px', height: '600px', position: 'absolute', pointerEvents: 'none' }}></div>
      
      <div className="modal-card" style={{ maxWidth: '480px', padding: '56px 40px', textAlign: 'center', zIndex: 2, background: 'rgba(8, 8, 10, 0.85)', backdropFilter: 'blur(20px)', border: '1px solid var(--hairline)', boxShadow: '0 30px 60px rgba(0,0,0,0.6)' }}>
        
        {/* Floating animated icon */}
        <div style={{ background: 'rgba(59, 158, 255, 0.06)', width: '80px', height: '80px', borderRadius: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 28px', border: '1px solid rgba(59, 158, 255, 0.15)', animation: 'float 3s ease-in-out infinite', color: 'var(--accent-blue)' }}>
          <Search size={32} />
        </div>

        {/* Copy with personality */}
        <h1 className="heading-md" style={{ marginBottom: '8px', fontSize: '32px', letterSpacing: '-0.5px', color: 'var(--ink)' }}>
          404
        </h1>
        <p className="body-md font-semibold" style={{ color: 'var(--ink)', marginBottom: '8px' }}>
          This portal doesn't exist... yet.
        </p>
        <p className="body-sm mute" style={{ marginBottom: '36px', lineHeight: '1.65' }}>
          The page you're looking for may have been moved, deleted, or never existed. Let's get you back on track.
        </p>

        {/* Primary actions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '28px' }}>
          <button 
            className="button-primary w-full" 
            onClick={() => navigate('/')}
            style={{ height: '44px', gap: '8px' }}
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

        {/* Suggestion links */}
        <div style={{ borderTop: '1px solid var(--hairline)', paddingTop: '20px' }}>
          <p className="caption mute" style={{ marginBottom: '12px' }}>Maybe you were looking for:</p>
          <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/features" style={{ textDecoration: 'none' }}>
              <span className="button-ghost" style={{ marginBottom: 0, padding: '4px 12px', fontSize: '12px' }}>
                <Layers size={10} style={{ marginRight: '6px' }} /> Features
              </span>
            </Link>
            <Link to="/#pricing" style={{ textDecoration: 'none' }}>
              <span className="button-ghost" style={{ marginBottom: 0, padding: '4px 12px', fontSize: '12px' }}>
                <CreditCard size={10} style={{ marginRight: '6px' }} /> Pricing
              </span>
            </Link>
            <Link to="/dashboard" style={{ textDecoration: 'none' }}>
              <span className="button-ghost" style={{ marginBottom: 0, padding: '4px 12px', fontSize: '12px' }}>
                Dashboard
              </span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
