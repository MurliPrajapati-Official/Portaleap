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
import { supabase } from './lib/supabase';
import { db } from './lib/db';
import { X, Mail, Lock, Eye, EyeOff, AlertCircle, CheckCircle2, Menu, LayoutDashboard, Info, Shield, ScrollText, CreditCard, Sparkles, Layers, MessageSquare, Home as HomeIcon } from 'lucide-react';
import { UserButton, useUser, useClerk } from '@clerk/clerk-react';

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
  location,
  onSignIn,
  onSignUp,
  mobileMenuOpen,
  setMobileMenuOpen,
}: {
  isLoggedIn: boolean;
  location: ReturnType<typeof useLocation>;
  onSignIn: () => void;
  onSignUp: () => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (v: boolean) => void;
}) {
  const [scrolled, setScrolled] = useState(false);
  const rafRef = useRef<number | null>(null);
  const clerk = useClerk();
  const { isSignedIn: isClerkSignedIn } = useUser();
  const effectiveLoggedIn = isLoggedIn || !!isClerkSignedIn;

  const handleSignInClick = () => {
    if (clerk && typeof clerk.openSignIn === 'function') {
      clerk.openSignIn();
    } else {
      onSignIn();
    }
  };

  const handleSignUpClick = () => {
    if (clerk && typeof clerk.openSignUp === 'function') {
      clerk.openSignUp();
    } else {
      onSignUp();
    }
  };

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

  const isActive = (to: string) => {
    if (to === '/') return location.pathname === '/';
    if (to.startsWith('/#')) return location.pathname === '/' && location.hash === to.slice(1);
    return location.pathname.startsWith(to);
  };

  return (
    <nav className={`nav-bar${scrolled ? ' scrolled' : ''}`}>
      <div className="nav-container">
        <div className="nav-left">
          <Link to="/" className="brand-logo">
            <img src="/lib/logo.png" alt="Portaleap" style={{ maxWidth: '120px', height: '26px', objectFit: 'contain' }} />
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
          {!effectiveLoggedIn ? (
            <>
              <button className="nav-signin-btn" onClick={handleSignInClick}>
                Sign in
              </button>
              <button className="nav-cta-btn" onClick={handleSignUpClick}>
                Start Free
              </button>
            </>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Link to="/dashboard" className="nav-dashboard-btn">
                <LayoutDashboard size={14} /> Dashboard
              </Link>
              <UserButton afterSignOutUrl="/" />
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
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [activePlan, setActivePlan] = useState<string>('Free');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup' | 'forgot_password'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  const clerk = useClerk();
  const { user: clerkUser, isSignedIn: isClerkSignedIn } = useUser();
  const effectiveLoggedIn = isLoggedIn || !!isClerkSignedIn;
  const effectiveUserEmail = clerkUser?.primaryEmailAddress?.emailAddress || userEmail || null;

  const navigate = useNavigate();
  const location = useLocation();

  const openSignInModal = () => {
    if (clerk && typeof clerk.openSignIn === 'function') {
      clerk.openSignIn();
    } else {
      setAuthMode('signin');
      setAuthError(null);
      setAuthMessage(null);
      setShowAuthModal(true);
    }
  };

  const openSignUpModal = () => {
    if (clerk && typeof clerk.openSignUp === 'function') {
      clerk.openSignUp();
    } else {
      setAuthMode('signup');
      setAuthError(null);
      setAuthMessage(null);
      setShowAuthModal(true);
    }
  };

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

    supabase.auth.getSession().then(({ data: { session } }) => {
      const nextLoggedIn = !!session;
      const nextEmail = session?.user?.email || null;
      setIsLoggedIn((prev) => (prev !== nextLoggedIn ? nextLoggedIn : prev));
      setUserEmail((prev) => (prev !== nextEmail ? nextEmail : prev));
      setIsInitializing(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        localStorage.setItem('portaleap_force_password_change', 'true');
      }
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
    const hash = window.location.hash;
    if (hash.includes('error_code=otp_expired')) {
      setAuthError('Your reset link has expired or was already used. Please request a new one.');
      setShowAuthModal(true);
      setAuthMode('forgot_password');
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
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
    updateActivePlan();
  }, [effectiveLoggedIn, effectiveUserEmail]);

  useEffect(() => {
    // Clean up any stale ban/unauthorized flags to ensure the owner can access their account.
    localStorage.removeItem('af_unauthorized_owner');
  }, []);

  useEffect(() => {
    if (showAuthModal) {
      window.document.body.style.overflow = 'hidden';
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setShowAuthModal(false);
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        window.document.body.style.overflow = '';
      };
    }
  }, [showAuthModal]);

  useEffect(() => {
    if (mobileMenuOpen) {
      window.document.body.style.overflow = 'hidden';
    } else {
      window.document.body.style.overflow = '';
    }
    return () => {
      window.document.body.style.overflow = '';
    }
  }, [mobileMenuOpen]);

  // Dynamic SEO Page Title & Description Metadata updates
  useEffect(() => {
    let title = "Portaleap — The Operating System For Client Work";
    let description = "Stop using 5 tools to manage 1 client. Onboard clients, collect information, sign agreements, track progress, and manage everything from one secure portal.";

    switch (location.pathname) {
      case '/':
        title = "Portaleap — The Operating System For Client Work";
        description = "Stop using 5 tools to manage 1 client. Onboard clients, collect information, sign agreements, track progress, and manage everything from one secure portal.";
        break;
      case '/features':
        title = "Features — Portaleap Platform";
        description = "Document builder, client portal, eSignature engine, project tracker — everything you need to manage client work in one platform.";
        break;
      case '/how-it-works':
        title = "How It Works — Portaleap";
        description = "Upload a PDF, place signature fields, send a secure link — your client signs in under 60 seconds. No account needed.";
        break;
      case '/dashboard':
        title = "Dashboard | Portaleap Workspace";
        description = "Manage client work, onboarding portals, agreements, and track project progress in your Portaleap workspace.";
        break;
      case '/about':
        title = "About Us | The Portaleap Story";
        description = "Client work shouldn't feel chaotic. Discover why we built the Operating System for Client Work.";
        break;
      case '/legal/privacy-policy':
      case '/privacy':
        title = "Privacy & Security Policy | Portaleap Trust Center";
        description = "Understand how we protect your document security, encryption keys, and client data sovereignty.";
        break;
      case '/legal/terms-of-service':
      case '/terms':
        title = "Terms of Service | Portaleap Agreements";
        description = "Review our legal terms, usage limits, and subscription contract rules.";
        break;
      case '/legal/acceptable-use-policy':
        title = "Acceptable Use Policy | Portaleap";
        description = "Review our guidelines on permitted use, security rules, and prohibited activities.";
        break;
      case '/legal/trust-center':
        title = "Trust Center | Portaleap Security";
        description = "Read about our document encryption, administrative controls, and system compliance disclaimers.";
        break;
      case '/join':
        title = "Accept Team Invitation | Portaleap";
        description = "Complete your profile to accept the invitation and join your agency workspace on Portaleap.";
        break;
      default:
        if (location.pathname.startsWith('/builder')) {
          title = "Agreement Builder | Portaleap";
          description = "Drag and drop signature, date, and text fields onto your PDF contract to prepare it for your clients.";
        } else if (location.pathname.startsWith('/view')) {
          title = "View Document | Portaleap Vault";
          description = "Inspect completed and certified document records, signature audits, and activity histories.";
        } else if (location.pathname.startsWith('/sign')) {
          title = "Sign Document | Portaleap Secure Portal";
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
    if (clerk && typeof clerk.signOut === 'function') {
      await clerk.signOut();
    }
    if (supabase) {
      await supabase.auth.signOut();
    }
    setIsLoggedIn(false);
    setUserEmail(null);
    navigate('/');
  };


  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    setAuthMessage(null);

    if (authMode !== 'forgot_password' && (!email || !password)) {
      setAuthError('Please fill in all fields');
      setAuthLoading(false);
      return;
    }

    if (authMode === 'forgot_password' && !email) {
      setAuthError('Please enter your email address');
      setAuthLoading(false);
      return;
    }

    if (authMode === 'signup' && !agreeTerms) {
      setAuthError('You must agree to the Terms of Service and Privacy Policy to continue.');
      setAuthLoading(false);
      return;
    }

    try {
      if (authMode === 'forgot_password') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + '/dashboard',
        });
        if (error) throw error;
        setAuthMessage('Password reset link sent! Please check your email inbox.');
      } else if (authMode === 'signup') {
        const minLength = 8;
        const hasUpper = /[A-Z]/.test(password);
        const hasLower = /[a-z]/.test(password);
        const hasNumber = /[0-9]/.test(password);
        const hasSpecial = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);

        if (password.length < minLength) {
          setAuthError(`Password must be at least ${minLength} characters long.`);
          setAuthLoading(false);
          return;
        }
        if (!hasUpper || !hasLower) {
          setAuthError('Password must contain both uppercase and lowercase letters.');
          setAuthLoading(false);
          return;
        }
        if (!hasNumber) {
          setAuthError('Password must contain at least one number.');
          setAuthLoading(false);
          return;
        }
        if (!hasSpecial) {
          setAuthError('Password must contain at least one special character.');
          setAuthLoading(false);
          return;
        }

        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin + '/dashboard'
          }
        });
        if (error) throw error;

        // Supabase returns an empty identities array when signing up with an existing email
        // to prevent email enumeration by default. We catch this to give a better UX.
        if (data?.user && data.user.identities && data.user.identities.length === 0) {
          setAuthError('This email is already registered. Please sign in or reset your password.');
          setAuthLoading(false);
          return;
        }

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
      let errMsg = err?.message || err?.error_description || 'Authentication failed. Please try again.';
      if (typeof errMsg === 'object') errMsg = JSON.stringify(errMsg);
      if (errMsg === '{}' || errMsg === '[]' || errMsg === '[object Object]') {
        errMsg = 'Authentication failed. Please verify your credentials and try again.';
      }
      setAuthError(errMsg);
    } finally {
      setAuthLoading(false);
    }
  };

  // Hide nav on signing & viewer page
  const isSigningRoute = location.pathname === '/sign';
  const isViewerRoute = location.pathname.startsWith('/view');
  // Check if current route is protected (workspace screens)
  const isProtectedRoute = location.pathname === '/dashboard' || location.pathname.startsWith('/builder');

  if (isInitializing) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', background: 'var(--bg)' }}>
        <div className="spinner"></div>
      </div>
    );
  }

  if (isSigningRoute || isViewerRoute || (isProtectedRoute && effectiveLoggedIn)) {
    return <main id="app-container" style={{ minHeight: '100vh', background: 'var(--bg)' }}>{children}</main>;
  }

  // Close mobile menu on route change
  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <>
      <NavBar
        isLoggedIn={effectiveLoggedIn}
        location={location}
        onSignIn={openSignInModal}
        onSignUp={openSignUpModal}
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

        <div className="mobile-drawer-nav">
          {/* Product */}
          <p className="caption font-semibold" style={{ padding: '12px 20px 4px', color: 'var(--mute)', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Product</p>
          <Link to="/" onClick={closeMobileMenu}><HomeIcon size={16} /> Home</Link>
          <Link to="/features" onClick={closeMobileMenu}><Layers size={16} /> Features</Link>
          <Link to="/how-it-works" onClick={closeMobileMenu}><Sparkles size={16} /> How it Works</Link>
          <Link to="/#pricing" onClick={closeMobileMenu}><CreditCard size={16} /> Pricing</Link>
          {effectiveLoggedIn && (
            <Link to="/dashboard" onClick={closeMobileMenu}><LayoutDashboard size={16} /> Dashboard</Link>
          )}

          <div className="mobile-drawer-divider" />

          {/* Support */}
          <p className="caption font-semibold" style={{ padding: '4px 20px 4px', color: 'var(--mute)', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Support</p>
          <Link to="/contact" onClick={closeMobileMenu}><MessageSquare size={16} /> Contact Us</Link>
          <Link to="/about" onClick={closeMobileMenu}><Info size={16} /> About Us</Link>

          <div className="mobile-drawer-divider" />

          {/* Legal */}
          <p className="caption font-semibold" style={{ padding: '4px 20px 4px', color: 'var(--mute)', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Legal</p>
          <Link to="/legal/privacy-policy" onClick={closeMobileMenu}><Shield size={16} /> Privacy Policy</Link>
          <Link to="/legal/terms-of-service" onClick={closeMobileMenu}><ScrollText size={16} /> Terms of Service</Link>
          <Link to="/legal/acceptable-use-policy" onClick={closeMobileMenu}><AlertCircle size={16} /> Acceptable Use</Link>
          <Link to="/legal/trust-center" onClick={closeMobileMenu}><Shield size={16} /> Trust Center</Link>
          <Link to="/cookies" onClick={closeMobileMenu}><Shield size={16} /> Cookie Policy</Link>
        </div>

        <div className="mobile-drawer-footer">
          {effectiveLoggedIn ? (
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
              <p className="caption mute" style={{ wordBreak: 'break-all', marginBottom: '8px' }}>{effectiveUserEmail}</p>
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
        {isProtectedRoute && !effectiveLoggedIn ? (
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

      {/* Modern High-End Auth Modal */}
      {showAuthModal && (
        <div className="modal-overlay" style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(16px)', zIndex: 9999 }}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-modal-title"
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
            {/* High Contrast Close Button */}
            <button
              type="button"
              onClick={() => setShowAuthModal(false)}
              aria-label="Close authentication modal"
              style={{
                position: 'absolute',
                top: '20px',
                right: '20px',
                color: '#ffffff',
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
            <div style={{ marginBottom: '24px' }}>
              <img src="/lib/logo.png" alt="Portaleap Logo" style={{ maxWidth: '170px', height: 'auto', objectFit: 'contain', marginBottom: '16px' }} />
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



            {/* Form */}
            <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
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
                      Must be 8+ characters with an uppercase, lowercase, number, and special character.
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
            <div style={{ marginTop: '24px', borderTop: '1px solid var(--hairline)', paddingTop: '16px', textAlign: 'center' }}>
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

          {/* Legacy route redirects for backward compatibility */}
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
