import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { createClient } from '@supabase/supabase-js';
const app = new Hono();
// Memory uploads cache to allow robust cross-origin file viewing on localhost without Supabase configurations
const localUploadsCache = new Map();
// Enable CORS for all routes
app.use('/*', cors({
    origin: '*', // In production, replace with your specific Cloudflare Pages URL
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'x-user-plan'],
    exposeHeaders: ['Content-Length'],
    maxAge: 600,
    credentials: true,
}));
// Route: Root Ping
app.get('/', (c) => c.text('OmniFlow Serverless Cloudflare Worker API is active!'));
// Route 1: Secure File Upload to Supabase Storage
app.post('/api/upload-pdf', async (c) => {
    try {
        const formData = await c.req.formData();
        const file = formData.get('file');
        const userPlan = c.req.header('x-user-plan') || 'Free';
        if (!file || !(file instanceof File)) {
            return c.json({ error: 'No file uploaded' }, 400);
        }
        // Size limit verification
        const maxAllowedSize = userPlan === 'Free' ? 10 * 1024 * 1024 : 50 * 1024 * 1024;
        if (file.size > maxAllowedSize) {
            return c.json({
                error: `File size exceeds limit. Max allowed for ${userPlan} plan is ${maxAllowedSize / (1024 * 1024)}MB.`
            }, 400);
        }
        // Extension check
        const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
        if (ext !== '.pdf') {
            return c.json({ error: 'Invalid file extension. Only PDF files are allowed.' }, 400);
        }
        // Read file header to verify %PDF- magic bytes (25 50 44 46)
        const arrayBuffer = await file.arrayBuffer();
        const bytes = new Uint8Array(arrayBuffer.slice(0, 4));
        const isPdfHeader = bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
        if (!isPdfHeader) {
            return c.json({ error: 'Security breach: Uploaded file is not a valid PDF document.' }, 400);
        }
        // Upload to Supabase Storage if keys are present
        const supabaseUrl = c.env.VITE_SUPABASE_URL;
        const supabaseServiceKey = c.env.SUPABASE_SERVICE_ROLE_KEY;
        if (supabaseUrl && supabaseServiceKey) {
            const supabase = createClient(supabaseUrl, supabaseServiceKey);
            const filename = `${Date.now()}_${file.name}`;
            const { data, error } = await supabase.storage.from('documents').upload(filename, arrayBuffer, {
                contentType: 'application/pdf',
                duplex: 'half'
            });
            if (error) {
                return c.json({ error: 'Supabase storage upload failed', details: error.message }, 500);
            }
            // Get public URL
            const { data: { publicUrl } } = supabase.storage.from('documents').getPublicUrl(filename);
            console.log(`[Worker Upload Success] Uploaded: ${filename}`);
            return c.json({ success: true, file_url: publicUrl, filename });
        }
        // Safe fallback if local testing without Supabase credentials
        const filename = `${Date.now()}_${file.name}`;
        console.log(`[Worker Local Fallback] Storing PDF in memory cache: ${filename}`);
        localUploadsCache.set(filename, arrayBuffer);
        const localFileUrl = `http://localhost:3001/uploads/${filename}`;
        return c.json({
            success: true,
            file_url: localFileUrl,
            filename: filename
        });
    }
    catch (err) {
        console.error('[Worker Upload Error]', err);
        return c.json({ error: 'Internal server error during upload', details: err.message }, 500);
    }
});
// Route 1b: Serve Local Memory Uploads (Static PDF Serving for Local Testing)
app.get('/uploads/:filename', async (c) => {
    const filename = c.req.param('filename');
    const buffer = localUploadsCache.get(filename);
    if (!buffer) {
        return c.text('File not found in local Worker cache', 404);
    }
    c.header('Content-Type', 'application/pdf');
    c.header('Access-Control-Allow-Origin', '*');
    return c.body(buffer);
});
// Route 2: Signed URL Generation
app.get('/api/documents/signed-url', async (c) => {
    const filePath = c.req.query('filePath');
    if (!filePath) {
        return c.json({ error: 'Missing filePath query param' }, 400);
    }
    const supabaseUrl = c.env.VITE_SUPABASE_URL;
    const supabaseServiceKey = c.env.SUPABASE_SERVICE_ROLE_KEY;
    if (supabaseUrl && supabaseServiceKey) {
        try {
            const supabase = createClient(supabaseUrl, supabaseServiceKey);
            const { data, error } = await supabase.storage.from('documents').createSignedUrl(filePath, 3600); // Valid for 1 hour
            if (error) {
                return c.json({ error: 'Failed to generate signed URL', details: error.message }, 500);
            }
            return c.json({ signedUrl: data.signedUrl });
        }
        catch (err) {
            return c.json({ error: 'Signed URL retrieval failed', details: err.message }, 500);
        }
    }
    // Local fallback
    return c.json({ signedUrl: filePath });
});
// Route 3: Resend Email Relay
app.post('/api/send-email', async (c) => {
    try {
        const { to, subject, body, actionUrl } = await c.req.json();
        const resendApiKey = c.env.RESEND_API_KEY;
        if (!to || !subject || !body) {
            return c.json({ error: 'Missing fields: to, subject, body' }, 400);
        }
        if (resendApiKey) {
            console.log(`[Resend Email Queue] Sending notification email to: ${to}`);
            const response = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${resendApiKey}`
                },
                body: JSON.stringify({
                    from: c.env.SENDER_EMAIL || 'OmniFlow Official <ominiflowofficial@gmail.com>',
                    to: [to],
                    subject: subject,
                    html: body
                })
            });
            if (!response.ok) {
                const errData = await response.json();
                return c.json({ error: 'Resend API failed to accept message', details: errData.message }, 500);
            }
            const resData = await response.json();
            return c.json({ success: true, message: 'Email sent successfully via Resend API.', data: resData });
        }
        // Sandbox/No credentials fallback: use FormSubmit.co HTTP endpoint so the user gets a real email during testing!
        console.log(`[No RESEND_API_KEY] Routing email to ${to} via FormSubmit.co from Cloudflare Worker...`);
        try {
            const payload = {
                _subject: subject,
                message: "This is a signature/notification email from OmniFlow running on Cloudflare Workers.",
                email_body: body.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(), // Strip HTML
                _honey: ""
            };
            if (actionUrl) {
                payload["Action_Link"] = actionUrl;
            }
            const response = await fetch(`https://formsubmit.co/ajax/${to}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify(payload)
            });
            const data = await response.json();
            if (!response.ok || !data.success) {
                throw new Error(data.message || 'FormSubmit failed');
            }
            console.log('[FormSubmit Worker Delivery Success]', data);
            return c.json({
                success: true,
                message: 'Email routed via FormSubmit.co. Please check your inbox.',
                isFormSubmit: true
            });
        }
        catch (err) {
            console.warn('[FormSubmit Worker Delivery Failed] Falling back to Mock:', err.message);
            return c.json({
                success: true,
                message: 'Mock email printed in logs. Set RESEND_API_KEY secret in Workers to send real mail.',
                mocked: true
            });
        }
    }
    catch (err) {
        console.error('[Worker Email Error]', err);
        return c.json({ error: 'Failed to route transaction email request', details: err.message }, 500);
    }
});
// Route 4: PayPal Webhook (Cloudflare Worker Implementation)
app.post('/api/paypal/webhook', async (c) => {
    try {
        const clientId = c.env.PAYPAL_CLIENT_ID;
        const clientSecret = c.env.PAYPAL_CLIENT_SECRET;
        const webhookId = c.env.PAYPAL_WEBHOOK_ID;
        const environment = c.env.PAYPAL_ENVIRONMENT === 'live' ? 'api-m.paypal.com' : 'api-m.sandbox.paypal.com';

        if (!clientId || !clientSecret || !webhookId) {
            console.warn('[PayPal Webhook] Secrets missing in Cloudflare Worker.');
            return c.json({ error: 'PayPal configuration missing' }, 500);
        }

        // 1. Get Access Token (Use btoa instead of Buffer for Cloudflare Edge)
        const auth = btoa(`${clientId}:${clientSecret}`); 
        const tokenRes = await fetch(`https://${environment}/v1/oauth2/token`, {
            method: 'POST',
            headers: {
                'Authorization': `Basic ${auth}`,
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: 'grant_type=client_credentials'
        });
        
        if (!tokenRes.ok) {
           return c.json({ error: 'Failed to authenticate with PayPal' }, 500);
        }
        const tokenData = await tokenRes.json();
        const accessToken = tokenData.access_token;

        // 2. Verify Webhook Signature
        const eventBody = await c.req.json();
        const verifyRes = await fetch(`https://${environment}/v1/notifications/verify-webhook-signature`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                auth_algo: c.req.header('paypal-auth-algo'),
                cert_url: c.req.header('paypal-cert-url'),
                transmission_id: c.req.header('paypal-transmission-id'),
                transmission_sig: c.req.header('paypal-transmission-sig'),
                transmission_time: c.req.header('paypal-transmission-time'),
                webhook_id: webhookId,
                webhook_event: eventBody
            })
        });

        const verifyData = await verifyRes.json();
        
        if (verifyData.verification_status !== 'SUCCESS') {
            console.warn('[PayPal Webhook] Invalid signature detected.');
            return c.json({ error: 'Invalid signature' }, 400);
        }

        // 3. Process the Event
        console.log(`[PayPal Webhook] Valid Event Received: ${eventBody.event_type}`);

        switch (eventBody.event_type) {
            case 'BILLING.SUBSCRIPTION.CREATED':
                console.log('Subscription created:', eventBody.resource.id);
                break;
            case 'BILLING.SUBSCRIPTION.ACTIVATED':
                console.log('Subscription activated:', eventBody.resource.id);
                break;
            case 'BILLING.SUBSCRIPTION.CANCELLED':
                console.log('Subscription cancelled:', eventBody.resource.id);
                break;
            case 'PAYMENT.SALE.COMPLETED':
                console.log('Payment completed:', eventBody.resource.billing_agreement_id);
                // TODO: Here you would connect to Supabase (using createClient) and update user status
                break;
            default:
                console.log(`Unhandled webhook event: ${eventBody.event_type}`);
        }

        // Always return 200 so PayPal knows we got it
        return c.text('OK', 200);

    } catch (err) {
        console.error('[PayPal Webhook Error]', err);
        return c.json({ error: 'Webhook processing failed', details: err.message }, 500);
    }
});

export default app;
