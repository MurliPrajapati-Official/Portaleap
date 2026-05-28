import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { db } from '../lib/db';
import { supabase } from '../lib/supabase';
import { Mail, Eye, EyeOff, Sparkles, CheckCircle2 } from 'lucide-react';

export default function Join() {
  const [searchParams] = useSearchParams();
  const email = searchParams.get('email') || '';
  const name = searchParams.get('name') || '';
  const role = searchParams.get('role') || 'Member';
  const workspaceId = searchParams.get('ws') || '';

  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!email) {
      alert("Invalid or missing invitation link.");
      navigate('/');
    }
  }, [email, navigate]);

  const handleRegisterJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!password || password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      setIsLoading(false);
      return;
    }

    try {
      if (!supabase) {
        // Mock Auth Flow
        localStorage.setItem('mock_is_logged_in', 'true');
        await db.activateTeamMember(email);

        // Add to activities
        await db.addActivityLog({
          event: `New colleague ${name} (${email}) accepted roster invitation and joined team`,
          type: 'invite',
          workspace_id: workspaceId || undefined
        });

        setSuccessMsg('Account created successfully! Redirecting...');
        setTimeout(() => {
          navigate('/dashboard');
        }, 1200);
        return;
      }

      // Supabase Sign Up Flow
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
      });

      if (error) throw error;

      await db.activateTeamMember(email);

      // Add activity log
      await db.addActivityLog({
        event: `New colleague ${name} (${email}) accepted roster invitation and joined team`,
        type: 'invite',
        workspace_id: workspaceId || undefined
      });

      if (data.session) {
        setSuccessMsg('Invitation accepted! Account set up complete.');
        setTimeout(() => {
          navigate('/dashboard');
        }, 1200);
      } else {
        setSuccessMsg('Account registration successful! Please verify your email inbox to activate.');
      }
    } catch (err: any) {
      console.error('Registration/Join Error:', err);
      setErrorMsg(err.message || 'Failed to complete registration. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section className="page-section active" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '80vh', padding: '40px var(--xl)', position: 'relative' }}>
      {/* Visual background glows */}
      <div className="glow-blue" style={{ top: '15%', width: '500px', height: '500px', pointerEvents: 'none' }}></div>
      
      <div 
        className="modal-card" 
        style={{ 
          maxWidth: '440px', 
          padding: '40px', 
          zIndex: 2, 
          background: 'rgba(10, 10, 12, 0.85)', 
          backdropFilter: 'blur(20px)', 
          border: '1px solid rgba(255, 255, 255, 0.08)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)'
        }}
      >
        <div style={{ marginBottom: '28px', textAlign: 'center' }}>
          <span style={{ 
            background: 'rgba(59, 158, 255, 0.1)', 
            color: 'var(--accent-blue)', 
            border: '1px solid rgba(59, 158, 255, 0.2)', 
            padding: '4px 12px', 
            borderRadius: '99px',
            fontSize: '11px',
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontWeight: 500,
            marginBottom: '16px'
          }}>
            <Sparkles size={10} /> Team Invitation
          </span>
          <h2 className="heading-md" style={{ fontSize: '26px', letterSpacing: '-0.5px', marginBottom: '8px' }}>Join AgencyFlow</h2>
          <p className="caption mute">You have been invited by your administrator to join the team roster.</p>
        </div>

        {errorMsg && (
          <div style={{ background: 'rgba(255, 32, 71, 0.08)', border: '1px solid rgba(255, 32, 71, 0.2)', padding: '10px 14px', borderRadius: '8px', marginBottom: '16px', color: 'var(--accent-red)', display: 'flex', gap: '8px' }} className="caption">
            <span>⚠</span>
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div style={{ background: 'rgba(17, 255, 153, 0.08)', border: '1px solid rgba(17, 255, 153, 0.2)', padding: '10px 14px', borderRadius: '8px', marginBottom: '16px', color: 'var(--accent-green)', display: 'flex', gap: '8px' }} className="caption">
            <CheckCircle2 size={14} style={{ flexShrink: 0, marginTop: '1px' }} />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleRegisterJoin} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label className="caption mute font-medium">Invited Email Address</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--hairline)', padding: '10px 14px', borderRadius: '8px', color: 'var(--mute)', fontSize: '14px' }}>
              <Mail size={14} />
              <span>{email}</span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label className="caption mute font-medium">Full Name</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--hairline)', padding: '10px 14px', borderRadius: '8px', color: 'var(--mute)', fontSize: '14px' }}>
              <span>👤</span>
              <span>{name}</span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label className="caption mute font-medium">Designated Role</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--hairline)', padding: '10px 14px', borderRadius: '8px', color: 'var(--mute)', fontSize: '14px' }}>
              <span>💼</span>
              <span>{role} (Edit & Collaborate)</span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label className="caption mute font-medium">Configure Password</label>
            <div style={{ position: 'relative' }}>
              <input 
                type={showPassword ? 'text' : 'password'} 
                className="text-input" 
                placeholder="Set account password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                required
                style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', paddingRight: '40px', width: '100%' }}
              />
              <button 
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--mute)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button 
            type="submit" 
            className="button-primary w-full" 
            disabled={isLoading}
            style={{ height: '42px', marginTop: '8px' }}
          >
            {isLoading ? 'Setting up Profile...' : 'Complete Profile & Accept Invite'}
          </button>
        </form>
      </div>
    </section>
  );
}
