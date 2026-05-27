import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link, useNavigate, useLocation } from 'react-router-dom';
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import Builder from './pages/Builder';
import Signing from './pages/Signing';
import Viewer from './pages/Viewer';
import Join from './pages/Join';
import About from './pages/About';
import Privacy from './pages/Privacy';
import Terms from './pages/Terms';
import { supabase, OWNER_EMAIL } from './lib/supabase';
import { db } from './lib/db';
import { X, Mail, Lock, Eye, EyeOff, AlertCircle, CheckCircle2, Menu, LayoutDashboard, Info, Shield, ScrollText, Tag, CreditCard, User } from 'lucide-react';

function Layout({ children }: { children: React.ReactNode }) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [activePlan, setActivePlan] = useState<string>('Free');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authMessage, setAuthMessage] = useState<string | null>(null);

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const updateActivePlan = async () => {
      try {
        const user = await db.getUser();
        if (user) {
          const plan = await db.getUserPlan(user.id);
          setActivePlan(plan);
        } else {
          setActivePlan(localStorage.getItem('agencyflow_plan') || 'Free');
        }
      } catch (err) {
        console.error(err);
        setActivePlan(localStorage.getItem('agencyflow_plan') || 'Free');
      }
    };

    const handlePlanUpdate = () => {
      updateActivePlan();
    };

    window.addEventListener('plan-updated', handlePlanUpdate);

    if (!supabase) {
      const stored = localStorage.getItem('mock_is_logged_in');
      if (stored === 'true') {
        setIsLoggedIn(true);
        setUserEmail(localStorage.getItem('mock_user_email') || OWNER_EMAIL);
      }
      return () => {
        window.removeEventListener('plan-updated', handlePlanUpdate);
      };
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      const nextLoggedIn = !!session;
      const nextEmail = session?.user?.email || null;
      setIsLoggedIn((prev) => (prev !== nextLoggedIn ? nextLoggedIn : prev));
      setUserEmail((prev) => (prev !== nextEmail ? nextEmail : prev));
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextLoggedIn = !!session;
      const nextEmail = session?.user?.email || null;
      setIsLoggedIn((prev) => (prev !== nextLoggedIn ? nextLoggedIn : prev));
      setUserEmail((prev) => (prev !== nextEmail ? nextEmail : prev));
    });

    return () => {
      subscription.unsubscribe();
      window.removeEventListener('plan-updated', handlePlanUpdate);
    };
  }, []);

  useEffect(() => {
    const updateActivePlan = async () => {
      try {
        const user = await db.getUser();
        if (user) {
          const plan = await db.getUserPlan(user.id);
          setActivePlan(plan);
        } else {
          setActivePlan(localStorage.getItem('agencyflow_plan') || 'Free');
        }
      } catch (err) {
        console.error(err);
        setActivePlan(localStorage.getItem('agencyflow_plan') || 'Free');
      }
    };
    updateActivePlan();
  }, [isLoggedIn, userEmail]);

  // Dynamic SEO Page Title & Description Metadata updates
  useEffect(() => {
    let title = "AgencyFlow | Frictionless Client Onboarding & eSignatures";
    let description = "Seamlessly upload contracts, drag signature tags, and send secure links to clients. White-labeled eSignatures for modern digital agencies.";

    switch (location.pathname) {
      case '/':
        title = "AgencyFlow | Frictionless Client Onboarding & eSignatures";
        description = "Seamlessly upload contracts, drag signature tags, and send secure links to clients. White-labeled eSignatures for modern digital agencies.";
        break;
      case '/dashboard':
        title = "Dashboard | AgencyFlow Secure Workspace";
        description = "Manage your client documents, team rosters, custom branding, and contract completion pipelines in your AgencyFlow workspace.";
        break;
      case '/about':
        title = "About Us | The AgencyFlow Story";
        description = "Designed by agency founders for modern client managers. Discover how we build frictionless onboarding portals.";
        break;
      case '/privacy':
        title = "Privacy & Security Policy | AgencyFlow Trust Center";
        description = "Understand how we protect your document security, encryption keys, and client data sovereignty.";
        break;
      case '/terms':
        title = "Terms of Service | AgencyFlow Agreements";
        description = "Review our legal terms, usage limits, and subscription contract rules.";
        break;
      case '/join':
        title = "Accept Team Invitation | AgencyFlow";
        description = "Complete your profile to accept the invitation and join your agency workspace on AgencyFlow.";
        break;
      default:
        if (location.pathname.startsWith('/builder')) {
          title = "Agreement Builder | AgencyFlow";
          description = "Drag and drop signature, date, and text fields onto your PDF contract to prepare it for your clients.";
        } else if (location.pathname.startsWith('/view')) {
          title = "View Document | AgencyFlow Vault";
          description = "Inspect completed and certified document records, signature audits, and activity histories.";
        } else if (location.pathname.startsWith('/sign')) {
          title = "Sign Document | AgencyFlow Secure Portal";
          description = "Review and legally e-sign your onboarding document. SSL encrypted and fully compliant.";
        }
        break;
    }

    document.title = title;
    
    // Set meta description dynamically
    let metaDesc = document.querySelector('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.setAttribute('name', 'description');
      document.head.appendChild(metaDesc);
    }
    metaDesc.setAttribute('content', description);
  }, [location.pathname]);

  const handleLogout = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    } else {
      localStorage.removeItem('mock_is_logged_in');
      localStorage.removeItem('mock_user_email');
      setIsLoggedIn(false);
      setUserEmail(null);
    }
    navigate('/');
  };

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    setAuthMessage(null);
    try {
      if (!supabase) {
        localStorage.setItem('mock_is_logged_in', 'true');
        setIsLoggedIn(true);
        setUserEmail('google.dev@agencyflow.com');
        setAuthMessage('Logged in with Google successfully! (Mock OAuth)');
        setTimeout(() => {
          setShowAuthModal(false);
          navigate('/dashboard');
        }, 1200);
        return;
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin + '/dashboard'
        }
      });
      if (error) throw error;
    } catch (err: any) {
      console.error('Google Auth error:', err);
      setAuthError(err.message || 'Google authentication failed. Please try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email) {
      setAuthError('Please enter your email address first above, then click Forgot Password.');
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    setAuthMessage(null);
    try {
      if (!supabase) {
        setAuthMessage(`Mock reset link triggered for ${email}! Please check your mock inbox.`);
        return;
      }
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + '/reset-password',
      });
      if (error) throw error;
      setAuthMessage('Password reset email sent! Please check your inbox.');
    } catch (err: any) {
      console.error('Reset password error:', err);
      setAuthError(err.message || 'Failed to send password reset email.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    setAuthMessage(null);

    if (!email || !password) {
      setAuthError('Please fill in all fields');
      setAuthLoading(false);
      return;
    }

    try {
      if (!supabase) {
        // Mock auth
        localStorage.setItem('mock_is_logged_in', 'true');
        localStorage.setItem('mock_user_email', email);
        setIsLoggedIn(true);
        setUserEmail(email);
        setAuthMessage(authMode === 'signup' ? 'Account created successfully! (Mock Auth)' : 'Logged in successfully! (Mock Auth)');
        setTimeout(() => {
          setShowAuthModal(false);
          setEmail('');
          setPassword('');
          navigate('/dashboard');
        }, 1200);
        return;
      }

      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
        });
        if (error) throw error;

        if (data.session) {
          setAuthMessage('Account created and logged in successfully!');
          setTimeout(() => {
            setShowAuthModal(false);
            setEmail('');
            setPassword('');
            navigate('/dashboard');
          }, 1200);
        } else {
          setAuthMessage('Registration successful! Please check your email inbox to confirm your account.');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;

        setAuthMessage('Logged in successfully!');
        setTimeout(() => {
          setShowAuthModal(false);
          setEmail('');
          setPassword('');
          navigate('/dashboard');
        }, 1000);
      }
    } catch (err: any) {
      console.error('Auth error:', err);
      setAuthError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  // Hide nav on signing page
  const isSigningRoute = location.pathname === '/sign';
  // Check if current route is protected (workspace screens)
  const isProtectedRoute = location.pathname === '/dashboard' || location.pathname.startsWith('/builder') || location.pathname.startsWith('/view');

  if (isSigningRoute || (isProtectedRoute && isLoggedIn)) {
    return <main id="app-container" style={{ minHeight: '100vh', background: 'var(--bg)' }}>{children}</main>;
  }

  // Close mobile menu on route change
  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <>
      <nav className="nav-bar">
        <div className="nav-container">
          <div className="nav-left">
            <Link to="/" className="brand-logo" style={{ display: 'flex', alignItems: 'center' }}>
              <img src="/lib/logo.png" alt="AgencyFlow" style={{ height: '120px', width: 'auto', objectFit: 'contain' }} />
            </Link>
          </div>
          <div className="nav-center" id="nav-links">
            <Link to="/#features" className="nav-link">Features</Link>
            <Link to="/#pricing" className="nav-link">Pricing</Link>
            <Link to="/about" className="nav-link">About</Link>
            {isLoggedIn && (
              <>
                <Link to="/dashboard" className="nav-link">Dashboard</Link>
                <Link to="/dashboard?tab=profile" className="nav-link">Profile Settings</Link>
              </>
            )}
          </div>
          <div className="nav-right" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            {!isLoggedIn ? (
              <>
                <button
                  className="nav-link"
                  onClick={() => {
                    setAuthMode('signin');
                    setAuthError(null);
                    setAuthMessage(null);
                    setShowAuthModal(true);
                  }}
                  style={{ background: 'none', border: 'none' }}
                >
                  Sign in
                </button>
                <button
                  className="button-primary"
                  onClick={() => {
                    setAuthMode('signup');
                    setAuthError(null);
                    setAuthMessage(null);
                    setShowAuthModal(true);
                  }}
                >
                  Get started
                </button>
              </>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                {userEmail === OWNER_EMAIL && (
                  <span className="caption font-medium" style={{
                    background: 'rgba(255, 128, 31, 0.08)',
                    color: 'var(--accent-orange)',
                    border: '1px solid rgba(255, 128, 31, 0.2)',
                    padding: '4px 8px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontWeight: 600
                  }}>
                    👑 Owner
                  </span>
                )}
                <span className="caption font-medium" style={{
                  background: activePlan === 'Free' ? 'rgba(255,255,255,0.05)' : activePlan === 'Starter' ? 'rgba(59, 158, 255, 0.1)' : activePlan === 'Agency' ? 'rgba(255, 128, 31, 0.15)' : 'rgba(17, 255, 153, 0.15)',
                  color: activePlan === 'Free' ? 'var(--mute)' : activePlan === 'Starter' ? 'var(--accent-blue)' : activePlan === 'Agency' ? 'var(--accent-orange)' : 'var(--accent-green)',
                  border: `1px solid ${activePlan === 'Free' ? 'var(--hairline)' : activePlan === 'Starter' ? 'rgba(59, 158, 255, 0.25)' : activePlan === 'Agency' ? 'rgba(255, 128, 31, 0.3)' : 'rgba(17, 255, 153, 0.3)'}`,
                  padding: '4px 10px',
                  borderRadius: '99px',
                  fontSize: '11px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px'
                }}>
                  {activePlan} Tier
                </span>
                <Link to="/dashboard?tab=profile" className="caption mute hover-link-profile" style={{ 
                  background: 'var(--surface-elevated)', 
                  padding: '6px 12px', 
                  borderRadius: 'var(--rounded-full)', 
                  border: '1px solid var(--hairline)',
                  textDecoration: 'none',
                  color: 'var(--mute)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.2s',
                  cursor: 'pointer'
                }}>
                  <User size={13} style={{ color: 'var(--mute)' }} /> {userEmail}
                </Link>
                <button className="button-ghost" onClick={handleLogout} style={{ height: '32px', padding: '0 12px', fontSize: '13px' }}>Log out</button>
              </div>
            )}
          </div>

          {/* Hamburger Button (mobile only) */}
          <button
            className="hamburger-btn"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </nav>

      {/* Mobile Drawer */}
      <div className={`mobile-drawer-backdrop ${mobileMenuOpen ? 'open' : ''}`} onClick={closeMobileMenu} />
      <div className={`mobile-drawer ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="mobile-drawer-header">
          <Link to="/" onClick={closeMobileMenu} style={{ display: 'flex', alignItems: 'center' }}>
            <img src="/lib/logo.png" alt="AgencyFlow" style={{ height: '40px', width: 'auto', objectFit: 'contain' }} />
          </Link>
          <button className="hamburger-btn" onClick={closeMobileMenu} style={{ display: 'flex' }}>
            <X size={20} />
          </button>
        </div>

        <div className="mobile-drawer-nav">
          <Link to="/#features" onClick={closeMobileMenu}><Tag size={16} /> Features</Link>
          <Link to="/#pricing" onClick={closeMobileMenu}><CreditCard size={16} /> Pricing</Link>
          <Link to="/about" onClick={closeMobileMenu}><Info size={16} /> About Us</Link>
          {isLoggedIn && (
            <>
              <Link to="/dashboard" onClick={closeMobileMenu}><LayoutDashboard size={16} /> Dashboard</Link>
              <Link to="/dashboard?tab=profile" onClick={closeMobileMenu}><User size={16} /> Profile Settings</Link>
            </>
          )}

          <div className="mobile-drawer-divider" />

          <Link to="/privacy" onClick={closeMobileMenu}><Shield size={16} /> Privacy Policy</Link>
          <Link to="/terms" onClick={closeMobileMenu}><ScrollText size={16} /> Terms of Service</Link>
        </div>

        <div className="mobile-drawer-footer">
          {isLoggedIn ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                <span className="caption font-medium" style={{
                  background: activePlan === 'Free' ? 'rgba(255,255,255,0.05)' : activePlan === 'Starter' ? 'rgba(59, 158, 255, 0.1)' : activePlan === 'Agency' ? 'rgba(255, 128, 31, 0.15)' : 'rgba(17, 255, 153, 0.15)',
                  color: activePlan === 'Free' ? 'var(--mute)' : activePlan === 'Starter' ? 'var(--accent-blue)' : activePlan === 'Agency' ? 'var(--accent-orange)' : 'var(--accent-green)',
                  border: `1px solid ${activePlan === 'Free' ? 'var(--hairline)' : activePlan === 'Starter' ? 'rgba(59, 158, 255, 0.25)' : activePlan === 'Agency' ? 'rgba(255, 128, 31, 0.3)' : 'rgba(17, 255, 153, 0.3)'}`,
                  padding: '4px 10px', borderRadius: '99px', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px'
                }}>
                  {activePlan} Tier
                </span>
              </div>
              <p className="caption mute" style={{ wordBreak: 'break-all', marginBottom: '8px' }}>{userEmail}</p>
              <button className="button-ghost w-full" onClick={() => { handleLogout(); closeMobileMenu(); }} style={{ height: '38px', fontSize: '13px' }}>Log out</button>
            </>
          ) : (
            <>
              <button
                className="button-primary w-full"
                onClick={() => { setAuthMode('signup'); setAuthError(null); setAuthMessage(null); setShowAuthModal(true); closeMobileMenu(); }}
                style={{ height: '40px' }}
              >
                Get Started
              </button>
              <button
                className="button-ghost w-full"
                onClick={() => { setAuthMode('signin'); setAuthError(null); setAuthMessage(null); setShowAuthModal(true); closeMobileMenu(); }}
                style={{ height: '40px' }}
              >
                Sign In
              </button>
            </>
          )}
        </div>
      </div>

      <main id="app-container">
        {isProtectedRoute && !isLoggedIn ? (
          <div className="page-section active" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh', padding: '40px var(--xl)', position: 'relative' }}>
            <div className="glow-red" style={{ top: '10%' }}></div>
            <div className="modal-card" style={{ maxWidth: '440px', padding: '36px', textAlign: 'center', zIndex: 2, background: 'rgba(10, 10, 12, 0.8)', backdropFilter: 'blur(20px)', boxShadow: '0 20px 40px rgba(0,0,0,0.5)' }}>
              <div style={{ background: 'rgba(255,255,255,0.03)', width: '64px', height: '64px', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px', border: '1px solid var(--hairline-strong)' }}>
                <Lock size={28} className="mute" />
              </div>
              <h2 className="heading-md" style={{ marginBottom: '12px' }}>Authentication Required</h2>
              <p className="body-sm mute" style={{ marginBottom: '28px', lineHeight: '1.6' }}>
                To access your client onboarding documents, templates, and signature flows, please sign in or register a new agency account.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <button
                  className="button-primary w-full"
                  onClick={() => {
                    setAuthMode('signin');
                    setAuthError(null);
                    setAuthMessage(null);
                    setShowAuthModal(true);
                  }}
                  style={{ height: '42px' }}
                >
                  Sign In to Dashboard
                </button>
                <button
                  className="button-ghost w-full"
                  onClick={() => {
                    setAuthMode('signup');
                    setAuthError(null);
                    setAuthMessage(null);
                    setShowAuthModal(true);
                  }}
                  style={{ height: '42px' }}
                >
                  Create New Account
                </button>
              </div>
            </div>
          </div>
        ) : (
          children
        )}
      </main>

      <footer className="footer">
        <div className="footer-grid">
          <div>
            <p className="body-sm font-medium mb-md" style={{ color: 'var(--ink)' }}>AgencyFlow</p>
            <p className="caption mute" style={{ lineHeight: '1.6' }}>Frictionless client onboarding infrastructure for modern agencies and freelancers.</p>
          </div>
          <div>
            <p className="body-sm font-medium mb-md" style={{ color: 'var(--ink)' }}>Product</p>
            <Link to="/#features" className="caption mute" style={{ display: 'block', marginBottom: '8px', textDecoration: 'none', color: 'var(--mute)' }}>Features</Link>
            <Link to="/#pricing" className="caption mute" style={{ display: 'block', marginBottom: '8px', textDecoration: 'none', color: 'var(--mute)' }}>Pricing</Link>
            <Link to="/about" className="caption mute" style={{ display: 'block', textDecoration: 'none', color: 'var(--mute)' }}>About Us</Link>
          </div>
          <div>
            <p className="body-sm font-medium mb-md" style={{ color: 'var(--ink)' }}>Legal</p>
            <Link to="/privacy" className="caption mute" style={{ display: 'block', marginBottom: '8px', textDecoration: 'none', color: 'var(--mute)' }}>Privacy Policy</Link>
            <Link to="/terms" className="caption mute" style={{ display: 'block', textDecoration: 'none', color: 'var(--mute)' }}>Terms of Service</Link>
          </div>
        </div>
        <div className="footer-bottom mt-xl" style={{ borderTop: '1px solid var(--divider-soft)', paddingTop: '24px' }}>
          <p className="caption mute">© 2026 AgencyFlow Inc. All rights reserved.</p>
        </div>
      </footer>

      {/* Modern High-End Auth Modal */}
      {showAuthModal && (
        <div className="modal-overlay" style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(16px)', zIndex: 9999 }} onClick={() => setShowAuthModal(false)}>
          <div
            className="modal-card"
            style={{
              maxWidth: '420px',
              padding: '32px',
              position: 'relative',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
              background: 'rgba(10, 10, 12, 0.95)',
              border: '1px solid rgba(255, 255, 255, 0.08)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button */}
            <button
              onClick={() => setShowAuthModal(false)}
              style={{ position: 'absolute', top: '20px', right: '20px', color: 'var(--mute)', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--hairline)' }}
              className="button-ghost"
            >
              <X size={16} />
            </button>

            {/* Modal Header */}
            <div style={{ marginBottom: '24px' }}>
              <img src="/lib/logo.png" alt="AgencyFlow Logo" style={{ height: '44px', width: 'auto', objectFit: 'contain', marginBottom: '16px' }} />
              <h3 className="heading-md" style={{ fontSize: '24px', letterSpacing: '-0.5px' }}>
                {authMode === 'signin' ? 'Welcome Back' : 'Create an Account'}
              </h3>
              <p className="caption mute mt-xs">
                {authMode === 'signin' ? 'Sign in to manage your documents and onboarding workflows.' : 'Get started with a free agency account.'}
              </p>
            </div>

            {/* Notifications */}
            {authError && (
              <div style={{ display: 'flex', gap: '8px', background: 'rgba(255, 32, 71, 0.08)', border: '1px solid rgba(255, 32, 71, 0.2)', padding: '10px 14px', borderRadius: '8px', marginBottom: '16px', color: 'var(--accent-red)' }} className="caption">
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{authError}</span>
              </div>
            )}
            {authMessage && (
              <div style={{ display: 'flex', gap: '8px', background: 'rgba(17, 255, 153, 0.08)', border: '1px solid rgba(17, 255, 153, 0.2)', padding: '10px 14px', borderRadius: '8px', marginBottom: '16px', color: 'var(--accent-green)' }} className="caption">
                <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{authMessage}</span>
              </div>
            )}

            {/* Google OAuth Option */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={authLoading}
              className="button-outline w-full"
              style={{
                height: '42px',
                marginBottom: '20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                background: 'rgba(255,255,255,0.02)',
                borderColor: 'var(--hairline-strong)',
                fontSize: '13px'
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ marginRight: '4px' }}>
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335" />
              </svg>
              Continue with Google
            </button>

            {/* Separator Divider */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
              <div style={{ flex: 1, height: '1px', background: 'var(--hairline)' }}></div>
              <span className="caption mute" style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>or email address</span>
              <div style={{ flex: 1, height: '1px', background: 'var(--hairline)' }}></div>
            </div>

            {/* Form */}
            <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label className="caption mute font-medium" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Mail size={12} /> Email Address
                </label>
                <input
                  type="email"
                  className="text-input"
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={authLoading}
                  required
                  style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)' }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label className="caption mute font-medium" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Lock size={12} /> Password
                  </label>
                  {authMode === 'signin' && (
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      style={{ background: 'none', border: 'none', color: 'var(--mute)', cursor: 'pointer', padding: 0, textDecoration: 'underline' }}
                      className="caption font-medium"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="text-input"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={authLoading}
                    required
                    style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', paddingRight: '40px' }}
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
                disabled={authLoading}
                style={{ height: '42px', marginTop: '8px', gap: '8px' }}
              >
                {authLoading ? 'Please wait...' : authMode === 'signin' ? 'Sign In' : 'Create Account'}
              </button>
            </form>

            {/* Toggle Sign In / Sign Up */}
            <div style={{ marginTop: '24px', borderTop: '1px solid var(--hairline)', paddingTop: '16px', textAlign: 'center' }}>
              <p className="caption mute">
                {authMode === 'signin' ? (
                  <>
                    New to AgencyFlow?{' '}
                    <button
                      onClick={() => { setAuthMode('signup'); setAuthError(null); setAuthMessage(null); }}
                      style={{ color: 'var(--ink)', textDecoration: 'underline', background: 'none', border: 'none', padding: 0, font: 'inherit', fontWeight: 500 }}
                    >
                      Create an account
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{' '}
                    <button
                      onClick={() => { setAuthMode('signin'); setAuthError(null); setAuthMessage(null); }}
                      style={{ color: 'var(--ink)', textDecoration: 'underline', background: 'none', border: 'none', padding: 0, font: 'inherit', fontWeight: 500 }}
                    >
                      Sign in
                    </button>
                  </>
                )}
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/builder/:id" element={<Builder />} />
          <Route path="/builder" element={<Builder />} />
          <Route path="/sign" element={<Signing />} />
          <Route path="/view/:id" element={<Viewer />} />
          <Route path="/join" element={<Join />} />
          <Route path="/about" element={<About />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

export default App;
