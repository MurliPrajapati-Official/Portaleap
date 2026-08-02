import { Hono } from 'hono';
import { authMiddleware } from '../../middleware/auth';
import { workerRateLimiter } from '../../middleware/rateLimit';
import { getSupabaseClient } from '../../database/client';
import { sendSuccess, sendError } from '../../lib/response';
import { RazorpayService } from './razorpay';
const paymentRoutes = new Hono();
// Price mapping for subscription plans in INR (paise)
const PLAN_PRICES = {
    Starter: { amount: 190000, currency: 'INR' }, // ₹1,900
    Agency: { amount: 490000, currency: 'INR' }, // ₹4,900
    Business: { amount: 990000, currency: 'INR' } // ₹9,900
};
// POST /api/razorpay/create-order - Create a Razorpay Order for Subscription Upgrade
paymentRoutes.post('/razorpay/create-order', workerRateLimiter(), authMiddleware, async (c) => {
    try {
        const user = c.get('user');
        const { plan, workspaceId } = await c.req.json();
        if (!plan || !PLAN_PRICES[plan]) {
            return sendError(c, 'Invalid subscription plan selected', 400);
        }
        if (!workspaceId) {
            return sendError(c, 'Missing workspaceId parameter', 400);
        }
        const keyId = c.env.RAZORPAY_KEY_ID;
        const keySecret = c.env.RAZORPAY_KEY_SECRET;
        if (!keyId || !keySecret) {
            // Sandbox / fallback mode response if keys aren't configured yet
            return sendSuccess(c, {
                orderId: `order_sandbox_${Date.now()}`,
                amount: PLAN_PRICES[plan].amount,
                currency: PLAN_PRICES[plan].currency,
                keyId: keyId || 'rzp_test_placeholder',
                sandbox: true,
                message: 'Razorpay Sandbox Mode: Configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in wrangler.toml or secrets for real checkout.'
            });
        }
        const razorpay = new RazorpayService(keyId, keySecret);
        const order = await razorpay.createOrder({
            amount: PLAN_PRICES[plan].amount,
            currency: PLAN_PRICES[plan].currency,
            receipt: `rcpt_${workspaceId.substring(0, 8)}_${Date.now()}`,
            notes: {
                userId: user.id,
                userEmail: user.email,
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
    }
    catch (err) {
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
        if (keySecret) {
            const isValid = await RazorpayService.verifyPaymentSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature, keySecret);
            if (!isValid) {
                return sendError(c, 'Invalid Razorpay payment signature verification failed', 400);
            }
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
    }
    catch (err) {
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
        if (webhookSecret && signature) {
            const isValid = await RazorpayService.verifyWebhookSignature(rawBody, signature, webhookSecret);
            if (!isValid) {
                return sendError(c, 'Invalid webhook signature', 400);
            }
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
    }
    catch (err) {
        console.error('[Razorpay Webhook Error]', err);
        return sendError(c, 'Webhook processing error', 500);
    }
});
export default paymentRoutes;
