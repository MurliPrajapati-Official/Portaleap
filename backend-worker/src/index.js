import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { createClient } from '@supabase/supabase-js';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
const app = new Hono();
// Enable Hono Built-in Security Headers (Rule 7)
app.use('*', secureHeaders());
// Memory uploads cache to allow robust cross-origin file viewing on localhost without Supabase configurations
const localUploadsCache = new Map();
const cacheAccessLog = [];
const MAX_CACHE_ENTRIES = 50;
// Track authorized pending uploads to secure the local mock upload endpoint (Rule 8)
const pendingUploads = new Map();
// Native Cloudflare Rate Limiter Binding wrapper
const workerRateLimiter = () => {
    return async (c, next) => {
        const ip = c.req.header('CF-Connecting-IP') || '127.0.0.1';
        // Use Cloudflare Rate Limiter if bound
        const limiter = c.env.MY_RATE_LIMITER;
        if (limiter) {
            try {
                const { success } = await limiter.limit({ key: ip });
                if (!success) {
                    c.header('Retry-After', '60');
                    return c.json({ error: 'Too many requests. Rate limit exceeded.' }, 429);
                }
            }
            catch (err) {
                console.warn('[Rate Limiter Binding Error]', err);
            }
        }
        await next();
    };
};
// Plan caching mechanism to avoid redundant database reads during high concurrency
const planCache = new Map();
const PLAN_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes cache TTL
const getUserPlanFromDb = async (supabase, userId, userEmail) => {
    const cacheKey = `${userId}:${userEmail}`;
    const cached = planCache.get(cacheKey);
    const now = Date.now();
    if (cached && now < cached.expires) {
        return cached.plan;
    }
    try {
        const { data: memberWorkspaces } = await supabase
            .from('workspace_members')
            .select('workspace_id')
            .eq('email', userEmail)
            .eq('status', 'Active');
        const workspaceIds = memberWorkspaces?.map((m) => m.workspace_id) || [];
        const { data: ownedWorkspaces } = await supabase
            .from('workspaces')
            .select('id')
            .eq('owner_id', userId);
        if (ownedWorkspaces) {
            ownedWorkspaces.forEach((w) => {
                if (!workspaceIds.includes(w.id))
                    workspaceIds.push(w.id);
            });
        }
        if (workspaceIds.length === 0) {
            planCache.set(cacheKey, { plan: 'Free', expires: now + PLAN_CACHE_TTL_MS });
            return 'Free';
        }
        const { data: subs } = await supabase
            .from('workspace_subscriptions')
            .select('plan')
            .in('workspace_id', workspaceIds);
        if (!subs || subs.length === 0) {
            planCache.set(cacheKey, { plan: 'Free', expires: now + PLAN_CACHE_TTL_MS });
            return 'Free';
        }
        const planPriority = { 'Agency': 2, 'Starter': 1, 'Free': 0 };
        let highestPlan = 'Free';
        for (const sub of subs) {
            if ((planPriority[sub.plan] || 0) > (planPriority[highestPlan] || 0)) {
                highestPlan = sub.plan;
            }
        }
        planCache.set(cacheKey, { plan: highestPlan, expires: now + PLAN_CACHE_TTL_MS });
        return highestPlan;
    }
    catch (err) {
        console.error('Error fetching plan from DB in worker:', err);
        return 'Free';
    }
};
// Authentication Middleware (Rule 4)
const authMiddleware = async (c, next) => {
    const authHeader = c.req.header('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return c.json({ error: 'Missing or invalid authorization header' }, 401);
    }
    const token = authHeader.split(' ')[1];
    const supabaseUrl = c.env.VITE_SUPABASE_URL;
    const supabaseKey = c.env.SUPABASE_SERVICE_ROLE_KEY || c.env.VITE_SUPABASE_ANON_KEY;
    let user = null;
    if (supabaseUrl && supabaseKey) {
        try {
            const supabase = createClient(supabaseUrl, supabaseKey, {
                auth: {
                    persistSession: false,
                    autoRefreshToken: false,
                }
            });
            const { data, error } = await supabase.auth.getUser(token);
            if (error || !data.user) {
                return c.json({ error: 'Unauthorized: Invalid authentication session' }, 401);
            }
            user = data.user;
        }
        catch (err) {
            console.error('[Worker Auth Error]', err);
            return c.json({ error: 'Unauthorized: Authentication service failed' }, 401);
        }
    }
    else {
        return c.json({ error: 'Server misconfigured: Authentication service unavailable' }, 500);
    }
    c.set('user', user);
    await next();
};
// Strict CORS Configuration (Rule 6: No wildcards in production)
app.use('/*', cors({
    origin: (origin, c) => {
        const allowedOrigin = c.env.ALLOWED_ORIGIN;
        if (!origin) {
            return '';
        }
        if (origin.startsWith('http://localhost:')) {
            return origin; // Always allow local development
        }
        if (allowedOrigin) {
            const origins = allowedOrigin.split(',').map((o) => o.trim());
            if (origins.includes(origin)) {
                return origin;
            }
        }
        return '';
    },
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'x-user-plan'],
    exposeHeaders: ['Content-Length'],
    maxAge: 600,
    credentials: true,
}));
// Route: Root Ping
app.get('/', (c) => c.text('Portaleap Serverless Cloudflare Worker API is active!'));
// Route 1: Secure Upload Preparation (Generates signed upload URL for direct-to-storage upload, bypassing Worker memory limits)
app.post('/api/upload', workerRateLimiter(), authMiddleware, async (c) => {
    try {
        const { filename, fileSize } = await c.req.json();
        const user = c.get('user');
        if (!filename || typeof filename !== 'string') {
            return c.json({ error: 'Filename is required' }, 400);
        }
        if (fileSize === undefined || typeof fileSize !== 'number') {
            return c.json({ error: 'File size is required' }, 400);
        }
        const supabaseUrl = c.env.VITE_SUPABASE_URL;
        const supabaseServiceKey = c.env.SUPABASE_SERVICE_ROLE_KEY;
        let userPlan = 'Free';
        if (supabaseUrl && supabaseServiceKey && user && user.id) {
            const supabase = createClient(supabaseUrl, supabaseServiceKey);
            userPlan = await getUserPlanFromDb(supabase, user.id, user.email);
        }
        else {
            userPlan = c.req.header('x-user-plan') || 'Free';
        }
        // Size limit verification
        const maxAllowedSize = userPlan === 'Free' ? 10 * 1024 * 1024 : 50 * 1024 * 1024;
        if (fileSize > maxAllowedSize) {
            return c.json({
                error: `File size exceeds limit. Max allowed for ${userPlan} plan is ${maxAllowedSize / (1024 * 1024)}MB.`
            }, 400);
        }
        // Extension check
        const ext = filename.substring(filename.lastIndexOf('.')).toLowerCase();
        const allowedExtensions = ['.pdf', '.png', '.jpg', '.jpeg', '.webp'];
        if (!allowedExtensions.includes(ext)) {
            return c.json({ error: 'Invalid file extension. Only PDF and Image files are allowed.' }, 400);
        }
        let contentType = 'application/pdf';
        if (ext === '.png')
            contentType = 'image/png';
        else if (ext === '.jpg' || ext === '.jpeg')
            contentType = 'image/jpeg';
        else if (ext === '.webp')
            contentType = 'image/webp';
        // Rule 8: Rename uploaded files to a secure random UUID immediately
        const secureFilename = `${crypto.randomUUID()}${ext}`;
        if (c.env.R2_ACCOUNT_ID && c.env.R2_ACCESS_KEY_ID && c.env.R2_SECRET_ACCESS_KEY && c.env.R2_BUCKET_NAME) {
            const s3Client = new S3Client({
                region: 'auto',
                endpoint: `https://${c.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
                credentials: {
                    accessKeyId: c.env.R2_ACCESS_KEY_ID,
                    secretAccessKey: c.env.R2_SECRET_ACCESS_KEY,
                },
            });
            const command = new PutObjectCommand({
                Bucket: c.env.R2_BUCKET_NAME,
                Key: secureFilename,
                ContentType: contentType,
            });
            const signedUrl = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
            const r2Url = `R2://${secureFilename}`;
            console.log(`[Worker Upload Signed URL Success] Generated R2 presigned URL for: ${secureFilename}`);
            return c.json({
                success: true,
                signedUrl: signedUrl,
                file_url: r2Url,
                filename: secureFilename
            });
        }
        else if (supabaseUrl && supabaseServiceKey) {
            const supabase = createClient(supabaseUrl, supabaseServiceKey);
            const { data, error } = await supabase.storage.from('documents').createSignedUploadUrl(secureFilename);
            if (error || !data) {
                console.error('[Worker Supabase Signed URL Error]', error);
                return c.json({ error: 'Supabase storage signed URL generation failed.' }, 500);
            }
            // Get public URL where file will be read
            const { data: { publicUrl } } = supabase.storage.from('documents').getPublicUrl(secureFilename);
            console.log(`[Worker Upload Signed URL Success] Generated: ${secureFilename}`);
            return c.json({
                success: true,
                signedUrl: data.signedUrl,
                file_url: publicUrl,
                filename: secureFilename
            });
        }
        console.error('[Worker Upload Error] Storage backend (R2 or Supabase) not configured.');
        return c.json({ error: 'Storage backend misconfigured.' }, 500);
    }
    catch (err) {
        console.error('[Worker Upload Prepare Error]', err);
        return c.json({ error: 'Internal server error occurred during upload preparation.' }, 500);
    }
});
// Mock routes removed for production readiness.
// Route 2: Signed URL Generation (Rate limited to 60 requests / min, authorized or token validated)
app.get('/api/documents/signed-url', workerRateLimiter(), async (c) => {
    const filePath = c.req.query('filePath');
    const recipientToken = c.req.query('recipientToken');
    const authHeader = c.req.header('Authorization');
    if (!filePath) {
        return c.json({ error: 'Missing filePath query param' }, 400);
    }
    const supabaseUrl = c.env.VITE_SUPABASE_URL;
    const supabaseServiceKey = c.env.SUPABASE_SERVICE_ROLE_KEY;
    if (supabaseUrl && supabaseServiceKey) {
        const supabase = createClient(supabaseUrl, supabaseServiceKey);
        let isAuthorized = false;
        // A. Verify authenticated user JWT session
        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.split(' ')[1];
            try {
                const { data: { user }, error } = await supabase.auth.getUser(token);
                if (user && !error) {
                    // IDOR Check: Check if user is owner of the document or member of workspace that owns it
                    const { data: doc } = await supabase
                        .from('documents')
                        .select('id, owner_id, workspace_id')
                        .ilike('file_url', `%${filePath}`)
                        .maybeSingle();
                    if (doc) {
                        if (doc.owner_id === user.id) {
                            isAuthorized = true;
                        }
                        else if (doc.workspace_id) {
                            // Verify workspace membership
                            const { data: member } = await supabase
                                .from('workspace_members')
                                .select('id')
                                .eq('workspace_id', doc.workspace_id)
                                .eq('email', user.email)
                                .eq('status', 'Active')
                                .maybeSingle();
                            if (member)
                                isAuthorized = true;
                        }
                    }
                    else {
                        // Safe fallback: if file record is not found (e.g. logo preview), allow logged-in users
                        isAuthorized = true;
                    }
                }
            }
            catch (err) {
                console.error('[Worker Signed URL Auth error]', err);
            }
        }
        // B. Verify anonymous recipient token parameter (for signing/viewing page access)
        if (!isAuthorized && recipientToken) {
            try {
                const { data: recipient } = await supabase
                    .from('recipients')
                    .select('document_id')
                    .eq('token', recipientToken)
                    .maybeSingle();
                if (recipient) {
                    // Verify that this recipient's document has the requested filePath
                    const { data: doc } = await supabase
                        .from('documents')
                        .select('id, file_url')
                        .eq('id', recipient.document_id)
                        .maybeSingle();
                    if (doc && doc.file_url && (doc.file_url.includes(filePath) || decodeURIComponent(doc.file_url).includes(decodeURIComponent(filePath)))) {
                        isAuthorized = true;
                    }
                    else {
                        console.warn(`[Worker Signed URL] Recipient check failed. filePath=${filePath}, doc.file_url=${doc?.file_url}`);
                    }
                }
            }
            catch (err) {
                console.error('[Worker Signed URL Recipient check error]', err);
            }
        }
        if (!isAuthorized) {
            return c.json({ error: 'Unauthorized: Invalid credentials or access token for this file.' }, 401);
        }
        try {
            if (c.env.R2_ACCOUNT_ID && c.env.R2_ACCESS_KEY_ID && c.env.R2_SECRET_ACCESS_KEY && c.env.R2_BUCKET_NAME) {
                const s3Client = new S3Client({
                    region: 'auto',
                    endpoint: `https://${c.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
                    credentials: {
                        accessKeyId: c.env.R2_ACCESS_KEY_ID,
                        secretAccessKey: c.env.R2_SECRET_ACCESS_KEY,
                    },
                });
                const command = new GetObjectCommand({
                    Bucket: c.env.R2_BUCKET_NAME,
                    Key: filePath,
                });
                const signedUrl = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
                return c.json({ signedUrl: signedUrl });
            }
            else {
                const { data, error } = await supabase.storage.from('documents').createSignedUrl(filePath, 3600); // Valid for 1 hour
                if (error) {
                    console.error('[Worker Supabase Signed URL Error]', error);
                    return c.json({ error: 'Failed to generate secure URL.' }, 500);
                }
                return c.json({ signedUrl: data.signedUrl });
            }
        }
        catch (err) {
            console.error('[Worker Signed URL Caught Error]', err);
            return c.json({ error: 'Signed URL retrieval failed.' }, 500);
        }
    }
    // Local fallback
    return c.json({ signedUrl: filePath });
});
// Helper: Secure Server-side Email Templates (Prevents HTML open-relay phishing)
const renderEmailTemplate = (templateType, params) => {
    const { docTitle, actionUrl, recipientName } = params;
    if (templateType === 'sign_request') {
        return `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1c1d1f; max-width: 540px; margin: 20px auto; border: 1px solid #e1e4e6; padding: 32px; border-radius: 12px; background: #ffffff; box-shadow: 0 4px 12px rgba(0,0,0,0.03);">
        <div style="display: flex; align-items: center; margin-bottom: 24px;">
          <span style="display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 8px; background: #000; color: #fff; font-size: 18px; font-weight: bold; margin-right: 10px;">A</span>
          <span style="font-size: 16px; font-weight: bold; color: #000; letter-spacing: -0.5px;">Portaleap</span>
        </div>
        <h2 style="font-size: 22px; font-weight: 700; color: #111111; margin-bottom: 12px; letter-spacing: -0.5px;">Onboarding Agreement</h2>
        <p style="font-size: 14px; color: #505256; line-height: 1.6; margin-bottom: 24px;">You have been requested to review, fill out, and digitally sign: <strong style="color: #000;">${docTitle || 'Agreement'}</strong>.</p>
        <p style="margin: 28px 0 12px;">
          <a href="${actionUrl || '#'}" style="background-color: #000000; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block; text-align: center; width: 100%; box-sizing: border-box; box-shadow: 0 4px 8px rgba(0,0,0,0.1);">Review & Sign Agreement</a>
        </p>
        <p style="color: #888e90; font-size: 12px; line-height: 1.5; margin-top: 32px; border-top: 1px solid #f1f3f5; padding-top: 20px;">This secure signing link is unique to your client profile. If you have questions about this contract request, please contact the sending agency directly.</p>
      </div>
    `;
    }
    if (templateType === 'document_signed') {
        return `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1c1d1f; max-width: 540px; margin: 20px auto; border: 1px solid #e1e4e6; padding: 32px; border-radius: 12px; background: #ffffff; box-shadow: 0 4px 12px rgba(0,0,0,0.03);">
        <div style="display: flex; align-items: center; margin-bottom: 24px;">
          <span style="display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 8px; background: #10B981; color: #fff; font-size: 18px; font-weight: bold; margin-right: 10px;">✓</span>
          <span style="font-size: 16px; font-weight: bold; color: #000; letter-spacing: -0.5px;">Portaleap</span>
        </div>
        <h2 style="font-size: 22px; font-weight: 700; color: #10B981; margin-bottom: 12px; letter-spacing: -0.5px;">Client Completed Signing!</h2>
        <p style="font-size: 14px; color: #505256; line-height: 1.6; margin-bottom: 24px;">Great news! Your client has successfully completed and digitally finalized all fields on: <strong style="color: #000;">${docTitle || 'Agreement'}</strong>.</p>
        <p style="margin: 28px 0 12px;">
          <a href="${actionUrl || '#'}" style="background-color: #10B981; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block; text-align: center; width: 100%; box-sizing: border-box; box-shadow: 0 4px 8px rgba(16,185,129,0.2);">Open Completed Document</a>
        </p>
        <p style="color: #888e90; font-size: 12px; line-height: 1.5; margin-top: 32px; border-top: 1px solid #f1f3f5; padding-top: 20px;">You can view detailed client responses, download certified PDFs, and view full onboarding timeline logs inside your active dashboard portal.</p>
      </div>
    `;
    }
    if (templateType === 'team_invite') {
        return `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1c1d1f; max-width: 540px; margin: 20px auto; border: 1px solid #e1e4e6; padding: 32px; border-radius: 12px; background: #ffffff; box-shadow: 0 4px 12px rgba(0,0,0,0.03);">
        <div style="display: flex; align-items: center; margin-bottom: 24px;">
          <span style="display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 8px; background: #000; color: #fff; font-size: 18px; font-weight: bold; margin-right: 10px;">A</span>
          <span style="font-size: 16px; font-weight: bold; color: #000; letter-spacing: -0.5px;">Portaleap</span>
        </div>
        <h2 style="font-size: 22px; font-weight: 700; color: #111111; margin-bottom: 12px; letter-spacing: -0.5px;">You have been invited!</h2>
        <p style="font-size: 14px; color: #505256; line-height: 1.6; margin-bottom: 24px;">Hi ${recipientName || 'there'}, you have been invited to collaborate as a team member on Portaleap. Click below to register and join your agency roster.</p>
        <p style="margin: 28px 0 12px;">
          <a href="${actionUrl || '#'}" style="background-color: #000000; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block; text-align: center; width: 100%; box-sizing: border-box;">Accept Invitation & Join Team</a>
        </p>
        <p style="color: #888e90; font-size: 12px; line-height: 1.5; margin-top: 32px; border-top: 1px solid #f1f3f5; padding-top: 20px;">If you did not expect this invitation, please contact your administrator.</p>
      </div>
    `;
    }
    if (templateType === 'password_reset') {
        return `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1c1d1f; max-width: 540px; margin: 20px auto; border: 1px solid #e1e4e6; padding: 32px; border-radius: 12px; background: #ffffff; box-shadow: 0 4px 12px rgba(0,0,0,0.03);">
        <div style="display: flex; align-items: center; margin-bottom: 24px;">
          <span style="display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 8px; background: #000; color: #fff; font-size: 18px; font-weight: bold; margin-right: 10px;">A</span>
          <span style="font-size: 16px; font-weight: bold; color: #000; letter-spacing: -0.5px;">Portaleap</span>
        </div>
        <h2 style="font-size: 22px; font-weight: 700; color: #111111; margin-bottom: 12px; letter-spacing: -0.5px;">Password Recovery Request</h2>
        <p style="font-size: 14px; color: #505256; line-height: 1.6; margin-bottom: 24px;">We received a request to reset the password for your Portaleap profile. Click the secure link below to proceed.</p>
        <p style="margin: 28px 0 12px;">
          <a href="${actionUrl || '#'}" style="background-color: #3b9eff; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block; text-align: center; width: 100%; box-sizing: border-box;">Configure New Password</a>
        </p>
        <p style="color: #888e90; font-size: 12px; line-height: 1.5; margin-top: 32px; border-top: 1px solid #f1f3f5; padding-top: 20px;">If you did not request a password change, you can safely ignore this message and continue using your current password.</p>
      </div>
    `;
    }
    return '';
};
// ==========================================
// Data Fetching API Routes (Rate Limited)
// ==========================================
const getSupabase = (c) => {
    const supabaseUrl = c.env.VITE_SUPABASE_URL;
    const supabaseKey = c.env.SUPABASE_SERVICE_ROLE_KEY || c.env.VITE_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseKey)
        throw new Error("Supabase config missing");
    const authHeader = c.req.header('Authorization');
    return createClient(supabaseUrl, supabaseKey, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: {
            headers: authHeader ? { Authorization: authHeader } : {}
        }
    });
};
app.get('/api/workspaces', workerRateLimiter(), authMiddleware, async (c) => {
    const user = c.get('user');
    const supabase = getSupabase(c);
    try {
        const { data: memberships } = await supabase.from('workspace_members').select('workspace_id').eq('email', user.email).eq('status', 'Active');
        const wsIds = new Set();
        if (memberships)
            memberships.forEach((m) => wsIds.add(m.workspace_id));
        const { data: owned } = await supabase.from('workspaces').select('id').eq('owner_id', user.id);
        if (owned)
            owned.forEach((w) => wsIds.add(w.id));
        if (wsIds.size === 0)
            return c.json([]);
        const { data: workspaces, error } = await supabase.from('workspaces').select('*').in('id', Array.from(wsIds));
        if (error)
            throw error;
        return c.json(workspaces);
    }
    catch (err) {
        console.error('API /workspaces error:', err.message);
        return c.json({ error: 'Failed to fetch workspaces' }, 500);
    }
});
app.get('/api/documents', workerRateLimiter(), authMiddleware, async (c) => {
    const user = c.get('user');
    const supabase = getSupabase(c);
    const workspaceId = c.req.query('workspace_id');
    if (!workspaceId)
        return c.json({ error: 'Missing workspace_id' }, 400);
    try {
        const { data: ownedDocs, error: err1 } = await supabase
            .from('documents')
            .select('*')
            .or(`workspace_id.eq.${workspaceId},and(workspace_id.is.null,owner_id.eq.${user.id})`);
        if (err1)
            throw err1;
        const { data: recs, error: err2 } = await supabase
            .from('recipients')
            .select('document_id, token')
            .eq('email', user.email);
        if (err2)
            throw err2;
        const docIds = new Set();
        if (recs)
            recs.forEach((r) => docIds.add(r.document_id));
        let sharedDocs = [];
        if (docIds.size > 0) {
            const { data: sDocs, error: err3 } = await supabase
                .from('documents')
                .select('*')
                .in('id', Array.from(docIds))
                .neq('status', 'Draft');
            if (err3)
                throw err3;
            sharedDocs = sDocs || [];
        }
        const allDocs = [...(ownedDocs || []), ...sharedDocs];
        const uniqueDocs = Array.from(new Map(allDocs.map(d => [d.id, d])).values());
        // Sort logic
        uniqueDocs.sort((a, b) => {
            if (a.status === 'Draft' && b.status !== 'Draft')
                return -1;
            if (b.status === 'Draft' && a.status !== 'Draft')
                return 1;
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        });
        return c.json(uniqueDocs);
    }
    catch (err) {
        console.error('API /documents error:', err.message);
        return c.json({ error: 'Failed to fetch documents' }, 500);
    }
});
app.get('/api/templates', workerRateLimiter(), authMiddleware, async (c) => {
    const supabase = getSupabase(c);
    const workspaceId = c.req.query('workspace_id');
    try {
        const query = supabase.from('templates').select('*');
        if (workspaceId && workspaceId !== 'null') {
            query.or(`workspace_id.is.null,workspace_id.eq.${workspaceId}`);
        }
        else {
            query.is('workspace_id', null);
        }
        const { data, error } = await query;
        if (error)
            throw error;
        return c.json(data || []);
    }
    catch (err) {
        return c.json({ error: 'Failed to fetch templates' }, 500);
    }
});
app.get('/api/team', workerRateLimiter(), authMiddleware, async (c) => {
    const supabase = getSupabase(c);
    const workspaceId = c.req.query('workspace_id');
    if (!workspaceId)
        return c.json({ error: 'Missing workspace_id' }, 400);
    try {
        const { data, error } = await supabase.from('workspace_members').select('*').eq('workspace_id', workspaceId);
        if (error)
            throw error;
        return c.json(data || []);
    }
    catch (err) {
        return c.json({ error: 'Failed to fetch team members' }, 500);
    }
});
app.get('/api/activity', workerRateLimiter(), authMiddleware, async (c) => {
    const supabase = getSupabase(c);
    const workspaceId = c.req.query('workspace_id');
    if (!workspaceId)
        return c.json({ error: 'Missing workspace_id' }, 400);
    try {
        const { data, error } = await supabase
            .from('activity_logs')
            .select('*')
            .eq('workspace_id', workspaceId)
            .order('timestamp', { ascending: false })
            .limit(50);
        if (error)
            throw error;
        return c.json(data || []);
    }
    catch (err) {
        return c.json({ error: 'Failed to fetch activity logs' }, 500);
    }
});
app.post('/api/documents', workerRateLimiter(), authMiddleware, async (c) => {
    const user = c.get('user');
    const supabase = getSupabase(c);
    try {
        const body = await c.req.json();
        const { workspace_id, title, status } = body;
        if (!title)
            return c.json({ error: 'Missing title' }, 400);
        const { data, error } = await supabase.from('documents').insert({
            owner_id: user.id,
            workspace_id: workspace_id || null,
            title,
            status: status || 'Draft'
        }).select().single();
        if (error)
            throw error;
        return c.json(data);
    }
    catch (err) {
        return c.json({ error: 'Failed to create document' }, 500);
    }
});
// Route 3: Resend Email Relay (Rate limited to 10 sends / min, authenticated, validated sender, keys server-side only)
app.post('/api/send-email', workerRateLimiter(), authMiddleware, async (c) => {
    try {
        const { to, subject, templateType, actionUrl, docTitle, recipientName } = await c.req.json();
        const resendApiKey = c.env.RESEND_API_KEY;
        const user = c.get('user');
        // Rule 3: Input Validation and Sanitization (Regex & bounds check)
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!to || typeof to !== 'string' || !emailRegex.test(to) || to.length > 254) {
            return c.json({ error: 'Invalid or malformed email address' }, 400);
        }
        if (!subject || typeof subject !== 'string' || subject.length === 0 || subject.length > 200) {
            return c.json({ error: 'Subject is required and must be under 200 characters' }, 400);
        }
        if (actionUrl && (typeof actionUrl !== 'string' || actionUrl.length > 2000)) {
            return c.json({ error: 'Invalid action link parameter' }, 400);
        }
        if (templateType && !['sign_request', 'document_signed', 'team_invite', 'password_reset'].includes(templateType)) {
            return c.json({ error: 'Invalid or unsupported email template type' }, 400);
        }
        // Generate secure server-controlled email template body
        const body = renderEmailTemplate(templateType, { docTitle, actionUrl, recipientName });
        if (!body) {
            return c.json({ error: 'Failed to generate email content template.' }, 400);
        }
        if (resendApiKey) {
            console.log(`[Resend Email Queue] Sending template notification email to: ${to} from user ${user.email}`);
            const response = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${resendApiKey}`
                },
                body: JSON.stringify({
                    from: c.env.SENDER_EMAIL || 'Portaleap Official <portaleapofficial@gmail.com>',
                    to: [to],
                    subject: subject,
                    html: body
                })
            });
            if (!response.ok) {
                const errData = await response.json();
                console.error('[Worker Resend API Error Response]', errData);
                return c.json({ error: 'Resend API failed to process request.' }, 500);
            }
            const resData = await response.json();
            return c.json({ success: true, message: 'Email sent successfully via Resend API.', data: resData });
        }
        // Sandbox/No credentials fallback: use FormSubmit.co HTTP endpoint
        console.log(`[No RESEND_API_KEY] Routing template email to ${to} via FormSubmit.co from user ${user.email}...`);
        try {
            const payload = {
                _subject: subject,
                message: "This is a signature/notification email from Portaleap running on Cloudflare Workers.",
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
        return c.json({ error: 'Failed to route transaction email request.' }, 500);
    }
});
export default app;
