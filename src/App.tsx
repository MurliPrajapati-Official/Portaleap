import React, { useState, useEffect, useRef, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Link, useNavigate, useLocation, Navigate } from 'react-router-dom';
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import Builder from './pages/Builder';
import Signing from './pages/Signing';
import Viewer from './pages/Viewer';
import Join from './pages/Join';
import About from './pages/About';
import Privacy from './pages/Privacy';
import Terms from './pages/Terms';
import AcceptableUse from './pages/AcceptableUse';
import TrustCenter from './pages/TrustCenter';
import NotFound from './pages/NotFound';
import Faq from './pages/Faq';
import Contact from './pages/Contact';
import Cookies from './pages/Cookies';
import Features from './pages/Features';
import HowItWorks from './pages/HowItWorks';
import Background from './components/background';
import { db } from './lib/db';
import {
  signInWithGoogle,
  signInWithEmail,
  signUpWithEmail,
  sendPasswordReset,
  logOut,
  subscribeToAuth
} from './lib/firebase';
import { User as FirebaseUser } from 'firebase/auth';
import {
  X,
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Menu,
  LayoutDashboard,
  Shield,
  LogOut
} from 'lucide-react';

/* ========================================
   NAVBAR COMPONENT — Premium Minimal
   ======================================== */

const NAV_ITEMS = [
  { to: '/', label: 'Home' },
  { to: '/features', label: 'Features' },
  { to: '/how-it-works', label: 'How it Works' },
  { to: '/#pricing', label: 'Pricing' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

function NavBar({
  isLoggedIn,
  currentUser,
  location,
  onSignIn,
  onSignUp,
  onSignOut,
  mobileMenuOpen,
  setMobileMenuOpen,
}: {
  isLoggedIn: boolean;
  currentUser: FirebaseUser | null;
  location: ReturnType<typeof useLocation>;
  onSignIn: () => void;
  onSignUp: () => void;
  onSignOut: () => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (v: boolean) => void;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const rafRef = useRef<number | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const handleScroll = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      setScrolled(window.scrollY > 12);
      rafRef.current = null;
    });
  }, []);

  useEffect(() => {
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [handleScroll]);

  // Click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isActive = (to: string) => {
    if (to === '/') return location.pathname === '/';
    if (to.startsWith('/#')) return location.pathname === '/' && location.hash === to.slice(1);
    return location.pathname.startsWith(to);
  };

  const userInitial = (currentUser?.displayName || currentUser?.email || 'U')[0].toUpperCase();

  return (
    <nav className={`nav-bar${scrolled ? ' scrolled' : ''}`}>
      <div className="nav-container">
        <div className="nav-left">
          <Link to="/" className="brand-logo">
            <img src="/lib/logo.png" alt="Portaleap" style={{ maxWidth: '160px', height: '36px', objectFit: 'contain' }} />
          </Link>
        </div>
        <div className="nav-center" id="nav-links">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`nav-link${isActive(item.to) ? ' active' : ''}`}
            >
              {item.label}
            </Link>
          ))}
        </div>
        <div className="nav-right">
          {!isLoggedIn ? (
            <>
              <button className="nav-signin-btn" onClick={onSignIn}>
                Sign in
              </button>
              <button className="nav-cta-btn" onClick={onSignUp}>
                Start Free
              </button>
            </>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }} ref={dropdownRef}>
              <Link to="/dashboard" className="nav-dashboard-btn">
                <LayoutDashboard size={14} /> Dashboard
              </Link>
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    background: 'rgba(255, 255, 255, 0.08)',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    borderRadius: '24px',
                    padding: '4px 10px 4px 4px',
                    cursor: 'pointer',
                    color: '#ffffff',
                    transition: 'all 0.2s ease'
                  }}
                  aria-label="User profile menu"
                >
                  {currentUser?.photoURL ? (
                    <img
                      src={currentUser.photoURL}
                      alt="Avatar"
                      style={{ width: '28px', height: '28px', borderRadius: '50%', objectFit: 'cover' }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '50%',
                        background: 'linear-gradient(135deg, #0052FF, #4318FF)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#fff',
                        fontSize: '12px',
                        fontWeight: 600
                      }}
                    >
                      {userInitial}
                    </div>
                  )}
                  <span
                    style={{
                      fontSize: '13px',
                      fontWeight: 500,
                      maxWidth: '110px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {currentUser?.displayName || currentUser?.email?.split('@')[0] || 'Account'}
                  </span>
                </button>

                {userDropdownOpen && (
                  <div
                    style={{
                      position: 'absolute',
                      right: 0,
                      top: 'calc(100% + 8px)',
                      width: '220px',
                      background: '#12141a',
                      border: '1px solid rgba(255, 255, 255, 0.12)',
                      borderRadius: '12px',
                      padding: '8px',
                      boxShadow: '0 12px 36px rgba(0,0,0,0.5)',
                      zIndex: 1000
                    }}
                  >
                    <div style={{ padding: '8px', borderBottom: '1px solid rgba(255, 255, 255, 0.08)', marginBottom: '6px' }}>
                      <p style={{ margin: 0, fontSize: '13px', fontWeight: 600, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {currentUser?.displayName || 'Signed In'}
                      </p>
                      <p style={{ margin: '2px 0 0', fontSize: '11px', color: 'var(--mute)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {currentUser?.email}
                      </p>
                    </div>
                    <Link
                      to="/dashboard"
                      onClick={() => setUserDropdownOpen(false)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '8px 10px',
                        borderRadius: '6px',
                        color: '#fff',
                        textDecoration: 'none',
                        fontSize: '13px'
                      }}
                    >
                      <LayoutDashboard size={14} /> Dashboard
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setUserDropdownOpen(false);
                        onSignOut();
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        width: '100%',
                        padding: '8px 10px',
                        borderRadius: '6px',
                        background: 'none',
                        border: 'none',
                        color: '#ff4d4f',
                        fontSize: '13px',
                        cursor: 'pointer',
                        textAlign: 'left'
                      }}
                    >
                      <LogOut size={14} /> Sign Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Hamburger Button (mobile only) */}
        <button
          className="hamburger-btn"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label="Toggle menu"
        >
          {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
    </nav>
  );
}

function Layout({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [activePlan, setActivePlan] = useState<string>('Free');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup' | 'forgot_password'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  const navigate = useNavigate();
  const location = useLocation();

  const isSigningRoute = location.pathname === '/sign';
  const isViewerRoute = location.pathname.startsWith('/view');
  const isProtectedRoute = location.pathname === '/dashboard' || location.pathname.startsWith('/builder');

  const openSignInModal = () => {
    setAuthMode('signin');
    setAuthError(null);
    setAuthMessage(null);
    setShowAuthModal(true);
  };

  const openSignUpModal = () => {
    setAuthMode('signup');
    setAuthError(null);
    setAuthMessage(null);
    setShowAuthModal(true);
  };

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = subscribeToAuth((user) => {
      setCurrentUser(user);
      setIsLoggedIn(!!user);
      setUserEmail(user?.email || null);
      setIsInitializing(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const updateActivePlan = async () => {
      try {
        const user = await db.getUser();
        if (user) {
          const plan = await db.getUserPlan(user.id);
          setActivePlan(plan);
        } else {
          setActivePlan(localStorage.getItem('portaleap_plan') || 'Free');
        }
      } catch (err) {
        console.error(err);
        setActivePlan(localStorage.getItem('portaleap_plan') || 'Free');
      }
    };

    const handlePlanUpdate = () => {
      updateActivePlan();
    };

    window.addEventListener('plan-updated', handlePlanUpdate);
    updateActivePlan();

    return () => {
      window.removeEventListener('plan-updated', handlePlanUpdate);
    };
  }, [isLoggedIn]);

  // Page title & meta descriptions
  useEffect(() => {
    const pageTitles: Record<string, string> = {
      '/': 'Portaleap - The Operating System for Client Work',
      '/dashboard': 'Dashboard | Portaleap',
      '/builder': 'Document Builder | Portaleap',
      '/features': 'Features & Capabilities | Portaleap',
      '/how-it-works': 'How It Works - 3 Step Workflow | Portaleap',
      '/about': 'About Us - Our Mission & Vision | Portaleap',
      '/contact': 'Contact Us & Support | Portaleap',
      '/faq': 'Frequently Asked Questions | Portaleap',
      '/legal/terms-of-service': 'Terms of Service | Portaleap',
      '/legal/privacy-policy': 'Privacy Policy | Portaleap',
      '/legal/acceptable-use-policy': 'Acceptable Use Policy | Portaleap',
      '/legal/trust-center': 'Trust Center & Security | Portaleap',
      '/cookies': 'Cookie Policy | Portaleap',
    };

    const title = pageTitles[location.pathname] || 'Portaleap - Client Work Operating System';
    document.title = title;
  }, [location.pathname]);

  // Automatic Modal Trigger for Auth Routes & Protected Routes
  useEffect(() => {
    if (location.pathname === '/login' || location.pathname === '/signin') {
      openSignInModal();
    } else if (location.pathname === '/signup' || location.pathname === '/register') {
      openSignUpModal();
    } else if (isProtectedRoute && !isLoggedIn && !isInitializing) {
      openSignInModal();
    }
  }, [location.pathname, isLoggedIn, isInitializing, isProtectedRoute]);

  const handleLogout = async () => {
    try {
      await logOut();
    } catch (e) {
      console.error('Logout error:', e);
    }
    setIsLoggedIn(false);
    setCurrentUser(null);
    setUserEmail(null);
    localStorage.removeItem('portaleap_user');
    localStorage.removeItem('portaleap_auth_token');
    navigate('/');
  };

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    setAuthMessage(null);
    try {
      const user = await signInWithGoogle();
      if (user) {
        setCurrentUser(user);
        setIsLoggedIn(true);
        setUserEmail(user.email);
        setShowAuthModal(false);
        navigate('/dashboard');
      }
    } catch (err: any) {
      if (err.code === 'auth/popup-closed-by-user') {
        // User closed popup; silent
      } else {
        setAuthError(err.message || 'Google sign-in failed. Please ensure Google provider is enabled in Firebase Console.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    setAuthMessage(null);

    if (authMode === 'forgot_password') {
      if (!email) {
        setAuthError('Please enter your email address');
        setAuthLoading(false);
        return;
      }
      try {
        await sendPasswordReset(email);
        setAuthMessage('Password reset email sent! Please check your inbox.');
      } catch (err: any) {
        setAuthError(err.message || 'Failed to send password reset email.');
      } finally {
        setAuthLoading(false);
      }
      return;
    }

    if (!email || !password) {
      setAuthError('Please fill in all fields');
      setAuthLoading(false);
      return;
    }

    try {
      if (authMode === 'signup') {
        if (!agreeTerms) {
          setAuthError('Please agree to the Terms of Service and Privacy Policy to create an account.');
          setAuthLoading(false);
          return;
        }
        const user = await signUpWithEmail(email, password, displayName);
        if (user) {
          setCurrentUser(user);
          setIsLoggedIn(true);
          setUserEmail(user.email);
          setShowAuthModal(false);
          navigate('/dashboard');
        }
      } else {
        const user = await signInWithEmail(email, password);
        if (user) {
          setCurrentUser(user);
          setIsLoggedIn(true);
          setUserEmail(user.email);
          setShowAuthModal(false);
          navigate('/dashboard');
        }
      }
    } catch (err: any) {
      let msg = err.message || 'Authentication error';
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password' || err.code === 'auth/user-not-found') {
        msg = 'Invalid email or password.';
      } else if (err.code === 'auth/email-already-in-use') {
        msg = 'This email is already registered. Please sign in instead.';
      } else if (err.code === 'auth/weak-password') {
        msg = 'Password should be at least 6 characters.';
      }
      setAuthError(msg);
    } finally {
      setAuthLoading(false);
    }
  };



  if (isInitializing) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', background: 'var(--bg)' }}>
        <div className="spinner"></div>
      </div>
    );
  }

  if (isSigningRoute || isViewerRoute || (isProtectedRoute && isLoggedIn)) {
    return (
      <main id="app-container" style={{ minHeight: '100vh', background: 'var(--bg)' }}>
        <Background />
        {children}
      </main>
    );
  }

  // Close mobile menu on route change
  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <>
      <Background />
      <NavBar
        isLoggedIn={isLoggedIn}
        currentUser={currentUser}
        location={location}
        onSignIn={openSignInModal}
        onSignUp={openSignUpModal}
        onSignOut={handleLogout}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
      />

      {/* Mobile Drawer */}
      <div className={`mobile-drawer-backdrop ${mobileMenuOpen ? 'open' : ''}`} onClick={closeMobileMenu} />
      <div className={`mobile-drawer ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="mobile-drawer-header">
          <Link to="/" onClick={closeMobileMenu} style={{ display: 'flex', alignItems: 'center' }}>
            <img src="/lib/logo.png" alt="Portaleap" style={{ maxWidth: '140px', height: 'auto', objectFit: 'contain' }} />
          </Link>
          <button className="hamburger-btn" onClick={closeMobileMenu} style={{ display: 'flex' }}>
            <X size={20} />
          </button>
        </div>

        <div className="mobile-drawer-links">
          {NAV_ITEMS.map((item) => (
            <Link key={item.to} to={item.to} onClick={closeMobileMenu}>
              {item.label}
            </Link>
          ))}
          {isLoggedIn && (
            <Link to="/dashboard" onClick={closeMobileMenu} style={{ color: 'var(--primary)' }}>
              <LayoutDashboard size={16} /> Dashboard
            </Link>
          )}
          <div style={{ height: '1px', background: 'var(--hairline)', margin: '8px 0' }} />
          <Link to="/faq" onClick={closeMobileMenu}>FAQ</Link>
          <Link to="/contact" onClick={closeMobileMenu}>Contact Support</Link>
          <Link to="/legal/trust-center" onClick={closeMobileMenu}><Shield size={16} /> Trust Center</Link>
          <Link to="/cookies" onClick={closeMobileMenu}><Shield size={16} /> Cookie Policy</Link>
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
                onClick={() => { openSignUpModal(); closeMobileMenu(); }}
                style={{ height: '40px' }}
              >
                Get Started
              </button>
              <button
                className="button-ghost w-full"
                onClick={() => { openSignInModal(); closeMobileMenu(); }}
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
                  onClick={openSignInModal}
                  style={{ height: '42px' }}
                >
                  Sign In to Dashboard
                </button>
                <button
                  className="button-ghost w-full"
                  onClick={openSignUpModal}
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
            <Link to="/" style={{ display: 'inline-block', marginBottom: '12px' }}>
              <img src="/lib/logo.png" alt="Portaleap" style={{ maxWidth: '130px', height: 'auto', objectFit: 'contain' }} />
            </Link>
            <p className="caption mute" style={{ lineHeight: '1.6', marginBottom: '16px' }}>
              The Operating System for Client Work. Consolidate onboarding, agreements, and deliverables into one professional workspace.
            </p>
            <p className="caption mute" style={{ fontSize: '11px' }}>
              Support: <strong style={{ color: 'var(--ink)' }}>portaleapofficial@gmail.com</strong>
            </p>
          </div>
          <div>
            <p className="body-md font-medium mb-md" style={{ color: 'var(--ink)', fontFamily: 'var(--font-display)', fontSize: '18px' }}>Product</p>
            <Link to="/features" className="caption mute" style={{ display: 'block', marginBottom: '8px', textDecoration: 'none', color: 'var(--mute)', transition: 'color 0.2s ease' }}>Features</Link>
            <Link to="/how-it-works" className="caption mute" style={{ display: 'block', marginBottom: '8px', textDecoration: 'none', color: 'var(--mute)', transition: 'color 0.2s ease' }}>How It Works</Link>
            <Link to="/#pricing" className="caption mute" style={{ display: 'block', marginBottom: '8px', textDecoration: 'none', color: 'var(--mute)', transition: 'color 0.2s ease' }}>Pricing</Link>
            <Link to="/about" className="caption mute" style={{ display: 'block', marginBottom: '8px', textDecoration: 'none', color: 'var(--mute)', transition: 'color 0.2s ease' }}>About Us</Link>
            <Link to="/dashboard" className="caption mute" style={{ display: 'block', textDecoration: 'none', color: 'var(--mute)', transition: 'color 0.2s ease' }}>Dashboard</Link>
          </div>
          <div>
            <p className="body-md font-medium mb-md" style={{ color: 'var(--ink)', fontFamily: 'var(--font-display)', fontSize: '18px' }}>Support</p>
            <Link to="/faq" className="caption mute" style={{ display: 'block', marginBottom: '8px', textDecoration: 'none', color: 'var(--mute)', transition: 'color 0.2s ease' }}>FAQ</Link>
            <Link to="/contact" className="caption mute" style={{ display: 'block', marginBottom: '8px', textDecoration: 'none', color: 'var(--mute)', transition: 'color 0.2s ease' }}>Contact Us</Link>
            <Link to="/legal/trust-center" className="caption mute" style={{ display: 'block', marginBottom: '8px', textDecoration: 'none', color: 'var(--mute)', transition: 'color 0.2s ease' }}>Trust Center</Link>
            <Link to="/contact?subject=abuse" className="caption mute" style={{ display: 'block', textDecoration: 'none', color: 'var(--mute)', transition: 'color 0.2s ease' }}>Report Abuse</Link>
          </div>
          <div>
            <p className="body-md font-medium mb-md" style={{ color: 'var(--ink)', fontFamily: 'var(--font-display)', fontSize: '18px' }}>Legal</p>
            <Link to="/legal/privacy-policy" className="caption mute" style={{ display: 'block', marginBottom: '8px', textDecoration: 'none', color: 'var(--mute)', transition: 'color 0.2s ease' }}>Privacy Policy</Link>
            <Link to="/legal/terms-of-service" className="caption mute" style={{ display: 'block', marginBottom: '8px', textDecoration: 'none', color: 'var(--mute)', transition: 'color 0.2s ease' }}>Terms of Service</Link>
            <Link to="/legal/acceptable-use-policy" className="caption mute" style={{ display: 'block', marginBottom: '8px', textDecoration: 'none', color: 'var(--mute)', transition: 'color 0.2s ease' }}>Acceptable Use</Link>
            <Link to="/cookies" className="caption mute" style={{ display: 'block', textDecoration: 'none', color: 'var(--mute)', transition: 'color 0.2s ease' }}>Cookie Policy</Link>
          </div>
        </div>
        <div className="footer-bottom mt-xl" style={{ borderTop: '1px solid var(--divider-soft)', paddingTop: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <p className="caption mute">© {new Date().getFullYear()} Portaleap Inc. All rights reserved.</p>
          <div style={{ display: 'flex', gap: '16px' }}>
            <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" className="caption mute" style={{ textDecoration: 'none', transition: 'color 0.2s ease' }}>𝕏</a>
            <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" className="caption mute" style={{ textDecoration: 'none', transition: 'color 0.2s ease' }}>LinkedIn</a>
          </div>
        </div>
      </footer>

      {/* Authentication Modal */}
      {showAuthModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowAuthModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            background: 'rgba(0, 0, 0, 0.85)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 9999999
          }}
        >
          <div
            className="modal-card"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '440px',
              position: 'relative',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.8), 0 0 40px rgba(255, 128, 31, 0.1)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              background: '#0d0f14',
              borderRadius: '18px',
              padding: '28px',
              maxHeight: '92vh',
              overflowY: 'auto',
              zIndex: 10000000
            }}
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setShowAuthModal(false)}
              className="modal-close-btn"
              aria-label="Close modal"
              style={{
                position: 'absolute',
                top: '16px',
                right: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '36px',
                height: '36px',
                padding: 0,
                borderRadius: '50%',
                background: 'rgba(255, 255, 255, 0.15)',
                border: '1px solid rgba(255, 255, 255, 0.3)',
                zIndex: 10,
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
            >
              <X size={20} strokeWidth={2.5} style={{ color: '#ffffff', flexShrink: 0 }} />
            </button>

            {/* Modal Header */}
            <div style={{ marginBottom: '20px' }}>
              <img src="/lib/logo.png" alt="Portaleap Logo" style={{ maxWidth: '160px', height: 'auto', objectFit: 'contain', marginBottom: '14px' }} />
              <h3 id="auth-modal-title" className="heading-md" style={{ fontSize: '24px', letterSpacing: '-0.5px' }}>
                {authMode === 'forgot_password' ? 'Reset Password' : authMode === 'signin' ? 'Welcome Back' : 'Create an Account'}
              </h3>
              <p className="caption mute mt-xs">
                {authMode === 'forgot_password' ? 'Enter your email address to receive a password reset link.' : authMode === 'signin' ? 'Sign in to manage your documents and onboarding workflows.' : 'Get started with a free agency account.'}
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

            {/* Google Sign-In Button */}
            {authMode !== 'forgot_password' && (
              <>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={authLoading}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '10px',
                    width: '100%',
                    height: '44px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    background: 'rgba(255, 255, 255, 0.05)',
                    color: '#ffffff',
                    fontSize: '14px',
                    fontWeight: 500,
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    marginBottom: '16px'
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)')}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 10.03 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                    />
                  </svg>
                  Continue with Google
                </button>

                <div style={{ display: 'flex', alignItems: 'center', margin: '0 0 16px', gap: '12px' }}>
                  <div style={{ flex: 1, height: '1px', background: 'rgba(255, 255, 255, 0.1)' }} />
                  <span style={{ fontSize: '11px', color: 'var(--mute)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    or continue with email
                  </span>
                  <div style={{ flex: 1, height: '1px', background: 'rgba(255, 255, 255, 0.1)' }} />
                </div>
              </>
            )}

            {/* Form */}
            <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {authMode === 'signup' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label htmlFor="auth-name" className="caption mute font-medium">
                    Your Name or Agency
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    className="text-input"
                    placeholder="e.g. Alex Rivera"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    disabled={authLoading}
                    style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)' }}
                  />
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label htmlFor="auth-email" className="caption mute font-medium" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Mail size={12} /> Email Address
                </label>
                <input
                  id="auth-email"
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

              {authMode !== 'forgot_password' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label htmlFor="auth-password" className="caption mute font-medium" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Lock size={12} /> Password
                    </label>
                    {authMode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => { setAuthMode('forgot_password'); setAuthError(null); setAuthMessage(null); }}
                        style={{ background: 'none', border: 'none', padding: 0, color: 'var(--ink)', fontSize: '12px', cursor: 'pointer', textDecoration: 'underline' }}
                      >
                        Forgot Password?
                      </button>
                    )}
                  </div>
                  <div style={{ position: 'relative' }}>
                    <input
                      id="auth-password"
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
                  {authMode === 'signup' && (
                    <span className="caption mute" style={{ fontSize: '11px', marginTop: '4px' }}>
                      Must be at least 6 characters.
                    </span>
                  )}
                </div>
              )}

              {authMode === 'signup' && (
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', marginTop: '4px' }}>
                  <input
                    type="checkbox"
                    id="agreeTerms"
                    checked={agreeTerms}
                    onChange={(e) => setAgreeTerms(e.target.checked)}
                    disabled={authLoading}
                    style={{ cursor: 'pointer', marginTop: '3px' }}
                  />
                  <label htmlFor="agreeTerms" className="caption mute" style={{ cursor: 'pointer', lineHeight: '1.4' }}>
                    I agree to the <Link to="/legal/terms-of-service" onClick={() => setShowAuthModal(false)} style={{ color: 'var(--ink)' }}>Terms of Service</Link>, <Link to="/legal/privacy-policy" onClick={() => setShowAuthModal(false)} style={{ color: 'var(--ink)' }}>Privacy Policy</Link>, and <Link to="/legal/acceptable-use-policy" onClick={() => setShowAuthModal(false)} style={{ color: 'var(--ink)' }}>Acceptable Use Policy</Link>.
                  </label>
                </div>
              )}

              <button
                type="submit"
                className="button-primary w-full"
                disabled={authLoading}
                style={{ height: '42px', marginTop: '8px', gap: '8px' }}
              >
                {authLoading ? 'Please wait...' : authMode === 'forgot_password' ? 'Send Reset Link' : authMode === 'signin' ? 'Sign In' : 'Create Account'}
              </button>
            </form>

            {/* Toggle Sign In / Sign Up */}
            <div style={{ marginTop: '20px', borderTop: '1px solid var(--hairline)', paddingTop: '16px', textAlign: 'center' }}>
              <p className="caption mute">
                {authMode === 'signin' ? (
                  <>
                    New to Portaleap?{' '}
                    <button
                      type="button"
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
                      type="button"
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
          <Route path="/features" element={<Features />} />
          <Route path="/how-it-works" element={<HowItWorks />} />

          {/* Legal routes */}
          <Route path="/legal/terms-of-service" element={<Terms />} />
          <Route path="/legal/privacy-policy" element={<Privacy />} />
          <Route path="/legal/acceptable-use-policy" element={<AcceptableUse />} />
          <Route path="/legal/trust-center" element={<TrustCenter />} />

          {/* Auth routes */}
          <Route path="/login" element={<Home />} />
          <Route path="/signin" element={<Home />} />
          <Route path="/signup" element={<Home />} />
          <Route path="/register" element={<Home />} />

          {/* Legacy route redirects */}
          <Route path="/terms" element={<Navigate to="/legal/terms-of-service" replace />} />
          <Route path="/privacy" element={<Navigate to="/legal/privacy-policy" replace />} />

          <Route path="/faq" element={<Faq />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/cookies" element={<Cookies />} />
          <Route path="/404" element={<NotFound />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

export default App;
