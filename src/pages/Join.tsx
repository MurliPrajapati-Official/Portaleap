import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { db } from '../lib/db';
import { supabase } from '../lib/supabase';
import { Mail, Eye, EyeOff, Sparkles, CheckCircle2 } from 'lucide-react';

export default function Join() {
  const [searchParams] = useSearchParams();
  const email = searchParams.get('email') || '';
  const role = searchParams.get('role') || 'Member';
  const workspaceId = searchParams.get('ws') || '';

  const navigate = useNavigate();

  const [currentUser, setCurrentUser] = useState<any>(null);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [alertConfig, setAlertConfig] = useState<{ show: boolean; title: string; message: string; type: 'success' | 'error' | 'warning' | 'info'; onConfirm?: () => void; isConfirm?: boolean } | null>(null);

  const showAlert = (message: string, type: 'success' | 'error' | 'warning' | 'info' = 'info', title: string = 'Notice') => {
    setAlertConfig({ show: true, title, message, type });
  };

  useEffect(() => {
    if (alertConfig && alertConfig.show) {
      document.body.style.overflow = 'hidden';
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setAlertConfig(null);
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        document.body.style.overflow = '';
      };
    }
  }, [alertConfig]);

  useEffect(() => {
    if (!email) {
      setAlertConfig({
        show: true,
        title: "Invalid Link",
        message: "Invalid or missing invitation link.",
        type: "error",
        onConfirm: () => navigate('/')
      });
      return;
    }

    async function checkUser() {
      try {
        const user = await db.getUser();
        setCurrentUser(user);
      } catch (err) {
        console.error("Failed to check user:", err);
      }
    }
    checkUser();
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
      let activeUser = currentUser;

      if (!supabase) {
        // Mock Auth Flow
        // Log in mock user or sign up
        const targetEmail = activeUser ? activeUser.email : email;
        localStorage.setItem('mock_is_logged_in', 'true');
        localStorage.setItem('mock_user_email', targetEmail);
        
        // Calling getUser will auto-create user in mockDb if not exists
        const mockUser = await db.getUser();
        activeUser = mockUser;
      } else {
        // Supabase Flow
        if (activeUser) {
          // Verify password for currently logged-in account
          const { error: signInError } = await supabase.auth.signInWithPassword({
            email: activeUser.email,
            password: password
          });
          if (signInError) {
            throw new Error("Incorrect account password. Please enter the correct password for your currently logged-in account.");
          }
        } else {
          // User is not logged in, attempt to log in as invited email
          const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
            email: email,
            password: password
          });
          
          if (signInError) {
            if (signInError.message.includes('Invalid login credentials') || signInError.message.includes('User not found')) {
              // Sign up new user
              const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
                email: email,
                password: password
              });
              if (signUpError) throw signUpError;
              activeUser = signUpData.user ? { id: signUpData.user.id, email: signUpData.user.email } : null;
            } else {
              throw signInError;
            }
          } else {
            activeUser = signInData.user ? { id: signInData.user.id, email: signInData.user.email } : null;
          }
        }
      }

      if (!activeUser) {
        throw new Error("Unable to resolve authenticated session.");
      }

      // Accept invitation in the workspace members table
      await db.acceptWorkspaceInvite(workspaceId, email, activeUser.email, activeUser.id);

      // Add activity log
      await db.addActivityLog({
        event: `Colleague ${activeUser.email} accepted invitation and joined team workspace as ${role}`,
        type: 'invite',
        workspace_id: workspaceId || undefined
      });

      setSuccessMsg('Invitation accepted successfully! Redirecting...');
      setTimeout(() => {
        navigate('/dashboard');
        window.location.reload();
      }, 1500);

    } catch (err: any) {
      console.error('Join Error:', err);
      setErrorMsg(err.message || 'Failed to accept invitation. Please verify your credentials and try again.');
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
        <div style={{ marginBottom: '24px', textAlign: 'center' }}>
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
          <h2 className="heading-md" style={{ fontSize: '26px', letterSpacing: '-0.5px', marginBottom: '8px' }}>Join Team Workspace</h2>
          <p className="caption mute">Verify credentials to accept invitation and join the workspace roster.</p>
        </div>

        {currentUser && (
          <div style={{
            background: 'rgba(59, 158, 255, 0.06)',
            border: '1px solid rgba(59, 158, 255, 0.15)',
            borderRadius: '8px',
            padding: '10px 14px',
            marginBottom: '16px',
            fontSize: '12px',
            color: 'var(--accent-blue)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <span>👤</span>
            <span>Currently logged in as: <strong>{currentUser.email}</strong></span>
          </div>
        )}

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
            <label className="caption mute font-medium">
              {currentUser ? 'Invited Under Email' : 'Your Email Address'}
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--hairline)', padding: '10px 14px', borderRadius: '8px', color: 'var(--mute)', fontSize: '14px' }}>
              <Mail size={14} />
              <span>{currentUser ? email : email}</span>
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
            <label className="caption mute font-medium">
              {currentUser ? 'Confirm Account Password' : 'Enter Account Password'}
            </label>
            <div style={{ position: 'relative' }}>
              <input 
                type={showPassword ? 'text' : 'password'} 
                className="text-input" 
                placeholder={currentUser ? "Password for logged-in account" : "Enter your password"} 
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
            <span style={{ fontSize: '11px', color: 'var(--mute)' }}>
              {currentUser 
                ? 'Type your password to confirm joining this team.' 
                : 'If you do not have an account, this will create one for you.'}
            </span>
          </div>

          <button 
            type="submit" 
            className="button-primary w-full" 
            disabled={isLoading}
            style={{ height: '42px', marginTop: '8px' }}
          >
            {isLoading ? 'Processing Invitation...' : 'Accept Invitation & Join'}
          </button>
        </form>
      </div>

      {alertConfig && alertConfig.show && (
        <div className="modal-overlay" style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(12px)', zIndex: 99999 }} onClick={() => setAlertConfig(null)}>
          <div
            className="modal-card" 
            role="dialog"
            aria-modal="true"
            aria-labelledby="alert-dialog-title"
            style={{ maxWidth: '400px', padding: '32px', textAlign: 'center', position: 'relative', background: 'rgba(10, 10, 12, 0.95)', border: '1px solid rgba(255, 255, 255, 0.08)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="alert-dialog-title" className="heading-md" style={{ marginBottom: '12px', color: alertConfig.type === 'error' ? 'var(--accent-red)' : alertConfig.type === 'success' ? 'var(--accent-green)' : 'var(--ink)' }}>{alertConfig.title}</h3>
            <p className="body-sm mute" style={{ marginBottom: '24px', lineHeight: '1.6' }}>{alertConfig.message}</p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              {alertConfig.isConfirm && (
                <button className="button-ghost" onClick={() => setAlertConfig(null)} style={{ height: '38px', padding: '0 16px' }}>Cancel</button>
              )}
              <button 
                className="button-primary" 
                onClick={() => {
                  if (alertConfig.onConfirm) alertConfig.onConfirm();
                  setAlertConfig(null);
                }}
                style={{ height: '38px', padding: '0 20px', background: alertConfig.type === 'error' ? 'var(--accent-red)' : undefined, color: alertConfig.type === 'error' ? 'white' : undefined }}
              >
                {alertConfig.isConfirm ? 'Confirm' : 'OK'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
