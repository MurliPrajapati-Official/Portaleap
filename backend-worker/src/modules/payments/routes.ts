import { Hono } from 'hono';
import { Bindings, Variables } from '../../app/bindings';
import { authMiddleware } from '../../middleware/auth';
import { workerRateLimiter } from '../../middleware/rateLimit';
import { getSupabaseClient } from '../../database/client';
import { sendSuccess, sendError } from '../../lib/response';
import { RazorpayService } from './razorpay';

const paymentRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// Price mapping for subscription plans in INR (paise)
const PLAN_PRICES: Record<string, { amount: number; currency: string }> = {
  Starter: { amount: 190000, currency: 'INR' }, // ₹1,900
  Agency: { amount: 490000, currency: 'INR' },  // ₹4,900
  Business: { amount: 990000, currency: 'INR' } // ₹9,900
};

// Helper to verify user workspace ownership/membership
const verifyWorkspaceAccess = async (supabase: any, workspaceId: string, user: { id: string; email?: string }): Promise<boolean> => {
  try {
    const { data: ws } = await supabase
      .from('workspaces')
      .select('owner_id')
      .eq('id', workspaceId)
      .maybeSingle();

    if (ws && ws.owner_id === user.id) return true;

    if (user.email) {
      const { data: member } = await supabase
        .from('workspace_members')
        .select('id, role')
        .eq('workspace_id', workspaceId)
        .eq('email', user.email)
        .eq('status', 'Active')
        .maybeSingle();

      if (member && ['Owner', 'Admin'].includes(member.role)) return true;
    }
  } catch (e) {
    console.error('[Verify Workspace Access Error]', e);
  }
  return false;
};

// POST /api/razorpay/create-order - Create a Razorpay Order for Subscription Upgrade
paymentRoutes.post('/razorpay/create-order', workerRateLimiter(), authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const supabase = getSupabaseClient(c);
    const { plan, workspaceId } = await c.req.json();

    if (!plan || !PLAN_PRICES[plan]) {
      return sendError(c, 'Invalid subscription plan selected', 400);
    }
    if (!workspaceId) {
      return sendError(c, 'Missing workspaceId parameter', 400);
    }

    // Verify authorized access to workspace
    const hasAccess = await verifyWorkspaceAccess(supabase, workspaceId, user);
    if (!hasAccess) {
      return sendError(c, 'Unauthorized: You must be an owner or admin of this workspace', 403);
    }

    const keyId = c.env.RAZORPAY_KEY_ID;
    const keySecret = c.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      return sendError(c, 'Payment gateway configuration is not set up on this server', 500);
    }

    const razorpay = new RazorpayService(keyId, keySecret);
    const order: any = await razorpay.createOrder({
      amount: PLAN_PRICES[plan].amount,
      currency: PLAN_PRICES[plan].currency,
      receipt: `rcpt_${workspaceId.substring(0, 8)}_${Date.now()}`,
      notes: {
        userId: user.id,
        userEmail: user.email || '',
        workspaceId,
        plan
      }
    });

    return sendSuccess(c, {
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId
    });
  } catch (err: any) {
    console.error('[Razorpay Create Order Error]', err);
    return sendError(c, err.message || 'Failed to create Razorpay order', 500);
  }
});

// POST /api/razorpay/verify-payment - Verify Razorpay Payment Signature & Upgrade Subscription
paymentRoutes.post('/razorpay/verify-payment', workerRateLimiter(), authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const supabase = getSupabaseClient(c);
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, workspaceId, plan } = await c.req.json();

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !workspaceId || !plan) {
      return sendError(c, 'Missing required payment verification fields', 400);
    }

    const keySecret = c.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) {
      return sendError(c, 'Server misconfigured: Payment verification key unavailable', 500);
    }

    // Verify HMAC payment signature strictly
    const isValid = await RazorpayService.verifyPaymentSignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      keySecret
    );

    if (!isValid) {
      return sendError(c, 'Invalid Razorpay payment signature verification failed', 400);
    }

    // Verify authorized access to target workspace
    const hasAccess = await verifyWorkspaceAccess(supabase, workspaceId, user);
    if (!hasAccess) {
      return sendError(c, 'Unauthorized: Access denied for workspace subscription upgrade', 403);
    }

    // Update workspace subscription plan in Supabase
    const { error: subErr } = await supabase
      .from('workspace_subscriptions')
      .upsert({
        workspace_id: workspaceId,
        plan: plan,
        updated_at: new Date().toISOString()
      }, { onConflict: 'workspace_id' });

    if (subErr) {
      console.warn('[Razorpay Sub Upsert Error, updating workspaces table]', subErr);
      await supabase.from('workspaces').update({ plan }).eq('id', workspaceId);
    }

    // Record activity log
    await supabase.from('activity_logs').insert({
      workspace_id: workspaceId,
      event: `Upgraded subscription plan to ${plan} via Razorpay (Payment: ${razorpay_payment_id})`,
      type: 'system'
    });

    return sendSuccess(c, {
      success: true,
      message: `Subscription successfully upgraded to ${plan}!`,
      plan
    });
  } catch (err: any) {
    console.error('[Razorpay Verify Payment Error]', err);
    return sendError(c, err.message || 'Payment verification failed', 500);
  }
});

// POST /api/razorpay/webhook - Razorpay Server-to-Server Webhook Handler
paymentRoutes.post('/razorpay/webhook', async (c) => {
  try {
    const signature = c.req.header('x-razorpay-signature');
    const webhookSecret = c.env.RAZORPAY_WEBHOOK_SECRET;
    const rawBody = await c.req.text();

    if (!webhookSecret || !signature) {
      return sendError(c, 'Webhook authentication header or secret missing', 401);
    }

    const isValid = await RazorpayService.verifyWebhookSignature(rawBody, signature, webhookSecret);
    if (!isValid) {
      return sendError(c, 'Invalid webhook signature', 400);
    }

    const event = JSON.parse(rawBody);
    console.log(`[Razorpay Webhook Received] Event: ${event.event}`);

    if (event.event === 'payment.captured' || event.event === 'order.paid') {
      const payment = event.payload?.payment?.entity || event.payload?.order?.entity;
      const notes = payment?.notes || {};
      const { workspaceId, plan } = notes;

      if (workspaceId && plan) {
        const supabase = getSupabaseClient(c);
        await supabase
          .from('workspace_subscriptions')
          .upsert({ workspace_id: workspaceId, plan, updated_at: new Date().toISOString() }, { onConflict: 'workspace_id' });
        
        console.log(`[Razorpay Webhook Success] Updated workspace ${workspaceId} to plan ${plan}`);
      }
    }

    return sendSuccess(c, { received: true });
  } catch (err: any) {
    console.error('[Razorpay Webhook Error]', err);
    return sendError(c, 'Webhook processing error', 500);
  }
});

export default paymentRoutes;
