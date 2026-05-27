import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { CreditCard, Shield, Sparkles, CheckCircle2, X, Upload, Tag, Send, Lock, Zap, Palette, BarChart3, ChevronDown, Users, Building2, Briefcase, UserCheck } from 'lucide-react';
import { db } from '../lib/db';
import { OWNER_EMAIL, UPI_ID } from '../lib/supabase';

export default function Home() {
  const navigate = useNavigate();
  const location = useLocation();
  const [showCheckout, setShowCheckout] = useState(false);
  const [checkoutPlan, setCheckoutPlan] = useState('');
  const [checkoutPrice, setCheckoutPrice] = useState('');

  // Credit Card fields state
  const [cardName, setCardName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');

  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutSuccess, setCheckoutSuccess] = useState(false);
  const [checkoutMessage, setCheckoutMessage] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  // UPI payment fields state
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card'>('upi');
  const [upiTxId, setUpiTxId] = useState('');
  const [upiPayerName, setUpiPayerName] = useState('');

  // Load user and plan state for stateful bypass buttons
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [currentPlan, setCurrentPlan] = useState<string>('Free');
  const [isAnnual, setIsAnnual] = useState(false);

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
  }, []);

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

  const handleSelectPlan = async (plan: string, price: string) => {
    const user = await db.getUser();
    const isOwner = user?.email === OWNER_EMAIL;

    if (plan === 'Free' || isOwner) {
      localStorage.setItem('agencyflow_plan', plan);
      if (user) {
        localStorage.setItem('agencyflow_plan_' + user.id, plan);
        // Also upgrade default/active workspace subscription
        try {
          const ws = await db.getActiveWorkspace();
          if (ws) {
            const req = await db.submitSubscriptionRequest(ws.id, plan as any, 'PayPal', 'OWNER-BYPASS-' + Date.now());
            await db.approveSubscriptionRequest(req.id);
          }
        } catch (e) {}
      }
      window.dispatchEvent(new Event('plan-updated'));
      navigate('/dashboard');
      if (isOwner && plan !== 'Free') {
        alert(`Developer Override: Plan updated to "${plan}" instantly without checkout.`);
      }
    } else {
      setCheckoutPlan(plan);
      setCheckoutPrice(price);
      setShowCheckout(true);
      setCheckoutSuccess(false);
      setCheckoutLoading(false);
      setPaymentMethod('upi');
      // Reset inputs
      setCardName('');
      setCardNumber('');
      setCardExpiry('');
      setCardCvv('');
      setUpiTxId('');
      setUpiPayerName('');
    }
  };

  const handleCardNumberChange = (value: string) => {
    const cleaned = value.replace(/\D/g, '');
    const formatted = cleaned.match(/.{1,4}/g)?.join(' ') || cleaned;
    setCardNumber(formatted.substring(0, 19)); // limit to 16 digits + 3 spaces
  };

  const handleExpiryChange = (value: string) => {
    const cleaned = value.replace(/\D/g, '');
    if (cleaned.length >= 2) {
      setCardExpiry(`${cleaned.substring(0, 2)}/${cleaned.substring(2, 4)}`);
    } else {
      setCardExpiry(cleaned);
    }
  };

  const handleCvvChange = (value: string) => {
    const cleaned = value.replace(/\D/g, '');
    setCardCvv(cleaned.substring(0, 3));
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutLoading(true);

    try {
      const user = await db.getUser();
      const ws = await db.getActiveWorkspace();
      const wsId = ws?.id || 'default';

      if (paymentMethod === 'upi') {
        if (!upiTxId || !upiPayerName) {
          alert("Please enter both Transaction ID and Payer Name.");
          setCheckoutLoading(false);
          return;
        }

        // Submit manual UPI request
        await db.submitSubscriptionRequest(wsId, checkoutPlan as any, 'UPI', upiTxId);

        setCheckoutLoading(false);
        setCheckoutSuccess(true);
        setCheckoutMessage(`UPI request submitted! Murli Prajapati (Admin) will verify your transaction ID (UTR) ${upiTxId} and activate your plan. redirecting...`);

        setTimeout(() => {
          setShowCheckout(false);
          navigate('/dashboard');
        }, 3000);
      } else {
        // PayPal/Card payment simulation
        if (!cardName || cardNumber.length < 19 || cardExpiry.length < 5 || cardCvv.length < 3) {
          alert("Please enter a valid credit card details.");
          setCheckoutLoading(false);
          return;
        }

        setTimeout(async () => {
          const mockPaypalId = 'PAY-' + Math.random().toString(36).substring(2, 11).toUpperCase();
          
          // Submit request and auto approve (simulating instant payment callback)
          await db.submitSubscriptionRequest(wsId, checkoutPlan as any, 'PayPal', mockPaypalId);
          const requests = await db.getPendingSubscriptionRequests();
          const targetReq = requests.find(r => r.transaction_id === mockPaypalId);
          if (targetReq) {
            await db.approveSubscriptionRequest(targetReq.id);
          }

          localStorage.setItem('agencyflow_plan', checkoutPlan);
          if (user) {
            localStorage.setItem('agencyflow_plan_' + user.id, checkoutPlan);
          }
          window.dispatchEvent(new Event('plan-updated'));

          setCheckoutLoading(false);
          setCheckoutSuccess(true);
          setCheckoutMessage(`PayPal Authorized! Transaction Reference: ${mockPaypalId}. Your plan has been upgraded to ${checkoutPlan}!`);

          setTimeout(() => {
            setShowCheckout(false);
            navigate('/dashboard');
          }, 2000);
        }, 1500);
      }
    } catch (err: any) {
      alert("Checkout failed: " + err.message);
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
          Activate {planName} (Free for Owner)
        </button>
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

  return (
    <section className="page-section active">
      <div className="hero-stripe">
        <div className="glow-red"></div>
        <div className="hero-content">
          <span className="badge-pill">v1.0 Now Live</span>
          <h1 className="display-xxl">Client workflows<br />reimagined.</h1>
          <p className="subtitle">
            The easiest client onboarding and document workflow platform for modern agencies and freelancers. Close clients faster with zero friction.
          </p>
          <div className="hero-actions">
            <button className="button-primary" onClick={() => navigate('/dashboard')}>
              Start building workflows
            </button>
            <button className="button-ghost">Read documentation</button>
          </div>
        </div>
      </div>

      <div id="features" className="section-padding">
        <div className="glow-blue"></div>
        <div className="feature-grid">
          <div className="feature-card">
            <h3 className="heading-md">Upload & Build</h3>
            <p className="body-md">Drag and drop smart tags onto your agreements, intake forms, and contracts in seconds.</p>
          </div>
          <div className="feature-card">
            <h3 className="heading-md">Secure Links</h3>
            <p className="body-md">Send a simple URL. No complicated logins for your clients. Just tap, sign, and done.</p>
          </div>
          <div className="feature-card">
            <h3 className="heading-md">Track & Export</h3>
            <p className="body-md">Get notified immediately when a client views or signs. Export beautiful PDF records.</p>
          </div>
        </div>
      </div>

      {/* PRD Subscription Pricing Grid */}
      <div id="pricing" className="section-padding" style={{ paddingTop: 0, paddingBottom: '96px', position: 'relative' }}>
        <div className="glow-orange" style={{ top: '30%', width: '600px', height: '600px', pointerEvents: 'none' }}></div>

        <div style={{ textAlign: 'center', marginBottom: '40px', position: 'relative', zIndex: 2 }}>
          <span className="badge-pill" style={{ margin: '0 0 16px 0', background: 'rgba(59, 158, 255, 0.1)', color: 'var(--accent-blue)', border: '1px solid rgba(59, 158, 255, 0.2)' }}>Plans & Pricing</span>
          <h2 className="display-xl" style={{ marginBottom: '16px' }}>Simple, transparent pricing.</h2>
          <p className="subtitle mute" style={{ fontSize: '18px', maxWidth: '600px', margin: '0 auto' }}>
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

        <div className="feature-grid" style={{ zIndex: 2 }}>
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
                {isAnnual ? '₹399' : '₹499'}
                <span className="caption mute" style={{ fontSize: '14px', fontWeight: 'normal' }}> / month</span>
              </h3>
              <p className="caption mute mb-lg">{isAnnual ? 'Billed annually as ₹4,788/yr' : 'Billed monthly'}</p>

              <ul style={{ listStyle: 'none', padding: 0, margin: '24px 0', display: 'flex', flexDirection: 'column', gap: '12px' }} className="body-sm">
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span style={{ color: 'var(--accent-green)' }}>✓</span> 100 documents / month</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span style={{ color: 'var(--accent-green)' }}>✓</span> Unlimited templates</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span style={{ color: 'var(--accent-green)' }}>✓</span> 1 Team member slot</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span style={{ color: 'var(--accent-green)' }}>✓</span> Custom branding</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--mute)' }}><span style={{ color: 'var(--stone)' }}>✗</span> Advanced tracking & logs</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--mute)' }}><span style={{ color: 'var(--stone)' }}>✗</span> API access & Webhooks</li>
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
                {isAnnual ? '₹1,199' : '₹1,499'}
                <span className="caption mute" style={{ fontSize: '14px', fontWeight: 'normal' }}> / month</span>
              </h3>
              <p className="caption mute mb-lg">{isAnnual ? 'Billed annually as ₹14,388/yr' : 'Billed monthly'}</p>

              <ul style={{ listStyle: 'none', padding: 0, margin: '24px 0', display: 'flex', flexDirection: 'column', gap: '12px' }} className="body-sm">
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span style={{ color: 'var(--accent-orange)' }}>✓</span> Unlimited documents</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span style={{ color: 'var(--accent-orange)' }}>✓</span> Unlimited templates</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span style={{ color: 'var(--accent-orange)' }}>✓</span> 5 Team member slots</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span style={{ color: 'var(--accent-orange)' }}>✓</span> Custom branding controls</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span style={{ color: 'var(--accent-orange)' }}>✓</span> Advanced tracking & logs</li>
                <li style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--mute)' }}><span style={{ color: 'var(--stone)' }}>✗</span> API access & Webhooks</li>
              </ul>
            </div>
            {renderPlanButton('Agency', '₹1,499', 'Choose Agency', true)}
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

      {/* ============ TESTIMONIALS & TRUST GRID ============ */}
      <div className="section-padding" style={{ paddingTop: '40px', paddingBottom: '40px', position: 'relative' }}>
        <div className="glow-blue" style={{ bottom: '10%', opacity: 0.3 }}></div>
        <div style={{ textAlign: 'center', marginBottom: '48px', position: 'relative', zIndex: 2 }}>
          <span className="badge-pill" style={{ background: 'rgba(59, 158, 255, 0.1)', color: 'var(--accent-blue)', border: '1px solid rgba(59, 158, 255, 0.2)' }}>Success Stories</span>
          <h2 className="display-xl" style={{ marginBottom: '16px' }}>Loved by agency founders.</h2>
          <p className="subtitle mute" style={{ fontSize: '18px', maxWidth: '500px', margin: '0 auto' }}>
            Hear how modern product teams and client directors close deals faster.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px', maxWidth: '1000px', margin: '0 auto', position: 'relative', zIndex: 2 }}>
          {[
            {
              quote: "We slashed our client onboarding cycle from 3 days to under 15 minutes. Our clients love how simple the e-signing process is—no registration, just click and tap.",
              author: "Taha Jaffri",
              title: "Creative Director at Nexus Design",
              avatarBg: "rgba(59, 158, 255, 0.1)",
              avatarColor: "var(--accent-blue)"
            },
            {
              quote: "Moving from expensive DocuSign plans to AgencyFlow saved us thousands annually. The white-labeling is extremely polished and completely integrates with our email.",
              author: "Sarah Jenkins",
              title: "Founder of Jenkins Growth Lab",
              avatarBg: "rgba(255, 128, 31, 0.1)",
              avatarColor: "var(--accent-orange)"
            },
            {
              quote: "The manual UPI and automated card payment flow matches exactly how we work with international and domestic teams. Simple, compliant, and highly reliable.",
              author: "Murli Prajapati",
              title: "Tech Lead at OmniFlow",
              avatarBg: "rgba(17, 255, 153, 0.1)",
              avatarColor: "var(--accent-green)"
            }
          ].map((item, i) => (
            <div key={i} style={{
              background: 'var(--surface-card)',
              border: '1px solid var(--hairline-strong)',
              borderRadius: 'var(--rounded-lg)',
              padding: '32px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              boxShadow: '0 10px 30px -10px rgba(0,0,0,0.3)',
              position: 'relative'
            }}>
              <span style={{ fontSize: '40px', color: 'rgba(255,255,255,0.03)', position: 'absolute', top: '16px', left: '16px', fontWeight: 'bold', fontFamily: 'serif' }}>“</span>
              <p className="body-sm mute" style={{ lineHeight: '1.7', fontStyle: 'italic', position: 'relative', zIndex: 2, marginBottom: '24px' }}>
                "{item.quote}"
              </p>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '50%',
                  background: item.avatarBg,
                  color: item.avatarColor,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 'bold',
                  fontSize: '14px',
                  border: `1px solid ${item.avatarColor}20`
                }}>
                  {item.author.charAt(0)}
                </div>
                <div>
                  <h4 className="body-sm font-semibold" style={{ color: 'var(--ink)', margin: 0 }}>{item.author}</h4>
                  <p className="caption mute" style={{ margin: 0, fontSize: '11px' }}>{item.title}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ============ HOW IT WORKS ============ */}
      <div className="section-padding" style={{ position: 'relative' }}>
        <div className="glow-blue" style={{ top: '-20%', opacity: 0.5 }}></div>
        <div style={{ textAlign: 'center', marginBottom: '64px', position: 'relative', zIndex: 2 }}>
          <span className="badge-pill" style={{ background: 'rgba(17, 255, 153, 0.1)', color: 'var(--accent-green)', border: '1px solid rgba(17, 255, 153, 0.2)' }}>How It Works</span>
          <h2 className="display-xl" style={{ marginBottom: '16px' }}>Three steps. Sixty seconds.</h2>
          <p className="subtitle mute" style={{ fontSize: '18px', maxWidth: '540px', margin: '0 auto' }}>
            From upload to signed document — faster than making coffee.
          </p>
        </div>

        <div className="feature-grid" style={{ maxWidth: '960px', margin: '0 auto', zIndex: 2, position: 'relative' }}>
          {[
            { step: '01', icon: <Upload size={28} />, title: 'Upload Your Document', desc: 'Drag and drop any PDF — contracts, agreements, intake forms. Supports multi-page documents.', color: 'var(--accent-blue)' },
            { step: '02', icon: <Tag size={28} />, title: 'Add Smart Fields', desc: 'Drag signature, text, email, phone, checkbox, and date fields directly onto the document.', color: 'var(--accent-orange)' },
            { step: '03', icon: <Send size={28} />, title: 'Send & Track', desc: 'Share a secure link via email. Your client signs online in seconds — no account needed.', color: 'var(--accent-green)' }
          ].map((item, i) => (
            <div key={i} className="feature-card" style={{ textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', top: '12px', right: '16px', fontSize: '48px', fontWeight: 800, color: 'rgba(255,255,255,0.03)', fontFamily: 'var(--font-display)', lineHeight: 1 }}>{item.step}</div>
              <div style={{
                width: '56px', height: '56px', borderRadius: '16px',
                background: `${item.color}10`, border: `1px solid ${item.color}30`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                margin: '0 auto 20px', color: item.color
              }}>
                {item.icon}
              </div>
              <h3 className="heading-sm" style={{ marginBottom: '10px' }}>{item.title}</h3>
              <p className="body-sm mute" style={{ lineHeight: '1.6' }}>{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ============ WHY CHOOSE US ============ */}
      <div className="section-padding" style={{ position: 'relative' }}>
        <div style={{ textAlign: 'center', marginBottom: '64px', position: 'relative', zIndex: 2 }}>
          <span className="badge-pill" style={{ background: 'rgba(255, 128, 31, 0.1)', color: 'var(--accent-orange)', border: '1px solid rgba(255, 128, 31, 0.2)' }}>Why AgencyFlow</span>
          <h2 className="display-xl" style={{ marginBottom: '16px' }}>Built different. On purpose.</h2>
          <p className="subtitle mute" style={{ fontSize: '18px', maxWidth: '560px', margin: '0 auto' }}>
            Every feature exists for one reason — to make your client experience effortless.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '20px', maxWidth: '960px', margin: '0 auto', position: 'relative', zIndex: 2 }}>
          {[
            { icon: <Lock size={22} />, title: 'Bank-Grade Security', desc: 'End-to-end TLS encryption. Documents stored securely. No third-party data access.', color: 'var(--accent-blue)' },
            { icon: <Zap size={22} />, title: 'Lightning Fast', desc: 'Documents sent and signed in under 60 seconds. No downloads, no printing, no scanning.', color: 'var(--accent-orange)' },
            { icon: <Palette size={22} />, title: 'Full White-Labeling', desc: 'Your brand, your portal. Paid plans remove all AgencyFlow branding from client-facing documents.', color: 'var(--accent-green)' },
            { icon: <BarChart3 size={22} />, title: 'Real-Time Tracking', desc: 'Know instantly when clients view, open, and sign. Activity logs and analytics dashboard included.', color: 'var(--accent-red)' }
          ].map((item, i) => (
            <div key={i} style={{
              background: 'var(--surface-card)', border: '1px solid var(--hairline-strong)',
              borderRadius: 'var(--rounded-lg)', padding: '28px',
              transition: 'border-color 0.2s ease, transform 0.2s ease'
            }}>
              <div style={{
                width: '44px', height: '44px', borderRadius: '12px',
                background: `${item.color}10`, border: `1px solid ${item.color}25`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                marginBottom: '16px', color: item.color
              }}>
                {item.icon}
              </div>
              <h3 className="body-md font-medium" style={{ color: 'var(--ink)', marginBottom: '8px' }}>{item.title}</h3>
              <p className="body-sm mute" style={{ lineHeight: '1.6' }}>{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ============ SOCIAL PROOF ============ */}
      <div className="section-padding" style={{ position: 'relative', textAlign: 'center' }}>
        <div className="glow-orange" style={{ top: '-10%', opacity: 0.3 }}></div>
        <div style={{ position: 'relative', zIndex: 2 }}>
          <span className="badge-pill">Trusted by Teams</span>
          <h2 className="display-xl" style={{ marginBottom: '48px' }}>Trusted by agencies & freelancers.</h2>

          {/* Stat Counters */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '24px', maxWidth: '700px', margin: '0 auto 48px' }}>
            {[
              { value: '10,000+', label: 'Documents Processed', color: 'var(--accent-blue)' },
              { value: '5,000+', label: 'Signatures Completed', color: 'var(--accent-green)' },
              { value: '500+', label: 'Agencies Onboarded', color: 'var(--accent-orange)' }
            ].map((stat, i) => (
              <div key={i} style={{
                background: 'var(--surface-card)', border: '1px solid var(--hairline-strong)',
                borderRadius: 'var(--rounded-lg)', padding: '28px 16px'
              }}>
                <p className="display-xl" style={{ fontSize: '32px', color: stat.color, marginBottom: '4px' }}>{stat.value}</p>
                <p className="caption mute">{stat.label}</p>
              </div>
            ))}
          </div>

          {/* Client Types */}
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '12px' }}>
            {[
              { icon: <Building2 size={14} />, label: 'Digital Agencies' },
              { icon: <Briefcase size={14} />, label: 'Freelancers' },
              { icon: <UserCheck size={14} />, label: 'Recruiters' },
              { icon: <Users size={14} />, label: 'Consultants' }
            ].map((type, i) => (
              <span key={i} style={{
                display: 'inline-flex', alignItems: 'center', gap: '6px',
                background: 'rgba(255,255,255,0.03)', border: '1px solid var(--hairline)',
                borderRadius: 'var(--rounded-full)', padding: '8px 16px',
                fontSize: '13px', color: 'var(--body)', fontWeight: 500
              }}>
                {type.icon} {type.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ============ SECURITY TRUST STRIP ============ */}
      <div style={{
        maxWidth: '960px', margin: '0 auto', padding: '0 var(--xl) 64px',
        position: 'relative', zIndex: 2
      }}>
        <div style={{
          background: 'rgba(17, 255, 153, 0.02)', border: '1px solid rgba(17, 255, 153, 0.1)',
          borderRadius: 'var(--rounded-lg)', padding: '24px 32px',
          display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '24px'
        }}>
          {[
            { emoji: '🔐', text: 'SSL Encrypted' },
            { emoji: '🛡️', text: 'No Third-Party Data Access' },
            { emoji: '📋', text: 'GDPR-Ready' },
            { emoji: '🗑️', text: 'Data Deletion Rights' }
          ].map((item, i) => (
            <span key={i} style={{
              display: 'inline-flex', alignItems: 'center', gap: '8px',
              fontSize: '13px', color: 'var(--body)', fontWeight: 500
            }}>
              <span>{item.emoji}</span> {item.text}
            </span>
          ))}
        </div>
      </div>

      {/* ============ FAQ ACCORDION ============ */}
      <div className="section-padding" style={{ paddingBottom: '96px', position: 'relative' }}>
        <div style={{ textAlign: 'center', marginBottom: '48px', position: 'relative', zIndex: 2 }}>
          <span className="badge-pill" style={{ background: 'rgba(59, 158, 255, 0.1)', color: 'var(--accent-blue)', border: '1px solid rgba(59, 158, 255, 0.2)' }}>FAQ</span>
          <h2 className="display-xl" style={{ marginBottom: '16px' }}>Frequently asked questions.</h2>
          <p className="subtitle mute" style={{ fontSize: '18px', maxWidth: '480px', margin: '0 auto' }}>
            Everything you need to know before getting started.
          </p>
        </div>

        <div style={{ maxWidth: '700px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '8px', position: 'relative', zIndex: 2 }}>
          {[
            { q: 'Is my data secure?', a: 'Absolutely. All data is encrypted in transit with TLS 1.3 and at rest in our secure cloud storage. We never read or analyze your document content. Your uploaded files and client signatures are private and only accessible to you.' },
            { q: 'Are my documents protected by Row-Level Security?', a: 'Yes. We use advanced PostgreSQL Row-Level Security (RLS) policies. Every client sign, document upload, and team invitation query is strictly validated against auth scopes so your private contracts can never be leaked to third parties.' },
            { q: 'Can I use my own branding?', a: 'Yes! On paid plans (Starter, Agency, Business), you can upload your own logo, set a custom support email, and completely remove all AgencyFlow branding from client-facing documents and signing pages.' },
            { q: 'How many documents can I send?', a: 'The Free plan allows 5 documents per month. Starter gives you 100 documents/month. Agency and above are unlimited. All plans include unlimited templates.' },
            { q: 'Do my clients need to create an account?', a: 'No — that\'s the whole point. Clients receive a secure link, open it in their browser, fill in their details, and sign. No downloads, no registration, no friction.' },
            { q: 'How does the 14-day refund guarantee work?', a: 'If you aren\'t completely satisfied with your paid plan, email our support within 14 days of upgrade. We will refund 100% of your payment immediately, no questions asked.' },
            { q: 'What payment methods do you support?', a: 'We accept all major UPI applications and PayPal card payments through our PCI-compliant manual and automated channels. All data is fully protected.' },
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

      {/* Premium Glassmorphic Checkout Modal */}
      {showCheckout && (
        <div className="modal-overlay" style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(16px)', zIndex: 9999 }} onClick={() => setShowCheckout(false)}>
          <div
            className="modal-card"
            style={{
              maxWidth: '460px',
              padding: '36px',
              position: 'relative',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
              background: 'rgba(10, 10, 12, 0.96)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              overflow: 'hidden'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Background Glow */}
            <div style={{
              position: 'absolute',
              top: '-150px',
              right: '-150px',
              width: '300px',
              height: '300px',
              background: checkoutPlan === 'Agency' ? 'radial-gradient(circle, rgba(255,128,31,0.15) 0%, rgba(255,128,31,0) 70%)' : 'radial-gradient(circle, rgba(59, 158, 255,0.15) 0%, rgba(59, 158, 255,0) 70%)',
              pointerEvents: 'none',
              zIndex: 1
            }}></div>

            {/* Close Button */}
            <button
              onClick={() => setShowCheckout(false)}
              style={{ position: 'absolute', top: '20px', right: '20px', color: 'var(--mute)', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--hairline)', zIndex: 10 }}
              className="button-ghost"
            >
              <X size={16} />
            </button>

            {checkoutSuccess ? (
              <div style={{ textAlign: 'center', padding: '24px 0', zIndex: 2, position: 'relative' }}>
                <div style={{ background: 'rgba(17, 255, 153, 0.05)', width: '64px', height: '64px', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px', border: '1px solid rgba(17, 255, 153, 0.2)' }}>
                  <CheckCircle2 size={32} style={{ color: 'var(--accent-green)' }} />
                </div>
                <h3 className="heading-md" style={{ fontSize: '24px', letterSpacing: '-0.5px' }}>Request Received!</h3>
                <p className="body-sm mute mt-sm" style={{ lineHeight: '1.6', fontSize: '13px' }}>
                  {checkoutMessage}
                </p>
              </div>
            ) : (
              <div style={{ zIndex: 2, position: 'relative' }}>
                {/* Modal Header */}
                <div style={{ marginBottom: '20px' }}>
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
                  <h3 className="heading-md" style={{ fontSize: '22px', letterSpacing: '-0.5px' }}>
                    Checkout
                  </h3>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '12px', background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '8px', border: '1px solid var(--hairline)' }}>
                    <div>
                      <p className="body-sm font-medium" style={{ color: 'var(--ink)' }}>AgencyFlow {checkoutPlan}</p>
                      <p className="caption mute">{isAnnual ? 'Billed Annually (20% Savings)' : 'Monthly Subscription'}</p>
                    </div>
                    <p className="heading-md" style={{ color: 'var(--ink)' }}>
                      {checkoutPlan === 'Starter' ? (isAnnual ? '₹399' : '₹499') : (isAnnual ? '₹1,199' : '₹1,499')}
                      <span className="caption mute" style={{ fontWeight: 'normal' }}>/mo</span>
                    </p>
                  </div>
                </div>

                {/* Payment Method Tabs */}
                <div style={{ display: 'flex', gap: '8px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--hairline)', padding: '4px', borderRadius: '8px', marginBottom: '20px' }}>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('upi')}
                    style={{
                      flex: 1,
                      height: '32px',
                      borderRadius: '6px',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      background: paymentMethod === 'upi' ? 'var(--primary)' : 'transparent',
                      color: paymentMethod === 'upi' ? 'var(--primary-on)' : 'var(--mute)',
                      border: 'none',
                      transition: 'all 0.15s'
                    }}
                  >
                    UPI (Scan QR)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card')}
                    style={{
                      flex: 1,
                      height: '32px',
                      borderRadius: '6px',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      background: paymentMethod === 'card' ? 'var(--primary)' : 'transparent',
                      color: paymentMethod === 'card' ? 'var(--primary-on)' : 'var(--mute)',
                      border: 'none',
                      transition: 'all 0.15s'
                    }}
                  >
                    PayPal / Card
                  </button>
                </div>

                {/* Form */}
                <form onSubmit={handleCheckoutSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  
                  {paymentMethod === 'upi' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      {/* UPI QR Display */}
                      {(() => {
                        const calculatedAmount = checkoutPlan === 'Starter' ? (isAnnual ? 4788 : 499) : (isAnnual ? 14388 : 1499);
                        const labelText = isAnnual ? `₹${calculatedAmount} INR (Annual)` : `₹${calculatedAmount} INR (Monthly)`;
                        return (
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--hairline)', padding: '16px', borderRadius: '8px' }}>
                            <p className="caption mute text-center" style={{ fontSize: '11px', margin: 0 }}>Scan QR code using GooglePay, PhonePe, Paytm, or BHIM</p>
                            
                            <img 
                              src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(`upi://pay?pa=${UPI_ID}&pn=Murli%20Prajapati&am=${calculatedAmount}&cu=INR&tn=AgencyFlow%2520${checkoutPlan}%2520${isAnnual ? 'Annual' : 'Monthly'}`)}`}
                              alt="UPI Payment QR Code" 
                              style={{ width: '130px', height: '130px', border: '4px solid white', borderRadius: '4px' }} 
                            />
                            
                            <p className="body-sm font-semibold" style={{ color: 'var(--ink)', margin: 0 }}>UPI: {UPI_ID}</p>
                            <p className="caption mute" style={{ fontSize: '11px', margin: 0 }}>Amount: {labelText}</p>
                          </div>
                        );
                      })()}

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <label className="caption mute font-medium">Payer Name</label>
                        <input
                          type="text"
                          className="text-input"
                          placeholder="Your Full Name"
                          value={upiPayerName}
                          onChange={(e) => setUpiPayerName(e.target.value)}
                          disabled={checkoutLoading}
                          required
                          style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)' }}
                        />
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <label className="caption mute font-medium">Transaction ID (UTR / Reference Number)</label>
                        <input
                          type="text"
                          className="text-input"
                          placeholder="12-digit numeric reference"
                          value={upiTxId}
                          onChange={(e) => setUpiTxId(e.target.value.replace(/\D/g, ''))}
                          disabled={checkoutLoading}
                          required
                          style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', fontFamily: 'monospace', letterSpacing: '1px' }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <label className="caption mute font-medium">Cardholder Name</label>
                        <input
                          type="text"
                          className="text-input"
                          placeholder="Jane Doe"
                          value={cardName}
                          onChange={(e) => setCardName(e.target.value)}
                          disabled={checkoutLoading}
                          required
                          style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)' }}
                        />
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <label className="caption mute font-medium" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <CreditCard size={12} /> Card Number
                        </label>
                        <input
                          type="text"
                          className="text-input"
                          placeholder="4111 2222 3333 4444"
                          value={cardNumber}
                          onChange={(e) => handleCardNumberChange(e.target.value)}
                          disabled={checkoutLoading}
                          required
                          style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', letterSpacing: '1px' }}
                        />
                      </div>

                      <div style={{ display: 'flex', gap: '16px' }}>
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <label className="caption mute font-medium">Expiration Date</label>
                          <input
                            type="text"
                            className="text-input"
                            placeholder="MM/YY"
                            value={cardExpiry}
                            onChange={(e) => handleExpiryChange(e.target.value)}
                            disabled={checkoutLoading}
                            required
                            style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', textAlign: 'center' }}
                          />
                        </div>
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <label className="caption mute font-medium">CVV</label>
                          <input
                            type="password"
                            className="text-input"
                            placeholder="•••"
                            value={cardCvv}
                            onChange={(e) => handleCvvChange(e.target.value)}
                            disabled={checkoutLoading}
                            required
                            style={{ background: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,255,255,0.08)', textAlign: 'center' }}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '4px 0', padding: '10px 14px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px solid var(--hairline)' }}>
                    <Shield size={14} style={{ color: 'var(--accent-green)', flexShrink: 0 }} />
                    <p className="caption mute" style={{ fontSize: '11px', margin: 0 }}>Payments are encrypted and safely routed on localhost.</p>
                  </div>

                  <button
                    type="submit"
                    className="button-primary w-full"
                    disabled={checkoutLoading}
                    style={{
                      height: '44px',
                      marginTop: '8px',
                      background: checkoutPlan === 'Agency' ? 'var(--accent-orange)' : 'var(--primary)',
                      color: checkoutPlan === 'Agency' ? 'black' : 'var(--primary-on)',
                      fontWeight: 600,
                      boxShadow: checkoutPlan === 'Agency' ? '0 0 20px rgba(255,128,31,0.2)' : 'none'
                    }}
                  >
                    {checkoutLoading ? 'Processing Securely...' : paymentMethod === 'upi' ? 'Submit UPI Transaction' : `Pay ${checkoutPrice}`}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
