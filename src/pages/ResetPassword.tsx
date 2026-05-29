import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { db } from '../lib/db';
import { KeyRound, Mail, Eye, EyeOff, AlertCircle, CheckCircle2, ArrowLeft } from 'lucide-react';

export default function ResetPassword() {
  const navigate = useNavigate();
  const [session, setSession] = useState<any>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  // Password reset form states
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);

  // Request new link form states
  const [requestEmail, setRequestEmail] = useState('');
  const [sendingRequest, setSendingRequest] = useState(false);

  // Alert states
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Parse URL hash/search params for errors (e.g. expired link)
  useEffect(() => {
    const hashParams = new URLSearchParams(window.location.hash.substring(1));
    const searchParams = new URLSearchParams(window.location.search);

    const error = hashParams.get('error_description') || 
                  hashParams.get('error') || 
                  searchParams.get('error_description') || 
                  searchParams.get('error');

    if (error) {
      const decodedError = decodeURIComponent(error).replace(/\+/g, ' ');
      setErrorMsg(`Link Verification Failed: ${decodedError}`);
    }
  }, []);

  // Check Supabase session on load
  useEffect(() => {
    if (!supabase) {
      // In mock mode, we simulate an active recovery session
      setSession({ user: { email: localStorage.getItem('mock_user_email') || 'user@example.com' } });
      setCheckingSession(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setCheckingSession(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || session) {
        setSession(session);
      }
      setCheckingSession(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdatingPassword(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    if (newPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      setUpdatingPassword(false);
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      setUpdatingPassword(false);
      return;
    }

    try {
      await db.changePassword(newPassword);
      setSuccessMsg('Your password has been successfully updated! Redirecting to dashboard...');
      
      // Clean up localStorage banned state if any
      localStorage.removeItem('af_unauthorized_owner');

      setTimeout(() => {
        navigate('/dashboard');
        window.location.reload();
      }, 2000);
    } catch (err: any) {
      console.error('Password reset error:', err);
      setErrorMsg(err.message || 'Failed to update password. Please try again.');
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleRequestNewLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingRequest(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!requestEmail) {
      setErrorMsg('Please enter your email address.');
      setSendingRequest(false);
      return;
    }

    try {
      if (!supabase) {
        setSuccessMsg(`Mock password reset link sent to ${requestEmail}!`);
        setSendingRequest(false);
        return;
      }

      const { error } = await supabase.auth.resetPasswordForEmail(requestEmail, {
        redirectTo: window.location.origin + '/reset-password',
      });

      if (error) throw error;
      setSuccessMsg('A new password reset link has been sent to your email address!');
    } catch (err: any) {
      console.error('Request link error:', err);
      setErrorMsg(err.message || 'Failed to send reset link. Please check your email and try again.');
    } finally {
      setSendingRequest(false);
    }
  };

  // If there's an error in URL hash, or no active session, show the request-new-link form
  const shouldShowRequestForm = errorMsg?.includes('Link Verification Failed') || (!checkingSession && !session);

  return (
    <section className="page-section active" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '80vh', padding: '40px var(--xl)', position: 'relative', overflow: 'hidden' }}>
      <div className="glow-blue" style={{ top: '25%', left: '50%', transform: 'translate(-50%, -50%)', width: '600px', height: '600px', pointerEvents: 'none', position: 'absolute' }}></div>

      <div className="modal-card" style={{ maxWidth: '440px', padding: '40px', zIndex: 2, background: 'rgba(10, 10, 12, 0.85)', backdropFilter: 'blur(20px)', border: '1px solid rgba(255, 255, 255, 0.08)', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)' }}>
        
        {/* Header Icon */}
        <div style={{ background: 'rgba(255, 255, 255, 0.02)', width: '64px', height: '64px', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px', border: '1px solid var(--hairline)' }}>
          <KeyRound size={28} style={{ color: 'var(--accent-orange)' }} />
        </div>

        <div style={{ marginBottom: '24px', textAlign: 'center' }}>
          <h2 className="heading-md" style={{ fontSize: '26px', letterSpacing: '-0.5px', marginBottom: '8px' }}>
            {shouldShowRequestForm ? 'Reset Your Password' : 'Enter New Password'}
          </h2>
          <p className="caption mute">
            {shouldShowRequestForm 
              ? 'Request a secure email link to reset your account credentials.' 
              : 'Choose a strong password to secure your agency account.'}
          </p>
        </div>

        {/* Notifications */}
        {errorMsg && (
          <div style={{ display: 'flex', gap: '8px', background: 'rgba(255, 32, 71, 0.08)', border: '1px solid rgba(255, 32, 71, 0.2)', padding: '10px 14px', borderRadius: '8px', marginBottom: '16px', color: 'var(--accent-red)' }} className="caption">
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{errorMsg}</span>
          </div>
        )}
        
        {successMsg && (
          <div style={{ display: 'flex', gap: '8px', background: 'rgba(17, 255, 153, 0.08)', border: '1px solid rgba(17, 255, 153, 0.2)', padding: '10px 14px', borderRadius: '8px', marginBottom: '16px', color: 'var(--accent-green)' }} className="caption">
            <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{successMsg}</span>
          </div>
        )}

        {checkingSession ? (
          <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--mute)' }} className="caption">
            Verifying secure session status...
          </div>
        ) : shouldShowRequestForm ? (
          /* Request New Password Link Form */
          <form onSubmit={handleRequestNewLink} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label className="caption mute font-medium" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Mail size={12} /> Email Address
              </label>
              <input
                type="email"
                className="text-input"
                placeholder="name@company.com"
                value={requestEmail}
                onChange={(e) => setRequestEmail(e.target.value)}
                disabled={sendingRequest}
                required
                style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', width: '100%' }}
              />
            </div>

            <button
              type="submit"
              className="button-primary w-full"
              disabled={sendingRequest}
              style={{ height: '42px', marginTop: '8px' }}
            >
              {sendingRequest ? 'Sending reset link...' : 'Send Password Reset Link'}
            </button>

            <Link to="/" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginTop: '12px', textDecoration: 'none', color: 'var(--mute)', fontSize: '13px' }} className="button-ghost">
              <ArrowLeft size={14} /> Back to Sign In
            </Link>
          </form>
        ) : (
          /* Update Password Form */
          <form onSubmit={handlePasswordReset} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label className="caption mute font-medium">New Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="text-input"
                  placeholder="••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={updatingPassword}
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

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label className="caption mute font-medium">Confirm Password</label>
              <input
                type="password"
                className="text-input"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={updatingPassword}
                required
                style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', width: '100%' }}
              />
            </div>

            <button
              type="submit"
              className="button-primary w-full"
              disabled={updatingPassword}
              style={{ height: '42px', marginTop: '8px' }}
            >
              {updatingPassword ? 'Updating password...' : 'Update Password & Sign In'}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
