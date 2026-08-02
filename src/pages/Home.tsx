import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { CreditCard, Shield, Sparkles, CheckCircle2, X, Lock, Zap, ChevronDown, Users, AlertCircle, ArrowRight, QrCode, Smartphone, ExternalLink } from 'lucide-react';

import { db } from '../lib/db';
import { OWNER_EMAIL, UPI_ID, RAZORPAY_STARTER_LINK } from '../lib/supabase';

export default function Home() {
  const navigate = useNavigate();
  const location = useLocation();
  const [showCheckout, setShowCheckout] = useState(false);
  const [checkoutPlan, setCheckoutPlan] = useState('');
  const [alertConfig, setAlertConfig] = useState<{ show: boolean; title: string; message: string; type: 'success' | 'error' | 'warning' | 'info'; onConfirm?: () => void; isConfirm?: boolean } | null>(null);

  const showAlert = (message: string, type: 'success' | 'error' | 'warning' | 'info' = 'info', title: string = 'Notice') => {
    setAlertConfig({ show: true, title, message, type });
  };


  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutSuccess, setCheckoutSuccess] = useState(false);
  const [checkoutMessage, setCheckoutMessage] = useState('');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(null);


  const [upiTxId, setUpiTxId] = useState('');
  const [upiPayerName, setUpiPayerName] = useState('');
  const [upiMethod, setUpiMethod] = useState<'qr' | 'app' | 'card' | null>(null);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardHolder, setCardHolder] = useState('');

  // Load user and plan state for stateful bypass buttons
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [currentPlan, setCurrentPlan] = useState<string>('Free');
  const [isAnnual, setIsAnnual] = useState(false);

  // Interactive App Dashboard Simulator states
  interface SimField {
    uid: string;
    type: 'sig' | 'date' | 'text';
    label: string;
    x: string;
    y: string;
  }
  const [simActiveTab, setSimActiveTab] = useState<'builder' | 'portal' | 'tracker'>('builder');
  const [simPlacedFields, setSimPlacedFields] = useState<SimField[]>([]);
  const [simPadLines, setSimPadLines] = useState<Array<{ start: { x: number; y: number }; end: { x: number; y: number } }>>([]);
  const [isSimDrawing, setIsSimDrawing] = useState(false);
  const [simLastPoint, setSimLastPoint] = useState<{ x: number; y: number } | null>(null);
  const [simSignedSuccess, setSimSignedSuccess] = useState(false);
  const [draggedFieldUid, setDraggedFieldUid] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const handleTagDragStart = (e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>, uid: string) => {
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const target = e.currentTarget.getBoundingClientRect();
    setDraggedFieldUid(uid);
    setDragOffset({
      x: clientX - target.left,
      y: clientY - target.top
    });
  };

  const handleCanvasDragMove = (e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    if (!draggedFieldUid) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    
    let x = clientX - rect.left - dragOffset.x;
    let y = clientY - rect.top - dragOffset.y;
    
    // Restrict within the PDF page container boundaries
    x = Math.max(8, Math.min(x, rect.width - 120));
    y = Math.max(8, Math.min(y, rect.height - 40));
    
    setSimPlacedFields(prev => prev.map(f => {
      if (f.uid === draggedFieldUid) {
        return { ...f, x: `${x}px`, y: `${y}px` };
      }
      return f;
    }));
  };

  const handleCanvasDragEnd = () => {
    setDraggedFieldUid(null);
  };

  const handleAddSimField = (type: string) => {
    if (simPlacedFields.some(f => f.type === type)) return;

    let baseLeft = 40;
    let baseTop = 168;
    let fieldLabel = 'Signature';
    
    if (type === 'date') {
      baseLeft = 200;
      baseTop = 168;
      fieldLabel = 'Date';
    } else if (type === 'text') {
      baseLeft = 40;
      baseTop = 108;
      fieldLabel = 'Text Input';
    }
    
    const newField: SimField = {
      uid: type + '-' + Date.now(),
      type: type as any,
      label: fieldLabel,
      x: `${baseLeft}px`,
      y: `${baseTop}px`
    };
    setSimPlacedFields(prev => [...prev, newField]);
  };

  const handleRemoveSimField = (uid: string) => {
    setSimPlacedFields(prev => prev.filter(f => f.uid !== uid));
  };

  const handleSimPadStart = (e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    let clientX = 0;
    let clientY = 0;
    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    setIsSimDrawing(true);
    setSimLastPoint({ x, y });
  };

  const handleSimPadMove = (e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    if (!isSimDrawing || !simLastPoint) return;
    const rect = e.currentTarget.getBoundingClientRect();
    let clientX = 0;
    let clientY = 0;
    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    setSimPadLines(prev => [...prev, { start: simLastPoint, end: { x, y } }]);
    setSimLastPoint({ x, y });
  };

  const handleSimPadEnd = () => {
    setIsSimDrawing(false);
    setSimLastPoint(null);
  };

  const handleSimSignSubmit = () => {
    if (simPadLines.length === 0) {
      showAlert("Please draw your signature first!", "warning", "Draw Signature");
      return;
    }
    setSimSignedSuccess(true);
  };

  useEffect(() => {
    db.getUser().then(user => {
      setCurrentUser(user);
      if (user) {
        db.getUserPlan(user.id).then(setCurrentPlan);
      }
    });

    const handlePlanUpdate = () => {
      db.getUser().then(user => {
        if (user) {
          db.getUserPlan(user.id).then(setCurrentPlan);
        }
      });
    };
    window.addEventListener('plan-updated', handlePlanUpdate);
    return () => window.removeEventListener('plan-updated', handlePlanUpdate);
  }, [navigate]);

  useEffect(() => {
    if (showCheckout || (alertConfig && alertConfig.show)) {
      window.document.body.style.overflow = 'hidden';
    } else {
      window.document.body.style.overflow = '';
    }
    
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (alertConfig?.show) {
          setAlertConfig(null);
        } else {
          setShowCheckout(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.document.body.style.overflow = '';
    };
  }, [showCheckout, alertConfig]);

  useEffect(() => {
    if (location.hash) {
      const id = location.hash.replace('#', '');
      const element = document.getElementById(id);
      if (element) {
        const timer = setTimeout(() => {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 150);
        return () => clearTimeout(timer);
      }
    }
  }, [location]);

  const handleSelectPlan = async (plan: string, _price: string) => {
    const user = await db.getUser();
    
    if (!user) {
      showAlert("Please create an account or sign in first to select a plan.", "warning", "Sign In Required");
      navigate('/join');
      return;
    }

    const isOwner = user?.email === OWNER_EMAIL;

    if (plan === 'Free' || isOwner) {
      localStorage.setItem('portaleap_plan', plan);
      if (user) {
        localStorage.setItem('portaleap_plan_' + user.id, plan);
        // Also upgrade default/active workspace subscription
        try {
          const ws = await db.getActiveWorkspace();
          if (ws) {
            const req = await db.submitSubscriptionRequest(ws.id, plan as any, isAnnual ? 'Yearly' : 'Monthly', 'UPI', 'OWNER-BYPASS-' + Date.now());
            await db.approveSubscriptionRequest(req.id);
          }
        } catch (e) {}
      }
      window.dispatchEvent(new Event('plan-updated'));
      navigate('/dashboard');
      if (isOwner && plan !== 'Free') {
        window.dispatchEvent(new Event('plan-updated'));
        showAlert(`Developer Override: Plan updated to "${plan}" instantly without checkout.`, "success", "Developer Bypass");
      }
    } else {
      setCheckoutPlan(plan);
      setShowCheckout(true);
      setCheckoutSuccess(false);
      setCheckoutError(null);
      setCheckoutLoading(false);
      setUpiMethod('card');
      setUpiTxId('');
      setUpiPayerName('');
      setCardNumber('');
      setCardExpiry('');
      setCardCvv('');
      setCardHolder('');
    }
  };


  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutLoading(true);

    try {
      setCheckoutError(null);
      const ws = await db.getActiveWorkspace();
      const wsId = ws?.id || 'default';

      if (upiMethod === 'card') {
        const cleanCard = cardNumber.replace(/\s+/g, '');
        if (!cleanCard || !cardHolder || !cardExpiry || !cardCvv) {
          setCheckoutError("Missing Card Details: Please enter Cardholder Name, Card Number, Expiry, and CVV.");
          setCheckoutLoading(false);
          return;
        }
        if (cleanCard.length < 15) {
          setCheckoutError("Invalid Card Number: Please enter a valid 15 or 16 digit Debit/Credit card number.");
          setCheckoutLoading(false);
          return;
        }
        if (cardCvv.length < 3) {
          setCheckoutError("Invalid CVV: Security code must be 3 or 4 digits.");
          setCheckoutLoading(false);
          return;
        }

        const cardTxId = `CARD-${Date.now().toString().slice(-8)}`;
        await db.submitSubscriptionRequest(wsId, checkoutPlan as any, isAnnual ? 'Yearly' : 'Monthly', 'Card', cardTxId, cardHolder);

        setCheckoutLoading(false);
        setCheckoutSuccess(true);
        setCheckoutMessage(`Card payment authorized! Murli Prajapati (Admin) will verify your card transaction (${cleanCard.slice(-4)}) and activate your ${checkoutPlan} plan. Redirecting...`);
      } else {
        if (!upiTxId || !upiPayerName) {
          setCheckoutError("Missing Fields: Please enter both Transaction ID (UTR) and Payer Name.");
          setCheckoutLoading(false);
          return;
        }

        if (upiTxId.length < 12) {
          setCheckoutError("Invalid Transaction ID: The UTR / Reference Number must be at least 12 characters long.");
          setCheckoutLoading(false);
          return;
        }

        // Submit manual UPI request
        await db.submitSubscriptionRequest(wsId, checkoutPlan as any, isAnnual ? 'Yearly' : 'Monthly', 'UPI', upiTxId, upiPayerName);

        setCheckoutLoading(false);
        setCheckoutSuccess(true);
        setCheckoutMessage(`UPI request submitted! Murli Prajapati (Admin) will verify your transaction ID (UTR) ${upiTxId} and activate your plan. Redirecting...`);
      }

      setTimeout(() => {
        setShowCheckout(false);
        navigate('/dashboard');
      }, 3000);
    } catch (err: any) {
      console.error(err);
      let userMsg = err.message || String(err);
      if (userMsg.includes('user_email') || userMsg.includes('schema') || userMsg.includes('column')) {
        userMsg = "Billing sync warning: Unable to map active workspace email automatically. The admin will verify your payment and activate your plan manually within a few minutes.";
      }
      setCheckoutError(userMsg);
      setCheckoutLoading(false);
    }
  };

  const renderPlanButton = (planName: string, priceStr: string, defaultText: string, isPrimary: boolean = false) => {
    const isOwner = currentUser?.email === OWNER_EMAIL;
    const isCurrent = currentPlan === planName;

    if (isCurrent) {
      return (
        <button
          className="button-outline w-full"
          disabled
          style={{
            height: '40px',
            marginTop: '16px',
            borderColor: 'var(--accent-green)',
            color: 'var(--accent-green)',
            cursor: 'default',
            opacity: 0.8
          }}
        >
          ✓ Current Plan
        </button>
      );
    }

    if (isOwner) {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
          <button
            className={isPrimary ? "button-primary w-full" : "button-outline w-full"}
            onClick={() => handleSelectPlan(planName, priceStr)}
            style={{
              height: '40px',
              marginTop: '16px',
              background: isPrimary ? 'var(--accent-orange)' : undefined,
              color: isPrimary ? 'black' : undefined
            }}
          >
            Activate Plan
          </button>
          <span style={{ display: 'block', fontSize: '10px', color: 'var(--accent-orange)', marginTop: '6px', fontWeight: 600 }}>
            👑 Owner Bypass
          </span>
        </div>
      );
    }

    return (
      <button
        className={isPrimary ? "button-primary w-full" : "button-outline w-full"}
        onClick={() => handleSelectPlan(planName, priceStr)}
        style={{
          height: '40px',
          marginTop: '16px',
          background: isPrimary ? 'var(--accent-orange)' : undefined,
          color: isPrimary ? 'black' : undefined
        }}
      >
        {defaultText}
      </button>
    );
  };
  const [mousePos, setMousePos] = useState({ x: 50, y: 50 });

  const handleHeroMouseMove = (e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setMousePos({ x, y });
  };

  return (
    <section className="page-section active" style={{ position: 'relative' }} onMouseMove={handleHeroMouseMove}>
      <div style={{ position: 'absolute', top: `${mousePos.y}%`, left: `${mousePos.x}%`, transform: 'translate(-50%, -50%)', width: '600px', height: '600px', background: 'radial-gradient(circle, rgba(255, 128, 31, 0.08) 0%, transparent 70%)', filter: 'blur(80px)', zIndex: -1, pointerEvents: 'none', transition: 'top 0.4s ease-out, left 0.4s ease-out' }}></div>
      <div className="hero-stripe" style={{ paddingBottom: '24px', paddingTop: '100px' }}>
        <div className="hero-content" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>

          {/* Announcement Pill */}
          <div className="animate-slide-up" style={{ 
            background: 'rgba(255, 128, 31, 0.1)', 
            border: '1px solid rgba(255, 128, 31, 0.2)', 
            borderRadius: '100px', 
            padding: '4px 12px', 
            fontSize: '12px', 
            color: 'var(--accent-orange)', 
            fontWeight: 500, 
            marginBottom: '40px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px'
          }}>
            <Sparkles size={12} /> New Workflow Automation is Live <ArrowRight size={12} />
          </div>

          <h1 className="display-xxl animate-slide-up delay-1" style={{ fontSize: 'clamp(44px, 7vw, 76px)', lineHeight: 1.05, maxWidth: '700px', margin: '0 auto 30px' }}>
            Stop using <span style={{ background: 'linear-gradient(90deg, #ff801f, #ffc53d)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>5 tools</span><br/>
            to manage<br/>
            <span style={{ background: 'linear-gradient(90deg, #fcfdff, #c1c5c6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>1 client.</span>
          </h1>

          <p className="subtitle animate-slide-up delay-2" style={{ maxWidth: '640px', margin: '0 auto 44px', lineHeight: 1.6, fontSize: '18px', color: 'var(--charcoal)', fontWeight: 500 }}>
            Onboard clients, collect information, sign agreements and manage projects.<br />
            Everything inside one secure workspace.
          </p>

          <div className="hero-actions animate-slide-up delay-3" style={{ marginBottom: '52px', display: 'flex', gap: '16px' }}>
            <button className="button-primary" onClick={() => navigate('/dashboard')} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 24px', height: '48px', fontSize: '15px' }}>
              Start Free — No Credit Card
            </button>
            <button className="button-ghost" onClick={() => navigate('/how-it-works')} style={{ height: '48px', padding: '0 24px', fontSize: '15px' }}>
              See How It Works
            </button>
          </div>
          
          {/* Social Proof */}
          <div className="animate-slide-up delay-4" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', marginBottom: '80px' }}>
            <div style={{ display: 'flex', color: 'var(--accent-orange)', gap: '4px', letterSpacing: '4px', fontSize: '16px' }}>
              ★★★★★
            </div>
            <div style={{ fontSize: '14px', color: 'var(--ash)', fontWeight: 500 }}>
              <strong style={{ color: 'var(--mute)' }}>430</strong> Agencies &nbsp;•&nbsp; <strong style={{ color: 'var(--mute)' }}>17,000</strong> Agreements &nbsp;•&nbsp; <strong style={{ color: 'var(--mute)' }}>₹12Cr</strong> Processed
            </div>
          </div>



          <div className="animate-slide-up delay-5" style={{ fontSize: '11px', color: 'var(--ash)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ color: 'var(--accent-orange)', animation: 'float 2s ease-in-out infinite' }}>▼</span> Interactive Demo
          </div>

        </div>

        {/* Interactive App Dashboard Simulator */}
        <div style={{ maxWidth: '100%', margin: '48px auto 0', position: 'relative', zIndex: 10, overflow: 'hidden' }}>
          {/* Glow behind the simulator */}
          <div style={{ position: 'absolute', inset: '-30px', background: 'radial-gradient(circle, rgba(255, 128, 31, 0.06) 0%, transparent 75%)', filter: 'blur(40px)', zIndex: -1, pointerEvents: 'none' }} />
          
          {/* Simulator Card Container */}
          <div className="browser-mockup" style={{
            background: 'rgba(8, 8, 10, 0.65)',
            backdropFilter: 'blur(20px)',
            border: '1px solid var(--hairline-strong)',
            borderRadius: '16px',
            overflow: 'hidden',
            boxShadow: '0 40px 100px -20px rgba(0,0,0,0.8), 0 0 40px rgba(255, 128, 31, 0.03)'
          }}>
            {/* Mock Browser Header */}
            <div style={{
              background: 'rgba(255,255,255,0.02)',
              padding: '12px 24px',
              borderBottom: '1px solid var(--hairline)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              {/* Window controls */}
              <div style={{ display: 'flex', gap: '8px' }}>
                <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'var(--accent-red)', opacity: 0.8 }} />
                <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'var(--accent-yellow)', opacity: 0.8 }} />
                <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'var(--accent-green)', opacity: 0.8 }} />
              </div>
              {/* Window Title */}
              <div style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid var(--hairline)',
                borderRadius: '6px',
                padding: '4px 64px',
                fontSize: '11px',
                color: 'var(--mute)',
                fontFamily: 'var(--font-sans)',
                letterSpacing: '0.2px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px'
              }}>
                <span style={{ color: 'var(--ink)', fontWeight: 600 }}>Portaleap</span>
                <span style={{ opacity: 0.3 }}>|</span>
                <span>Live Demo</span>
                <span className="blinking-caret" style={{ display: 'inline-block', width: '2px', height: '10px', background: 'var(--accent-orange)' }}></span>
              </div>
              <div style={{ width: '52px' }} /> {/* Spacing spacer */}
            </div>

            {/* Simulator Tab Selectors */}
            <div style={{
              display: 'flex',
              background: 'rgba(255,255,255,0.01)',
              borderBottom: '1px solid var(--hairline)',
              padding: '4px 16px',
              overflowX: 'auto',
              WebkitOverflowScrolling: 'touch',
              scrollbarWidth: 'none',
              msOverflowStyle: 'none',
              gap: '0'
            }}>
              {[
                { id: 'builder', icon: '📝', label: '1. Agreement Builder' },
                { id: 'portal', icon: '✍️', label: '2. Client Portal View' },
                { id: 'tracker', icon: '📊', label: '3. Real-time Workflow Tracker' }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setSimActiveTab(tab.id as any)}
                  style={{
                    padding: '12px 20px',
                    color: simActiveTab === tab.id ? 'var(--ink)' : 'var(--mute)',
                    borderBottom: `2px solid ${simActiveTab === tab.id ? 'var(--accent-orange)' : 'transparent'}`,
                    fontSize: '13px',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)'
                  }}
                >
                  <span>{tab.icon}</span>
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            {/* Simulator Main Display Box */}
            <div style={{ minHeight: '380px', padding: '24px', background: 'rgba(0,0,0,0.1)' }}>
              
              {/* Tab Content: Builder */}
              {simActiveTab === 'builder' && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '20px', animation: 'fadeIn 0.2s ease-out' }}>
                  {/* Left: Draggable Field Drawer */}
                  <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid var(--hairline)', borderRadius: '10px', padding: '16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', textAlign: 'left' }}>
                    <div>
                      <h4 className="caption font-semibold" style={{ color: 'var(--mute)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '14px' }}>
                        Click fields to place
                      </h4>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {[
                          { id: 'sig', label: '🖊️ Signature Block', desc: 'Place anywhere in agreement', color: 'rgba(59, 158, 255, 0.1)', border: 'rgba(59, 158, 255, 0.2)' },
                          { id: 'date', label: '📅 Date Auto-fill', desc: 'Auto-populates current date', color: 'rgba(255, 128, 31, 0.1)', border: 'rgba(255, 128, 31, 0.2)' },
                          { id: 'text', label: '✍️ Client Text Input', desc: 'Custom input field', color: 'rgba(17, 255, 153, 0.1)', border: 'rgba(17, 255, 153, 0.2)' }
                        ].map(field => {
                          const isPlaced = simPlacedFields.some(f => f.type === field.id);
                          return (
                            <button
                              key={field.id}
                              onClick={() => {
                                if (isPlaced) {
                                  const target = simPlacedFields.find(f => f.type === field.id);
                                  if (target) handleRemoveSimField(target.uid);
                                } else {
                                  handleAddSimField(field.id);
                                }
                              }}
                              className="draggable-tag"
                              style={{
                                margin: 0,
                                textAlign: 'left',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '8px',
                                background: isPlaced ? 'rgba(255, 255, 255, 0.05)' : field.color,
                                borderColor: isPlaced ? 'var(--hairline)' : field.border,
                                opacity: isPlaced ? 0.6 : 1,
                                cursor: 'pointer',
                                transition: 'all 0.2s ease',
                                width: '100%',
                                padding: '10px 12px'
                              }}
                            >
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                <span>{field.label}</span>
                                <span style={{ fontSize: '10px', color: 'var(--ash)', fontWeight: 'normal' }}>{field.desc}</span>
                              </div>
                              {isPlaced && <span style={{ fontSize: '10px', color: 'var(--accent-green)', fontWeight: 'bold' }}>Added ✓</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    
                    <div style={{ marginTop: '24px', paddingTop: '16px', borderTop: '1px solid var(--hairline)' }}>
                      <p className="caption mute" style={{ lineHeight: '1.4' }}>
                        💡 Click any smart tag to place it on the contract canvas. You can reset anytime.
                      </p>
                      <button 
                        onClick={() => setSimPlacedFields([])}
                        className="button-outline w-full"
                        style={{ height: '30px', fontSize: '11px', marginTop: '12px', padding: 0 }}
                      >
                        Clear Canvas
                      </button>
                    </div>
                  </div>

                  {/* Right: Mock PDF Canvas */}
                  <div 
                    onMouseMove={handleCanvasDragMove}
                    onMouseUp={handleCanvasDragEnd}
                    onMouseLeave={handleCanvasDragEnd}
                    onTouchMove={handleCanvasDragMove}
                    onTouchEnd={handleCanvasDragEnd}
                    style={{
                      background: '#fafafa',
                      borderRadius: '10px',
                      border: '1px solid var(--hairline-strong)',
                      padding: '24px',
                      color: '#1a1a1a',
                      position: 'relative',
                      minHeight: '350px',
                      boxShadow: 'inset 0 0 20px rgba(0,0,0,0.05)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      overflow: 'hidden'
                    }}
                  >
                    {/* Mock contract header */}
                    <div style={{ textAlign: 'left' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid #e0e0e0', paddingBottom: '12px' }}>
                        <span style={{ fontSize: '10px', fontWeight: 'bold', color: '#666', fontFamily: 'var(--font-mono)' }}>AGREEMENT: retainer_services.pdf</span>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <span style={{ fontSize: '9px', color: '#888', fontWeight: 'bold', border: '1px solid #ccc', padding: '1px 5px', borderRadius: '4px' }}>Progress 72%</span>
                          <span style={{ fontSize: '9px', color: '#ff801f', fontWeight: 'bold', border: '1px solid #ff801f', padding: '1px 5px', borderRadius: '4px' }}>DRAFT PREVIEW</span>
                        </div>
                      </div>
                      <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: '#000', marginBottom: '8px' }}>Creative Retainer Agreement</h3>
                      <p style={{ fontSize: '10px', color: '#444', lineHeight: '1.6' }}>
                        This Agreement is entered into by and between the Agency **(Nexus Design Group)** and the Client **(Sarah Jenkins)**. The Agency agrees to deliver recurring design and optimization services...
                      </p>
                    </div>

                    {/* Canvas instructions when empty */}
                    {simPlacedFields.length === 0 && (
                      <div style={{ flex: 1, position: 'relative', margin: '16px 0', minHeight: '120px' }}>
                        <div style={{
                          position: 'absolute',
                          inset: 0,
                          border: '2px dashed #e2e8f0',
                          borderRadius: '8px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#888',
                          fontSize: '11px',
                          background: '#fcfcfc',
                          padding: '16px',
                          textAlign: 'center'
                        }}>
                          🚫 No smart fields placed yet.<br />Click fields in the left panel to position them.
                        </div>
                      </div>
                    )}

                    {/* Elegant Visual Target Guides (Always visible so user knows where tags land) */}
                    <div style={{ position: 'absolute', left: '40px', top: '130px', width: '240px', borderBottom: '1px dashed #cbd5e1', pointerEvents: 'none', height: '1px' }}>
                      <span style={{ fontSize: '7px', color: '#94a3b8', textTransform: 'uppercase', position: 'absolute', bottom: '3px', left: 0, fontWeight: 600, letterSpacing: '0.3px' }}>Additional Notes / Client Text Input</span>
                    </div>

                    <div style={{ position: 'absolute', left: '40px', top: '190px', width: '130px', borderBottom: '1px dashed #cbd5e1', pointerEvents: 'none', height: '1px' }}>
                      <span style={{ fontSize: '7px', color: '#94a3b8', textTransform: 'uppercase', position: 'absolute', bottom: '3px', left: 0, fontWeight: 600, letterSpacing: '0.3px' }}>Client Signature Tag</span>
                    </div>

                    <div style={{ position: 'absolute', left: '200px', top: '190px', width: '100px', borderBottom: '1px dashed #cbd5e1', pointerEvents: 'none', height: '1px' }}>
                      <span style={{ fontSize: '7px', color: '#94a3b8', textTransform: 'uppercase', position: 'absolute', bottom: '3px', left: 0, fontWeight: 600, letterSpacing: '0.3px' }}>Date Signed Tag</span>
                    </div>

                    {/* Placed Fields absolute mapping directly inside parent relative canvas */}
                    {simPlacedFields.map(field => (
                      <div
                        key={field.uid}
                        onMouseDown={(e) => handleTagDragStart(e, field.uid)}
                        onTouchStart={(e) => handleTagDragStart(e, field.uid)}
                        style={{
                          position: 'absolute',
                          left: field.x,
                          top: field.y,
                          background: field.type === 'sig' ? 'rgba(59, 158, 255, 0.15)' : field.type === 'date' ? 'rgba(255, 128, 31, 0.15)' : 'rgba(17, 255, 153, 0.15)',
                          border: `1.5px dashed ${field.type === 'sig' ? '#3b9eff' : field.type === 'date' ? '#ff801f' : '#11ff99'}`,
                          borderRadius: '4px',
                          padding: '4px 8px',
                          fontSize: '9px',
                          color: '#000',
                          fontWeight: 600,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          boxShadow: draggedFieldUid === field.uid ? '0 8px 24px rgba(0,0,0,0.18)' : '0 4px 12px rgba(0,0,0,0.1)',
                          zIndex: draggedFieldUid === field.uid ? 100 : 5,
                          cursor: draggedFieldUid === field.uid ? 'grabbing' : 'grab',
                          userSelect: 'none',
                          touchAction: 'none',
                          transform: draggedFieldUid === field.uid ? 'scale(1.05)' : 'scale(1)',
                          transition: 'transform 0.15s ease, box-shadow 0.15s ease'
                        }}
                      >
                        <span>{field.label}</span>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleRemoveSimField(field.uid); }}
                          style={{ border: 'none', background: 'none', color: '#ff2047', cursor: 'pointer', padding: '0 2px', fontSize: '9px' }}
                        >
                          ✕
                        </button>
                      </div>
                    ))}

                    {/* Mock contract footer */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #e0e0e0', paddingTop: '12px', fontSize: '9px', color: '#666' }}>
                      <span>Client signature required at tags.</span>
                      <button 
                        onClick={() => setSimActiveTab('portal')}
                        className="button-primary"
                        style={{ height: '26px', background: 'var(--accent-orange)', color: 'black', fontWeight: 'bold', fontSize: '10px', padding: '0 12px' }}
                      >
                        Next: Client Portal View →
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Tab Content: Portal */}
              {simActiveTab === 'portal' && (
                <div style={{ maxWidth: '540px', margin: '0 auto', animation: 'fadeIn 0.2s ease-out' }}>
                  {simSignedSuccess ? (
                    <div style={{
                      background: 'rgba(17, 255, 153, 0.03)',
                      border: '1px solid rgba(17, 255, 153, 0.2)',
                      borderRadius: '12px',
                      padding: '40px',
                      textAlign: 'center',
                      boxShadow: '0 10px 30px rgba(0,0,0,0.4)'
                    }}>
                      <span style={{ fontSize: '40px', display: 'block', marginBottom: '16px' }}>🎉</span>
                      <h3 className="heading-md" style={{ color: 'var(--accent-green)', marginBottom: '8px' }}>Simulation Successful!</h3>
                      <p className="body-sm mute" style={{ marginBottom: '24px' }}>
                        You signed the document in under 10 seconds. The audit logs have updated, and whitelabeled webhooks were triggered instantly!
                      </p>
                      <div style={{ display: 'flex', justifyContent: 'center', gap: '12px' }}>
                        <button
                          onClick={() => { setSimSignedSuccess(false); setSimPadLines([]); }}
                          className="button-outline"
                          style={{ height: '36px' }}
                        >
                          Reset Sign Pad
                        </button>
                        <button
                          onClick={() => setSimActiveTab('tracker')}
                          className="button-primary"
                          style={{ height: '36px', background: 'var(--accent-orange)', color: 'black', fontWeight: 'bold' }}
                        >
                          Step 3: See Active Logs →
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{
                      background: '#ffffff',
                      borderRadius: '12px',
                      border: '1px solid var(--hairline-strong)',
                      padding: '24px',
                      color: '#1a1a1a',
                      boxShadow: '0 20px 40px rgba(0,0,0,0.5)'
                    }}>
                      {/* Mock Portal Header */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid #e0e0e0', paddingBottom: '12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: 'linear-gradient(135deg, var(--accent-orange) 0%, #ff5e3a 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#000', fontWeight: 'bold', fontSize: '11px' }}>ND</div>
                          <div style={{ textAlign: 'left' }}>
                            <h4 style={{ fontSize: '12px', color: '#000', margin: 0, fontWeight: 'bold' }}>Nexus Design Portal</h4>
                            <span style={{ fontSize: '9px', color: '#666' }}>Support: portaleapofficial@gmail.com</span>
                          </div>
                        </div>
                        <span style={{ fontSize: '9px', color: '#11ff99', fontWeight: 'bold', background: 'rgba(17, 255, 153, 0.1)', border: '1px solid #11ff99', padding: '2px 8px', borderRadius: '4px' }}>SSL SECURED</span>
                      </div>

                      <p style={{ fontSize: '11px', color: '#333', marginBottom: '16px', lineHeight: '1.5', textAlign: 'left' }}>
                        ✍️ <strong>Action Required:</strong> Draw your signature below inside the canvas to legally execute this creative contract.
                      </p>

                      {/* Interactive Simulated Sign Pad */}
                      <div 
                        onMouseDown={handleSimPadStart}
                        onMouseMove={handleSimPadMove}
                        onMouseUp={handleSimPadEnd}
                        onMouseLeave={handleSimPadEnd}
                        onTouchStart={handleSimPadStart}
                        onTouchMove={handleSimPadMove}
                        onTouchEnd={handleSimPadEnd}
                        style={{
                          height: '160px',
                          background: '#fcfdff',
                          border: '2px dashed #cccccc',
                          borderRadius: '8px',
                          position: 'relative',
                          cursor: 'crosshair',
                          overflow: 'hidden',
                          userSelect: 'none',
                          touchAction: 'none',
                          boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.03)'
                        }}
                      >
                        {/* SVG Canvas to render lines */}
                        <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
                          {simPadLines.map((line, idx) => (
                            <path
                              key={idx}
                              d={`M ${line.start.x} ${line.start.y} L ${line.end.x} ${line.end.y}`}
                              stroke="#000000"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              fill="none"
                            />
                          ))}
                        </svg>

                        {simPadLines.length === 0 && (
                          <div style={{
                            position: 'absolute',
                            inset: 0,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#aaaaaa',
                            fontSize: '12px',
                            pointerEvents: 'none'
                          }}>
                            🖊️ Click & drag to draw signature here
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '20px' }}>
                        <button
                          onClick={() => setSimPadLines([])}
                          className="button-outline"
                          style={{ height: '32px', borderColor: '#cccccc', color: '#666', fontSize: '11px', padding: '0 12px' }}
                        >
                          Clear Canvas
                        </button>
                        <button
                          onClick={handleSimSignSubmit}
                          className="button-primary"
                          style={{ height: '32px', background: 'var(--accent-green)', color: 'black', fontWeight: 'bold', fontSize: '11px', padding: '0 16px' }}
                        >
                          Sign Securely ✓
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tab Content: Tracker */}
              {simActiveTab === 'tracker' && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px', animation: 'fadeIn 0.2s ease-out' }}>
                  {/* Left column: Analytics Counters */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ background: 'var(--surface-elevated)', border: '1px solid var(--hairline)', borderRadius: '10px', padding: '20px', display: 'flex', alignItems: 'center', gap: '16px', textAlign: 'left' }}>
                      <div style={{ width: '48px', height: '48px', borderRadius: '10px', background: 'rgba(59, 158, 255, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-blue)', flexShrink: 0 }}>
                        <CheckCircle2 size={24} />
                      </div>
                      <div>
                        <h4 className="caption mute" style={{ textTransform: 'uppercase', letterSpacing: '0.5px' }}>Completion Rate</h4>
                        <h3 style={{ fontSize: '24px', fontWeight: 'bold', color: 'var(--ink)', margin: 0 }}>94.2%</h3>
                      </div>
                    </div>
                    
                    <div style={{ background: 'var(--surface-elevated)', border: '1px solid var(--hairline)', borderRadius: '10px', padding: '20px', display: 'flex', alignItems: 'center', gap: '16px', textAlign: 'left' }}>
                      <div style={{ width: '48px', height: '48px', borderRadius: '10px', background: 'rgba(255, 128, 31, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-orange)', flexShrink: 0 }}>
                        <Zap size={24} />
                      </div>
                      <div>
                        <h4 className="caption mute" style={{ textTransform: 'uppercase', letterSpacing: '0.5px' }}>Average Sign Time</h4>
                        <h3 style={{ fontSize: '24px', fontWeight: 'bold', color: 'var(--ink)', margin: 0 }}>14.8 Min</h3>
                      </div>
                    </div>
                    
                    <div style={{ background: 'var(--surface-elevated)', border: '1px solid var(--hairline)', borderRadius: '10px', padding: '20px', display: 'flex', alignItems: 'center', gap: '16px', textAlign: 'left' }}>
                      <div style={{ width: '48px', height: '48px', borderRadius: '10px', background: 'rgba(17, 255, 153, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-green)', flexShrink: 0 }}>
                        <CreditCard size={24} />
                      </div>
                      <div>
                        <h4 className="caption mute" style={{ textTransform: 'uppercase', letterSpacing: '0.5px' }}>Subscription Tier</h4>
                        <h3 style={{ fontSize: '24px', fontWeight: 'bold', color: 'var(--accent-green)', margin: 0 }}>
                          {currentPlan} Active
                        </h3>
                      </div>
                    </div>
                  </div>

                  {/* Right column: Audit Timeline logs */}
                  <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid var(--hairline)', borderRadius: '10px', padding: '20px', display: 'flex', flexDirection: 'column', textAlign: 'left' }}>
                    <h4 className="caption font-semibold" style={{ color: 'var(--mute)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '16px' }}>
                      Live Activity timeline
                    </h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', flex: 1, overflowY: 'auto' }}>
                      {[
                        { event: "Secure whitelist token verified", time: "Just now", badgeColor: "var(--accent-blue)" },
                        { event: "Signature captured securely from client (Sarah Jenkins)", time: "30s ago", badgeColor: "var(--accent-green)" },
                        { event: "Client opened secure link from Jenkins Lab", time: "3m ago", badgeColor: "var(--accent-orange)" },
                        { event: "Agreement created and whitelabel email sent to client", time: "8m ago", badgeColor: "var(--mute)" }
                      ].map((log, idx) => (
                        <div key={idx} style={{ display: 'flex', gap: '12px', fontSize: '11px', paddingBottom: '12px', borderBottom: idx !== 3 ? '1px solid var(--hairline)' : 'none' }}>
                          <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: log.badgeColor, marginTop: '5px', flexShrink: 0 }} />
                          <div style={{ flex: 1 }}>
                            <p style={{ color: 'var(--ink)', margin: 0, fontWeight: 500 }}>{log.event}</p>
                            <span className="caption mute">{log.time}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Social Proof Ticker */}
      <div style={{ maxWidth: '100%', margin: '0 auto', padding: '24px var(--xl) 48px' }}>
        <div className="logo-ticker-wrapper">
          <div className="logo-ticker">
            {['Nexus Design Co.', 'Apex Consulting', 'BlueWave Studios', 'Cedar Strategy', 'Prism Agency', 'Vertex Media', 'Nova Collective', 'Atlas Partners', 'Nexus Design Co.', 'Apex Consulting', 'BlueWave Studios', 'Cedar Strategy', 'Prism Agency', 'Vertex Media', 'Nova Collective', 'Atlas Partners'].map((name, i) => (
              <span key={i} className="logo-ticker-item">
                <span style={{ width: '24px', height: '24px', borderRadius: '6px', background: 'rgba(255,255,255,0.04)', border: '1px solid var(--hairline)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 700 }}>{name.charAt(0)}</span>
                {name}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Old Way vs New Way */}
      <div className="section-padding" style={{ position: 'relative', overflow: 'hidden' }}>
        <div style={{ maxWidth: '100%', margin: '0 auto', textAlign: 'center', zIndex: 2, position: 'relative' }}>

          <h2 className="display-xl" style={{ marginBottom: '16px' }}>Old Way vs. New Way</h2>
          <p className="subtitle mute" style={{ maxWidth: '560px', margin: '0 auto 48px' }}>
            Managing client work shouldn't mean switching between 5 different tools.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '32px', textAlign: 'left' }}>
            {/* Old Way */}
            <div style={{
              background: 'rgba(255, 32, 71, 0.02)',
              border: '1px solid rgba(255, 32, 71, 0.15)',
              borderRadius: 'var(--rounded-lg)',
              padding: '36px',
              position: 'relative',
              boxShadow: '0 20px 40px rgba(0,0,0,0.3)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'rgba(255, 32, 71, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-red)' }}>
                  <X size={20} />
                </div>
                <h3 className="heading-sm" style={{ color: 'var(--accent-red)', margin: 0 }}>The Scattered Way</h3>
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {[
                  { label: "Intake Forms", desc: "Forms to collect initial client information." },
                  { label: "Endless Emails", desc: "Chasing clients for answers and missing details." },
                  { label: "Shared Folders", desc: "Scattered files, PDFs, and lost links." },
                  { label: "Chat Apps", desc: "WhatsApp updates that get lost in the noise." },
                  { label: "Contracts", desc: "Separate tools for agreement signatures." },
                  { label: "Spreadsheets", desc: "Manual client tracking and follow-up lists." }
                ].map((item, i) => (
                  <div key={i} style={{ display: 'flex', gap: '12px' }}>
                    <AlertCircle size={16} style={{ color: 'var(--accent-red)', flexShrink: 0, marginTop: '2px' }} />
                    <div>
                      <p style={{ margin: 0, fontWeight: 600, fontSize: '14px', color: 'var(--ink)' }}>{item.label}</p>
                      <p style={{ margin: 0, fontSize: '12px', color: 'var(--mute)' }}>{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
              
              <div style={{ borderTop: '1px solid rgba(255, 32, 71, 0.1)', marginTop: '24px', paddingTop: '16px' }}>
                <span style={{ fontSize: '13px', color: 'var(--accent-red)', fontWeight: 600 }}>Result: Chaos and client frustration</span>
              </div>
            </div>

            {/* New Way */}
            <div style={{
              background: 'rgba(17, 255, 153, 0.02)',
              border: '1px solid rgba(17, 255, 153, 0.15)',
              borderRadius: 'var(--rounded-lg)',
              padding: '36px',
              position: 'relative',
              boxShadow: '0 0 30px rgba(17, 255, 153, 0.03)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'rgba(17, 255, 153, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-green)' }}>
                  <CheckCircle2 size={20} />
                </div>
                <h3 className="heading-sm" style={{ color: 'var(--accent-green)', margin: 0 }}>One Portal</h3>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div style={{ display: 'flex', gap: '16px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--hairline)', padding: '16px', borderRadius: '8px' }}>
                  <Users size={20} style={{ color: 'var(--accent-green)', flexShrink: 0 }} />
                  <div>
                    <p style={{ margin: 0, fontWeight: 600, fontSize: '14px', color: 'var(--ink)' }}>Everything Organized</p>
                    <p style={{ margin: 0, fontSize: '12px', color: 'var(--mute)', marginTop: '2px' }}>Your clients log into a single, clean workspace link with your branding.</p>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '16px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--hairline)', padding: '16px', borderRadius: '8px' }}>
                  <Zap size={20} style={{ color: 'var(--accent-green)', flexShrink: 0 }} />
                  <div>
                    <p style={{ margin: 0, fontWeight: 600, fontSize: '14px', color: 'var(--ink)' }}>One Shared View</p>
                    <p style={{ margin: 0, fontSize: '12px', color: 'var(--mute)', marginTop: '2px' }}>Intake, agreements, updates, and deliverables inside one dashboard.</p>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '16px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--hairline)', padding: '16px', borderRadius: '8px' }}>
                  <Lock size={20} style={{ color: 'var(--accent-green)', flexShrink: 0 }} />
                  <div>
                    <p style={{ margin: 0, fontWeight: 600, fontSize: '14px', color: 'var(--ink)' }}>Professional By Default</p>
                    <p style={{ margin: 0, fontSize: '12px', color: 'var(--mute)', marginTop: '2px' }}>Secure, whitelabeled, and modern. No more messy email attachments.</p>
                  </div>
                </div>
              </div>

              <div style={{ borderTop: '1px solid rgba(17, 255, 153, 0.1)', marginTop: '42px', paddingTop: '16px' }}>
                <span style={{ fontSize: '13px', color: 'var(--accent-green)', fontWeight: 600 }}>Result: Structured onboarding & delivery</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Four Pillars */}
      <div id="pillars" className="section-padding" style={{ position: 'relative' }}>
        <div style={{ textAlign: 'center', marginBottom: '64px', position: 'relative', zIndex: 2 }}>

          <h2 className="display-xl" style={{ marginBottom: '16px' }}>How We Simplify Your Client Work</h2>
          <p className="subtitle mute" style={{ maxWidth: '560px', margin: '0 auto' }}>
            From first interaction to final sign-off, stay aligned inside a single workspace.
          </p>
        </div>

        <div className="feature-grid" style={{ maxWidth: '100%', margin: '0 auto', zIndex: 2, position: 'relative' }}>
          {[
            { 
              step: '01', 
              title: 'Onboard', 
              desc: 'Collect client information, background details, and files right from day one using branded intake forms.', 
              color: 'var(--accent-blue)',
              details: ['Intake forms', 'File uploads', 'Asset collection']
            },
            { 
              step: '02', 
              title: 'Agree', 
              desc: 'Review, approve, and sign service agreements, statements of work, and contracts within a secure workspace.', 
              color: 'var(--accent-orange)',
              details: ['Secure agreements', 'Audit trails', 'One-click approvals']
            },
            { 
              step: '03', 
              title: 'Collaborate', 
              desc: 'Share updates, review drafts, and manage feedback loops. Say goodbye to scattered WhatsApp threads.', 
              color: 'var(--accent-green)',
              details: ['Real-time logs', 'Secure links', 'Feedback threads']
            },
            { 
              step: '04', 
              title: 'Deliver', 
              desc: 'Share final assets, hand over project files, and mark milestones as complete. Clear, structured, professional.', 
              color: 'var(--accent-red)',
              details: ['Final handoff', 'Milestone tracking', 'Asset archiving']
            }
          ].map((item, i) => (
            <div key={i} className="feature-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '260px' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <div style={{
                    width: '40px', height: '40px', borderRadius: '10px',
                    background: `${item.color}10`, border: `1px solid ${item.color}30`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: item.color, fontWeight: 700, fontSize: '14px'
                  }}>
                    {item.step}
                  </div>
                  <span style={{ fontSize: '20px', fontWeight: 'bold', color: 'var(--ink)' }}>{item.title}</span>
                </div>
                <p className="body-sm mute" style={{ lineHeight: '1.6', marginBottom: '20px' }}>{item.desc}</p>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', borderTop: '1px solid var(--hairline)', paddingTop: '12px' }}>
                {item.details.map((detail, idx) => (
                  <span key={idx} style={{ fontSize: '10px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--hairline)', padding: '2px 8px', borderRadius: '4px', color: 'var(--mute)' }}>
                    {detail}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Built For */}
      <div className="section-padding" style={{ position: 'relative', textAlign: 'center' }}>
        <div className="glow-orange" style={{ top: '-10%', opacity: 0.3 }}></div>
        <div style={{ position: 'relative', zIndex: 2 }}>

          <h2 className="display-xl" style={{ marginBottom: '16px' }}>Built for professional services.</h2>
          <p className="subtitle mute" style={{ maxWidth: '560px', margin: '0 auto 48px' }}>
            Portaleap keeps you and your clients organized.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '20px', maxWidth: '100%', margin: '0 auto' }}>
            {[
              { label: 'Digital Agencies', desc: 'Manage dozens of accounts under whitelabeled client portals.', emoji: '🏢' },
              { label: 'Freelancers', desc: 'Look highly professional from project proposal to final delivery.', emoji: '💻' },
              { label: 'Consultants', desc: 'Securely intake business info and sign agreements.', emoji: '📊' },
              { label: 'Recruiters', desc: 'Gather candidate data and execute placement agreements.', emoji: '🤝' },
              { label: 'Service Businesses', desc: 'One portal to organize agreements, files, and updates.', emoji: '🚀' }
            ].map((item, i) => (
              <div key={i} style={{
                background: 'var(--surface-card)',
                border: '1px solid var(--hairline-strong)',
                borderRadius: 'var(--rounded-lg)',
                padding: '24px',
                textAlign: 'left',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                boxShadow: '0 10px 30px rgba(0,0,0,0.2)'
              }}>
                <div>
                  <span style={{ fontSize: '32px', display: 'block', marginBottom: '12px' }}>{item.emoji}</span>
                  <h3 className="body-md font-semibold" style={{ color: 'var(--ink)', marginBottom: '8px' }}>{item.label}</h3>
                  <p className="caption mute" style={{ lineHeight: '1.5', margin: 0 }}>{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Testimonials */}
      <div className="section-padding" style={{ textAlign: 'center' }}>

        <h2 className="display-xl" style={{ marginBottom: '16px' }}>Loved by agencies worldwide.</h2>
        <p className="subtitle mute" style={{ maxWidth: '560px', margin: '0 auto 48px' }}>
          See why teams trust Portaleap to manage their client relationships.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px', maxWidth: '100%', margin: '0 auto' }}>
          {[
            { name: 'Sarah Jennings', role: 'Agency Owner, Nexus Design', quote: 'We replaced DocuSign, Google Forms, and Notion with one tool. Client onboarding went from 3 days to 15 minutes.', color: 'linear-gradient(135deg, var(--accent-orange), #ff5e3a)' },
            { name: 'Michael Torres', role: 'Operations Lead, Cedar Strategy', quote: 'The white-labeling is a game changer. Our clients think we built a custom portal. The audit trail gives us complete peace of mind.', color: 'linear-gradient(135deg, var(--accent-blue), #0066ff)' },
            { name: 'Priya Sharma', role: 'Freelance Consultant', quote: 'I look 10x more professional now. Clients sign agreements in minutes, not days. The free plan was enough to get started.', color: 'linear-gradient(135deg, var(--accent-green), #00cc77)' }
          ].map((t, i) => (
            <div key={i} className="testimonial-card" style={{ textAlign: 'left' }}>
              <p className="body-sm" style={{ color: 'var(--body)', lineHeight: '1.65', marginBottom: '20px', minHeight: '80px' }}>
                "{t.quote}"
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', borderTop: '1px solid var(--hairline)', paddingTop: '16px' }}>
                <div className="testimonial-avatar" style={{ background: t.color }}>{t.name.charAt(0)}</div>
                <div>
                  <p className="body-sm font-semibold" style={{ margin: 0, color: 'var(--ink)' }}>{t.name}</p>
                  <p className="caption mute" style={{ margin: 0 }}>{t.role}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* PRD Subscription Pricing Grid */}
      <div id="pricing" className="section-padding" style={{ paddingTop: '48px', paddingBottom: '96px', position: 'relative' }}>
        <div className="glow-orange" style={{ top: '30%', width: '600px', height: '600px', pointerEvents: 'none' }}></div>

        <div style={{ textAlign: 'center', marginBottom: '40px', position: 'relative', zIndex: 2 }}>

          <h2 className="display-xl" style={{ marginBottom: '16px' }}>Simple, transparent pricing.</h2>
          <p className="subtitle mute section-subtitle" style={{ maxWidth: '600px', margin: '0 auto' }}>
            Choose the plan that fits your business scale. No hidden fees or complex contracts.
          </p>
        </div>

        {/* Premium billing toggle */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px', marginBottom: '48px', position: 'relative', zIndex: 3 }}>
          <span style={{ fontSize: '14px', color: !isAnnual ? 'var(--ink)' : 'var(--mute)', fontWeight: !isAnnual ? 600 : 500 }}>Monthly Billing</span>
          <button
            onClick={() => setIsAnnual(!isAnnual)}
            style={{
              width: '48px',
              height: '24px',
              borderRadius: '99px',
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid var(--hairline-strong)',
              position: 'relative',
              cursor: 'pointer',
              padding: 0
            }}
          >
            <div style={{
              width: '16px',
              height: '16px',
              borderRadius: '50%',
              background: 'var(--accent-orange)',
              position: 'absolute',
              top: '3px',
              left: isAnnual ? '27px' : '3px',
              transition: 'left 0.25s cubic-bezier(0.4, 0, 0.2, 1)'
            }} />
          </button>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '14px', color: isAnnual ? 'var(--ink)' : 'var(--mute)', fontWeight: isAnnual ? 600 : 500 }}>
            Yearly Billing
            <span style={{ background: 'rgba(255, 128, 31, 0.15)', color: 'var(--accent-orange)', fontSize: '10px', fontWeight: 'bold', padding: '2px 8px', borderRadius: '4px' }}>
              SAVE 20%
            </span>
          </span>
        </div>

        <div className="feature-grid" style={{ zIndex: 2, maxWidth: '100%', margin: '0 auto' }}>
          {/* Free Plan */}
          <div className="feature-card" style={{ display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between', background: 'rgba(10, 10, 12, 0.5)', backdropFilter: 'blur(10px)' }}>
            <div>
              <span className="caption mute font-medium" style={{ textTransform: 'uppercase', letterSpacing: '1px' }}>Free</span>
              <h3 className="display-xl" style={{ fontSize: '40px', margin: '16px 0 8px' }}>₹0<span className="caption mute" style={{ fontSize: '14px', fontWeight: 'normal' }}> / month</span></h3>
              <p className="caption mute mb-lg">For individuals starting out.</p>

              <ul style={{ listStyle: 'none', padding: 0, margin: '24px 0', display: 'flex', flexDirection: 'column', gap: '12px' }} className="body-sm">
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span style={{ color: 'var(--accent-green)' }}>✓</span> 5 documents / month</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span style={{ color: 'var(--accent-green)' }}>✓</span> Basic templates</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--mute)' }}><span style={{ color: 'var(--stone)' }}>✗</span> 1 Team member slot</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--mute)' }}><span style={{ color: 'var(--stone)' }}>✗</span> Custom branding</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--mute)' }}><span style={{ color: 'var(--stone)' }}>✗</span> Advanced tracking & logs</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--mute)' }}><span style={{ color: 'var(--stone)' }}>✗</span> API access & Webhooks</li>
              </ul>
            </div>
            {renderPlanButton('Free', '₹0', 'Get Started')}
          </div>

          {/* Starter Plan */}
          <div className="feature-card" style={{ display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between', background: 'rgba(10, 10, 12, 0.5)', backdropFilter: 'blur(10px)' }}>
            <div>
              <span className="caption mute font-medium" style={{ textTransform: 'uppercase', letterSpacing: '1px' }}>Starter</span>
              <h3 className="display-xl" style={{ fontSize: '40px', margin: '16px 0 8px' }}>
                {isAnnual ? '₹415' : '₹499'}
                <span className="caption mute" style={{ fontSize: '14px', fontWeight: 'normal' }}> / month</span>
              </h3>
              <p className="caption mute mb-lg">{isAnnual ? 'Billed annually as ₹4,990/yr' : 'Billed monthly'}</p>

              <ul style={{ listStyle: 'none', padding: 0, margin: '24px 0', display: 'flex', flexDirection: 'column', gap: '12px' }} className="body-sm">
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span style={{ color: 'var(--accent-green)' }}>✓</span> 100 documents / month</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span style={{ color: 'var(--accent-green)' }}>✓</span> Unlimited templates</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span style={{ color: 'var(--accent-green)' }}>✓</span> 1 Team member slot</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span style={{ color: 'var(--accent-green)' }}>✓</span> Custom branding</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--mute)' }}><span style={{ color: 'var(--stone)' }}>✗</span> Advanced tracking & logs</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span style={{ color: 'var(--accent-green)' }}>✓</span> API access & Webhooks</li>
              </ul>
            </div>
            {renderPlanButton('Starter', '₹499', 'Choose Starter')}
          </div>

          {/* Agency Plan (Featured Plan) */}
          <div className="feature-card" style={{
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            justifyContent: 'space-between',
            borderColor: 'var(--accent-orange)',
            background: 'rgba(255, 128, 31, 0.02)',
            position: 'relative',
            boxShadow: '0 0 30px rgba(255, 128, 31, 0.05)'
          }}>
            <div style={{ position: 'absolute', top: '-14px', left: '50%', transform: 'translateX(-50%)', background: 'var(--accent-orange)', color: 'black', fontSize: '11px', fontWeight: 'bold', padding: '4px 12px', borderRadius: 'var(--rounded-full)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Most Popular
            </div>
            <div>
              <span className="caption font-medium" style={{ color: 'var(--accent-orange)', textTransform: 'uppercase', letterSpacing: '1px' }}>Agency</span>
              <h3 className="display-xl" style={{ fontSize: '40px', margin: '16px 0 8px' }}>
                {isAnnual ? '₹1,000' : '₹1,200'}
                <span className="caption mute" style={{ fontSize: '14px', fontWeight: 'normal' }}> / month</span>
              </h3>
              <p className="caption mute mb-lg">{isAnnual ? 'Billed annually as ₹12,000/yr' : 'Billed monthly'}</p>

              <ul style={{ listStyle: 'none', padding: 0, margin: '24px 0', display: 'flex', flexDirection: 'column', gap: '12px' }} className="body-sm">
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span style={{ color: 'var(--accent-orange)' }}>✓</span> Unlimited documents</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span style={{ color: 'var(--accent-orange)' }}>✓</span> Unlimited templates</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span style={{ color: 'var(--accent-orange)' }}>✓</span> 5 Team member slots</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span style={{ color: 'var(--accent-orange)' }}>✓</span> Custom branding controls</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span style={{ color: 'var(--accent-orange)' }}>✓</span> Advanced tracking & logs</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span style={{ color: 'var(--accent-orange)' }}>✓</span> API access & Webhooks</li>
              </ul>
            </div>
            {renderPlanButton('Agency', '₹1,200', 'Choose Agency', true)}
          </div>

          {/* Business Plan */}
          <div className="feature-card" style={{
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            justifyContent: 'space-between',
            background: 'rgba(10, 10, 12, 0.4)',
            backdropFilter: 'blur(10px)',
            opacity: 0.85,
            borderColor: 'var(--stone)'
          }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="caption mute font-medium" style={{ textTransform: 'uppercase', letterSpacing: '1px' }}>Business</span>
                <span className="caption font-medium" style={{ background: 'rgba(59, 158, 255, 0.1)', color: 'var(--accent-blue)', border: '1px solid rgba(59, 158, 255, 0.2)', padding: '2px 8px', borderRadius: '4px', fontSize: '10px' }}>COMING SOON</span>
              </div>
              <h3 className="display-xl" style={{ fontSize: '40px', margin: '16px 0 8px', filter: 'blur(7px)', userSelect: 'none' }}>₹4,999<span className="caption mute" style={{ fontSize: '14px', fontWeight: 'normal' }}> / month</span></h3>
              <p className="caption mute mb-lg">For enterprises requiring full automation & integration.</p>

              <ul style={{ listStyle: 'none', padding: 0, margin: '24px 0', display: 'flex', flexDirection: 'column', gap: '12px' }} className="body-sm">
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--mute)' }}><span style={{ color: 'var(--accent-blue)' }}>✓</span> Unlimited documents</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--mute)' }}><span style={{ color: 'var(--accent-blue)' }}>✓</span> Unlimited templates</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--mute)' }}><span style={{ color: 'var(--accent-blue)' }}>✓</span> 10 Team member slots</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--mute)' }}><span style={{ color: 'var(--accent-blue)' }}>✓</span> Custom branding controls</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--mute)' }}><span style={{ color: 'var(--accent-blue)' }}>✓</span> Advanced tracking & logs</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--mute)' }}><span style={{ color: 'var(--accent-blue)' }}>✓</span> API access & Webhooks</li>
              </ul>
            </div>
            <button
              className="button-outline w-full"
              disabled
              style={{
                height: '40px',
                marginTop: '16px',
                borderColor: 'var(--stone)',
                color: 'var(--mute)',
                cursor: 'not-allowed',
                background: 'rgba(255,255,255,0.01)',
                opacity: 0.6
              }}
            >
              🚀 Under Development
            </button>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="section-padding" style={{ textAlign: 'center', paddingBottom: '48px', position: 'relative' }}>
        <div className="glow-blue" style={{ bottom: '-10%', opacity: 0.15 }}></div>
        <div style={{
          background: 'var(--surface-card)',
          border: '1px solid var(--hairline-strong)',
          borderRadius: 'var(--rounded-lg)',
          padding: '64px 32px',
          maxWidth: '100%',
          margin: '0 auto',
          position: 'relative',
          overflow: 'hidden',
          boxShadow: '0 30px 60px rgba(0,0,0,0.4)'
        }}>
          <div style={{
            position: 'absolute', top: '-100px', right: '-100px',
            width: '300px', height: '300px',
            background: 'radial-gradient(circle, rgba(255, 128, 31, 0.08) 0%, transparent 70%)',
            pointerEvents: 'none'
          }} />
          <div style={{ position: 'relative', zIndex: 2 }}>

            <h2 className="display-xl" style={{ fontSize: 'clamp(28px, 4vw, 42px)', marginBottom: '16px', color: 'var(--ink)' }}>
              From first agreement to final delivery. One Portal.
            </h2>
            <p className="body-md mute" style={{ marginBottom: '32px', maxWidth: '540px', margin: '0 auto 32px', lineHeight: '1.6' }}>
              Stop switching between email, spreadsheets, and folders. Give your clients a professional workspace they will love.
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button className="button-primary" onClick={() => navigate('/dashboard')} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                Start Free — No Credit Card <ArrowRight size={16} />
              </button>
              <button className="button-ghost" onClick={() => {
                const element = document.getElementById('pricing');
                if (element) {
                  element.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
              }}>
                View Pricing Plans
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ============ FAQ ACCORDION ============ */}
      <div className="section-padding" style={{ paddingBottom: '96px', position: 'relative' }}>
        <div style={{ textAlign: 'center', marginBottom: '48px', position: 'relative', zIndex: 2 }}>

          <h2 className="display-xl" style={{ marginBottom: '16px' }}>Frequently asked questions.</h2>
          <p className="subtitle mute section-subtitle" style={{ maxWidth: '480px', margin: '0 auto' }}>
            Everything you need to know before getting started.
          </p>
        </div>

        <div style={{ maxWidth: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '8px', position: 'relative', zIndex: 2 }}>
          {[
            { q: 'Is my data secure?', a: 'Absolutely. All data is encrypted in transit with TLS 1.3 and at rest in our secure cloud storage. We never read or analyze your document content. Your uploaded files and client signatures are private and only accessible to you.' },
            { q: 'Are my documents protected by Row-Level Security?', a: 'Yes. We use advanced PostgreSQL Row-Level Security (RLS) policies. Every client sign, document upload, and team invitation query is strictly validated against auth scopes so your private contracts can never be leaked to third parties.' },
            { q: 'Can I use my own branding?', a: 'Yes! On paid plans (Starter, Agency, Business), you can upload your own logo, set a custom support email, and completely remove all Portaleap branding from client-facing documents and signing pages.' },
            { q: 'How many documents can I send?', a: 'The Free plan allows 5 documents per month. Starter gives you 100 documents/month. Agency and above are unlimited. All plans include unlimited templates.' },
            { q: 'Do my clients need to create an account?', a: 'No — that\'s the whole point. Clients receive a secure link, open it in their browser, fill in their details, and sign. No downloads, no registration, no extra steps.' },
            { q: 'How does the 14-day refund guarantee work?', a: 'If you aren\'t completely satisfied with your paid plan, email our support within 14 days of upgrade. We will refund 100% of your payment immediately, no questions asked.' },
            { q: 'What payment methods do you support?', a: 'We accept all major UPI applications (Google Pay, PhonePe, Paytm, BHIM, etc.) for instant manual and automated activation. All payments are encrypted and protected.' },
            { q: 'Can I cancel or change my plan anytime?', a: 'Absolutely. You can change your plan, switch between monthly/yearly billing, or cancel subscription anytime from your profile settings page.' }
          ].map((faq, i) => (
            <div key={i} style={{
              background: openFaq === i ? 'rgba(255,255,255,0.03)' : 'var(--surface-card)',
              border: '1px solid var(--hairline-strong)',
              borderRadius: 'var(--rounded-lg)',
              overflow: 'hidden',
              transition: 'background 0.2s ease'
            }}>
              <button
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                style={{
                  width: '100%', padding: '18px 24px',
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  background: 'none', border: 'none', color: 'var(--ink)',
                  fontSize: '15px', fontWeight: 500, textAlign: 'left', cursor: 'pointer',
                  fontFamily: 'var(--font-sans)'
                }}
              >
                {faq.q}
                <ChevronDown size={18} style={{
                  color: 'var(--mute)', flexShrink: 0, marginLeft: '16px',
                  transform: openFaq === i ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.25s ease'
                }} />
              </button>
              <div style={{
                maxHeight: openFaq === i ? '200px' : '0',
                overflow: 'hidden',
                transition: 'max-height 0.3s ease, padding 0.3s ease',
                padding: openFaq === i ? '0 24px 18px' : '0 24px'
              }}>
                <p className="body-sm mute" style={{ lineHeight: '1.7' }}>{faq.a}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {showCheckout && (
        <div className="modal-overlay" style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(16px)', zIndex: 9999 }}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="checkout-modal-title"
            style={{
              maxWidth: '880px',
              width: '94%',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '36px',
              position: 'relative',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
              background: 'rgba(10, 10, 12, 0.96)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Background Glow */}
            <div style={{
              position: 'absolute',
              top: '-150px',
              right: '-150px',
              width: '350px',
              height: '350px',
              background: checkoutPlan === 'Agency' ? 'radial-gradient(circle, rgba(255,128,31,0.15) 0%, rgba(255,128,31,0) 70%)' : 'radial-gradient(circle, rgba(59, 158, 255,0.15) 0%, rgba(59, 158, 255,0) 70%)',
              pointerEvents: 'none',
              zIndex: 1
            }}></div>

            {/* High Contrast Close Button */}
            <button
              type="button"
              onClick={() => setShowCheckout(false)}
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
              aria-label="Close modal"
            >
              <X size={20} strokeWidth={2.5} style={{ color: '#ffffff', flexShrink: 0 }} />
            </button>

            {checkoutSuccess ? (
              <div style={{ textAlign: 'center', padding: '40px 20px', zIndex: 2, position: 'relative' }}>
                <div style={{ background: 'rgba(17, 255, 153, 0.05)', width: '64px', height: '64px', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px', border: '1px solid rgba(17, 255, 153, 0.2)' }}>
                  <CheckCircle2 size={32} style={{ color: 'var(--accent-green)' }} />
                </div>
                <h3 className="heading-md" style={{ fontSize: '24px', letterSpacing: '-0.5px' }}>Request Received!</h3>
                <p className="body-sm mute mt-sm" style={{ lineHeight: '1.6', fontSize: '14px', maxWidth: '540px', margin: '12px auto 0' }}>
                  {checkoutMessage}
                </p>
              </div>
            ) : (
              <div style={{ zIndex: 2, position: 'relative' }}>
                <form onSubmit={handleCheckoutSubmit}>
                  {checkoutError && (
                    <div style={{ display: 'flex', gap: '8px', background: 'rgba(255, 32, 71, 0.08)', border: '1px solid rgba(255, 32, 71, 0.2)', padding: '10px 14px', borderRadius: '8px', marginBottom: '20px', color: 'var(--accent-red)', animation: 'fadeIn 0.2s ease-out' }} className="caption">
                      <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span style={{ lineHeight: '1.4' }}>{checkoutError}</span>
                    </div>
                  )}

                  {/* 2-Column Horizontal Layout Grid */}
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
                    gap: '32px',
                    alignItems: 'start'
                  }}>
                    
                    {/* LEFT COLUMN: Order Summary & Payment Method */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                      {/* Header & Plan Summary */}
                      <div>
                        <span style={{
                          background: checkoutPlan === 'Starter' ? 'rgba(59, 158, 255, 0.1)' : checkoutPlan === 'Agency' ? 'rgba(255, 128, 31, 0.15)' : 'rgba(17, 255, 153, 0.15)',
                          color: checkoutPlan === 'Starter' ? 'var(--accent-blue)' : checkoutPlan === 'Agency' ? 'var(--accent-orange)' : 'var(--accent-green)',
                          border: `1px solid ${checkoutPlan === 'Starter' ? 'rgba(59, 158, 255, 0.2)' : checkoutPlan === 'Agency' ? 'rgba(255, 128, 31, 0.3)' : 'rgba(17, 255, 153, 0.3)'}`,
                          padding: '4px 10px',
                          borderRadius: '99px',
                          fontSize: '10px',
                          textTransform: 'uppercase',
                          letterSpacing: '0.5px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontWeight: 500,
                          marginBottom: '8px'
                        }}>
                          <Sparkles size={10} /> Upgrade Account
                        </span>
                        <h3 id="checkout-modal-title" className="heading-md" style={{ fontSize: '24px', letterSpacing: '-0.5px' }}>
                          Checkout
                        </h3>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '12px', background: 'rgba(255,255,255,0.02)', padding: '14px 16px', borderRadius: '10px', border: '1px solid var(--hairline)' }}>
                          <div>
                            <p className="body-sm font-medium" style={{ color: 'var(--ink)' }}>Portaleap {checkoutPlan}</p>
                            <p className="caption mute">{isAnnual ? 'Billed Annually (20% Savings)' : 'Monthly Subscription'}</p>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <p className="heading-md" style={{ color: 'var(--ink)' }}>
                              {checkoutPlan === 'Starter' ? (isAnnual ? '₹415' : '₹499') : (isAnnual ? '₹1,000' : '₹1,200')}
                              <span className="caption mute" style={{ fontWeight: 'normal' }}>/mo</span>
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Payment Method Selector Tabs */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <label className="caption mute font-medium" style={{ textTransform: 'uppercase', letterSpacing: '0.5px', fontSize: '11px' }}>
                          Select Payment Method
                        </label>
                        
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                          <button
                            type="button"
                            onClick={() => setUpiMethod('card')}
                            style={{
                              padding: '10px 4px',
                              height: 'auto',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              gap: '6px',
                              textAlign: 'center',
                              borderRadius: '8px',
                              border: `1px solid ${upiMethod === 'card' ? 'var(--accent-blue)' : 'var(--hairline)'}`,
                              background: upiMethod === 'card' ? 'rgba(59, 158, 255, 0.12)' : 'rgba(255,255,255,0.02)',
                              color: upiMethod === 'card' ? 'var(--accent-blue)' : 'var(--ink)',
                              cursor: 'pointer',
                              transition: 'all 0.2s ease'
                            }}
                          >
                            <CreditCard size={18} style={{ color: upiMethod === 'card' ? 'var(--accent-blue)' : 'var(--mute)' }} />
                            <span className="body-sm font-semibold" style={{ fontSize: '11px' }}>Card / Razorpay</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setUpiMethod('qr')}
                            style={{
                              padding: '10px 4px',
                              height: 'auto',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              gap: '6px',
                              textAlign: 'center',
                              borderRadius: '8px',
                              border: `1px solid ${upiMethod === 'qr' ? 'var(--accent-blue)' : 'var(--hairline)'}`,
                              background: upiMethod === 'qr' ? 'rgba(59, 158, 255, 0.12)' : 'rgba(255,255,255,0.02)',
                              color: upiMethod === 'qr' ? 'var(--accent-blue)' : 'var(--ink)',
                              cursor: 'pointer',
                              transition: 'all 0.2s ease'
                            }}
                          >
                            <QrCode size={18} style={{ color: upiMethod === 'qr' ? 'var(--accent-blue)' : 'var(--mute)' }} />
                            <span className="body-sm font-semibold" style={{ fontSize: '11px' }}>Scan QR</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setUpiMethod('app')}
                            style={{
                              padding: '10px 4px',
                              height: 'auto',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              gap: '6px',
                              textAlign: 'center',
                              borderRadius: '8px',
                              border: `1px solid ${upiMethod === 'app' ? 'var(--accent-blue)' : 'var(--hairline)'}`,
                              background: upiMethod === 'app' ? 'rgba(59, 158, 255, 0.12)' : 'rgba(255,255,255,0.02)',
                              color: upiMethod === 'app' ? 'var(--accent-blue)' : 'var(--ink)',
                              cursor: 'pointer',
                              transition: 'all 0.2s ease'
                            }}
                          >
                            <Smartphone size={18} style={{ color: upiMethod === 'app' ? 'var(--accent-blue)' : 'var(--mute)' }} />
                            <span className="body-sm font-semibold" style={{ fontSize: '11px' }}>UPI App</span>
                          </button>
                        </div>

                            {(() => {
                              const calculatedAmount = checkoutPlan === 'Starter' ? (isAnnual ? 4990 : 499) : (isAnnual ? 12000 : 1200);
                              const formattedAmount = `${calculatedAmount}.00`;
                              const labelText = isAnnual ? `₹${calculatedAmount} INR (Annual)` : `₹${calculatedAmount} INR (Monthly)`;
                              const rawUpiParams = `pa=${UPI_ID}&pn=Murli%20Prajapati&am=${formattedAmount}&cu=INR&tn=Portaleap%20${checkoutPlan}%20${isAnnual ? 'Annual' : 'Monthly'}&mode=00&orgid=000000`;

                              const handleCopyUpi = () => {
                                if (UPI_ID) {
                                  navigator.clipboard.writeText(UPI_ID);
                                  setCopiedUpi(true);
                                  setTimeout(() => setCopiedUpi(false), 2000);
                                }
                              };

                              if (upiMethod === 'qr') {
                                return (
                                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--hairline)', padding: '16px', borderRadius: '10px' }}>
                                    <p className="caption mute text-center" style={{ fontSize: '11px', margin: 0 }}>Scan QR code using GooglePay, PhonePe, Paytm, or BHIM</p>
                                    
                                    <img 
                                      src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(`upi://pay?${rawUpiParams}`)}`}
                                      alt="UPI Payment QR Code" 
                                      style={{ width: '130px', height: '130px', border: '4px solid white', borderRadius: '4px' }} 
                                    />
                                    
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                                      <p className="body-sm font-semibold" style={{ color: 'var(--ink)', margin: 0 }}>UPI: {UPI_ID}</p>
                                      <button
                                        type="button"
                                        onClick={handleCopyUpi}
                                        className="button-ghost"
                                        style={{ padding: '2px 8px', fontSize: '10px', height: 'auto', border: '1px solid var(--hairline)', borderRadius: '4px' }}
                                      >
                                        {copiedUpi ? '✓ Copied' : '📋 Copy ID'}
                                      </button>
                                    </div>
                                    <p className="caption mute" style={{ fontSize: '11px', margin: 0 }}>Amount: {labelText}</p>
                                  </div>
                                );
                              } else if (upiMethod === 'app') {
                                return (
                                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--hairline)', padding: '16px', borderRadius: '10px' }}>
                                    <p className="caption mute text-center" style={{ fontSize: '11px', margin: 0 }}>Tap an app below to launch payment directly</p>
                                    
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', width: '100%', marginTop: '4px' }}>
                                      <a 
                                        href={`intent://pay?${rawUpiParams}#Intent;scheme=upi;package=com.google.android.apps.nbu.paisa.user;end`}
                                        className="button-outline"
                                        style={{ fontSize: '13px', padding: '10px 8px', height: 'auto', textDecoration: 'none', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', background: 'rgba(255,255,255,0.02)' }}
                                      >
                                        <span style={{ fontSize: '16px', fontWeight: 'bold' }}>G</span>
                                        Google Pay
                                      </a>
                                      <a 
                                        href={`upi://pay?${rawUpiParams}`}
                                        className="button-outline"
                                        style={{ fontSize: '13px', padding: '10px 8px', height: 'auto', textDecoration: 'none', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', background: 'rgba(255,255,255,0.02)' }}
                                      >
                                        <span style={{ fontSize: '16px', fontWeight: 'bold' }}>P</span>
                                        PhonePe
                                      </a>
                                      <a 
                                        href={`intent://pay?${rawUpiParams}#Intent;scheme=upi;package=net.one97.paytm;end`}
                                        className="button-outline"
                                        style={{ fontSize: '13px', padding: '10px 8px', height: 'auto', textDecoration: 'none', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', background: 'rgba(255,255,255,0.02)' }}
                                      >
                                        <span style={{ fontSize: '16px', fontWeight: 'bold' }}>Paytm</span>
                                      </a>
                                      <a 
                                        href={`upi://pay?${rawUpiParams}`}
                                        className="button-outline"
                                        style={{ fontSize: '13px', padding: '10px 8px', height: 'auto', textDecoration: 'none', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', background: 'rgba(255,255,255,0.02)' }}
                                      >
                                        <Smartphone size={16} style={{ color: 'var(--accent-blue)' }} />
                                        Other / iOS
                                      </a>
                                    </div>

                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px' }}>
                                      <p className="body-sm font-semibold" style={{ color: 'var(--ink)', margin: 0 }}>UPI: {UPI_ID}</p>
                                      <button
                                        type="button"
                                        onClick={handleCopyUpi}
                                        className="button-ghost"
                                        style={{ padding: '2px 8px', fontSize: '10px', height: 'auto', border: '1px solid var(--hairline)', borderRadius: '4px' }}
                                      >
                                        {copiedUpi ? '✓ Copied' : 'Copy ID'}
                                      </button>
                                    </div>
                                    <p className="caption mute" style={{ fontSize: '11px', margin: 0 }}>Amount: {labelText}</p>

                                    <div style={{ background: 'rgba(59, 158, 255, 0.05)', border: '1px solid rgba(59, 158, 255, 0.15)', borderRadius: '6px', padding: '8px 10px', width: '100%', marginTop: '4px' }}>
                                      <p className="caption mute" style={{ fontSize: '10px', margin: 0, color: 'var(--accent-blue)', lineHeight: '1.4' }}>
                                        <strong>UPI Lite Limit:</strong> If PhonePe shows a ₹200 limit (UPI Lite), tap <strong>Copy ID</strong> above, open PhonePe, tap <strong>To UPI ID</strong>, paste <code>{UPI_ID}</code>, and pay ₹{calculatedAmount}.
                                      </p>
                                    </div>
                                  </div>
                                );
                              } else {
                                const rzpLink = checkoutPlan === 'Starter' ? RAZORPAY_STARTER_LINK : RAZORPAY_STARTER_LINK;
                                return (
                                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--hairline)', padding: '18px', borderRadius: '10px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--mute)', fontSize: '13px' }}>
                                      <CreditCard size={18} style={{ color: 'var(--accent-blue)' }} />
                                      <span className="font-semibold" style={{ color: 'var(--ink)' }}>Razorpay Direct Card Payment</span>
                                    </div>

                                    {/* Direct Razorpay Launch Button */}
                                    <a 
                                      href={rzpLink} 
                                      target="_blank" 
                                      rel="noopener noreferrer" 
                                      className="button-primary w-full" 
                                      style={{ 
                                        display: 'flex', 
                                        alignItems: 'center', 
                                        justifyContent: 'center', 
                                        gap: '8px', 
                                        background: 'linear-gradient(135deg, #0c2340 0%, #1d4ed8 100%)', 
                                        color: 'white',
                                        padding: '14px 16px',
                                        borderRadius: '8px',
                                        fontWeight: 600,
                                        fontSize: '13px',
                                        textDecoration: 'none',
                                        boxShadow: '0 4px 14px rgba(29, 78, 216, 0.3)'
                                      }}
                                    >
                                      Open Razorpay Checkout Link <ExternalLink size={14} />
                                    </a>

                                    <p className="caption mute text-center" style={{ fontSize: '11px', margin: 0, lineHeight: '1.5' }}>
                                      Tap the button above to pay securely via Credit Card, Debit Card, NetBanking, or Wallet on Razorpay.
                                    </p>
                                    
                                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'center', margin: '2px 0' }}>
                                      {['VISA', 'MasterCard', 'RuPay', 'NetBanking', 'Amex'].map((brand) => (
                                        <span key={brand} style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--hairline)', padding: '3px 7px', borderRadius: '4px', fontSize: '10px', fontWeight: 600, color: 'var(--ink)' }}>
                                          {brand}
                                        </span>
                                      ))}
                                    </div>

                                    <div style={{ width: '100%', background: 'rgba(17, 255, 153, 0.04)', border: '1px solid rgba(17, 255, 153, 0.15)', borderRadius: '6px', padding: '8px 10px', textAlign: 'center' }}>
                                      <p className="caption mute" style={{ fontSize: '10px', margin: 0, color: 'var(--accent-green)', lineHeight: '1.4' }}>
                                        256-bit Encrypted Razorpay Checkout • Instant Settlement
                                      </p>
                                    </div>
                                  </div>
                                );
                              }
                            })()}
                      </div>

                      {/* Security Badge */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 14px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px solid var(--hairline)' }}>
                        <Shield size={14} style={{ color: 'var(--accent-green)', flexShrink: 0 }} />
                        <p className="caption mute" style={{ fontSize: '11px', margin: 0 }}>Payments are encrypted and securely processed.</p>
                      </div>
                    </div>

                    {/* RIGHT COLUMN: Verification & Transaction Form */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      {upiMethod === 'card' ? (
                        <>
                          {/* Card Details Inputs */}
                          <div style={{ 
                            background: 'rgba(255, 255, 255, 0.02)', 
                            border: '1px solid var(--hairline-strong)', 
                            borderRadius: '10px', 
                            padding: '16px', 
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '14px'
                          }}>
                            <span style={{ fontWeight: 600, color: 'var(--ink)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <CreditCard size={16} style={{ color: 'var(--accent-blue)' }} /> Debit / Credit Card Information:
                            </span>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                              <label htmlFor="card-holder" className="caption mute font-medium">Cardholder Name</label>
                              <input
                                type="text"
                                id="card-holder"
                                className="text-input"
                                placeholder="Full Name on Card"
                                value={cardHolder}
                                onChange={(e) => setCardHolder(e.target.value)}
                                disabled={checkoutLoading}
                                required
                                style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', height: '40px' }}
                              />
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                              <label htmlFor="card-number" className="caption mute font-medium">Card Number</label>
                              <input
                                type="text"
                                id="card-number"
                                className="text-input"
                                placeholder="4532 •••• •••• 8901"
                                value={cardNumber}
                                onChange={(e) => {
                                  const digits = e.target.value.replace(/\D/g, '').slice(0, 16);
                                  const formatted = digits.match(/.{1,4}/g)?.join(' ') || digits;
                                  setCardNumber(formatted);
                                }}
                                disabled={checkoutLoading}
                                required
                                style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', fontFamily: 'monospace', letterSpacing: '1px', height: '40px' }}
                              />
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                <label htmlFor="card-expiry" className="caption mute font-medium">Expiry (MM/YY)</label>
                                <input
                                  type="text"
                                  id="card-expiry"
                                  className="text-input"
                                  placeholder="MM / YY"
                                  value={cardExpiry}
                                  onChange={(e) => {
                                    const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                                    if (digits.length >= 3) {
                                      setCardExpiry(`${digits.slice(0, 2)}/${digits.slice(2)}`);
                                    } else {
                                      setCardExpiry(digits);
                                    }
                                  }}
                                  disabled={checkoutLoading}
                                  required
                                  style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', fontFamily: 'monospace', height: '40px' }}
                                />
                              </div>

                              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                <label htmlFor="card-cvv" className="caption mute font-medium">CVV Code</label>
                                <input
                                  type="password"
                                  id="card-cvv"
                                  className="text-input"
                                  placeholder="•••"
                                  maxLength={4}
                                  value={cardCvv}
                                  onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                                  disabled={checkoutLoading}
                                  required
                                  style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', fontFamily: 'monospace', height: '40px' }}
                                />
                              </div>
                            </div>
                          </div>

                          {/* Submit Button for Card */}
                          <button
                            type="submit"
                            className="button-primary w-full"
                            disabled={checkoutLoading}
                            style={{
                              height: '46px',
                              marginTop: '8px',
                              background: checkoutPlan === 'Agency' ? 'var(--accent-orange)' : 'var(--primary)',
                              color: checkoutPlan === 'Agency' ? 'black' : 'var(--primary-on)',
                              fontWeight: 600,
                              boxShadow: checkoutPlan === 'Agency' ? '0 0 20px rgba(255,128,31,0.2)' : 'none',
                              cursor: 'pointer'
                            }}
                          >
                            {checkoutLoading ? 'Authorizing Card Payment...' : `Pay ${checkoutPlan === 'Starter' ? (isAnnual ? '₹4,990' : '₹499') : (isAnnual ? '₹12,000' : '₹1,200')} via Card`}
                          </button>
                        </>
                      ) : (
                        <>
                          {/* 3-Step Verification Guide for UPI */}
                          <div style={{ 
                            background: 'rgba(255, 255, 255, 0.02)', 
                            border: '1px solid var(--hairline-strong)', 
                            borderRadius: '10px', 
                            padding: '16px', 
                            fontSize: '12px', 
                            color: 'var(--mute)', 
                            lineHeight: '1.6',
                            textAlign: 'left'
                          }}>
                            <span style={{ fontWeight: 600, color: 'var(--ink)', display: 'block', marginBottom: '8px' }}>3-Step Verification & Activation:</span>
                            <ol style={{ paddingLeft: '16px', margin: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                              <li><strong>1. Transfer:</strong> Scan the QR or use a UPI app link on the left to transfer plan amount.</li>
                              <li><strong>2. Retrieve UTR:</strong> Find the 12-digit UPI transaction reference (UTR) on your payment receipt.</li>
                              <li><strong>3. Submit:</strong> Enter your name & UTR code below to instantly register your activation request.</li>
                            </ol>
                          </div>

                          {/* Input Fields for UPI */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                              <label htmlFor="payer-name" className="caption mute font-medium">Payer Name</label>
                              <input
                                type="text"
                                id="payer-name"
                                className="text-input"
                                placeholder="Your Full Name"
                                value={upiPayerName}
                                onChange={(e) => setUpiPayerName(e.target.value)}
                                disabled={checkoutLoading}
                                required={upiMethod !== null}
                                style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', height: '40px' }}
                              />
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                              <label htmlFor="transaction-id" className="caption mute font-medium">Transaction ID (UTR / Reference Number)</label>
                              <input
                                type="text"
                                id="transaction-id"
                                className="text-input"
                                placeholder="12-digit numeric reference"
                                value={upiTxId}
                                onChange={(e) => setUpiTxId(e.target.value.replace(/\D/g, ''))}
                                disabled={checkoutLoading}
                                required={upiMethod !== null}
                                style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', fontFamily: 'monospace', letterSpacing: '1px', height: '40px' }}
                              />
                            </div>
                          </div>

                          {/* Submit Button for UPI */}
                          <button
                            type="submit"
                            className="button-primary w-full"
                            disabled={checkoutLoading || !upiMethod}
                            style={{
                              height: '46px',
                              marginTop: '8px',
                              background: checkoutPlan === 'Agency' ? 'var(--accent-orange)' : 'var(--primary)',
                              color: checkoutPlan === 'Agency' ? 'black' : 'var(--primary-on)',
                              fontWeight: 600,
                              boxShadow: checkoutPlan === 'Agency' ? '0 0 20px rgba(255,128,31,0.2)' : 'none',
                              opacity: !upiMethod ? 0.6 : 1,
                              cursor: !upiMethod ? 'not-allowed' : 'pointer'
                            }}
                          >
                            {checkoutLoading ? 'Processing Securely...' : !upiMethod ? 'Select Payment Method on Left' : 'Submit UPI Transaction'}
                          </button>
                        </>
                      )}
                    </div>

                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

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
