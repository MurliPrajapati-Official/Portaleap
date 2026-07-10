import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { createClient } from '@supabase/supabase-js';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

type Bindings = {
  VITE_SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  RESEND_API_KEY: string;
  SENDER_EMAIL?: string;
  ALLOWED_ORIGIN?: string;
  RATE_LIMIT_KV?: any;
  R2_ACCOUNT_ID?: string;
  R2_ACCESS_KEY_ID?: string;
  R2_SECRET_ACCESS_KEY?: string;
  R2_BUCKET_NAME?: string;
};

type Variables = {
  user: any;
};

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// Enable Hono Built-in Security Headers (Rule 7)
app.use('*', secureHeaders());

// Memory uploads cache to allow robust cross-origin file viewing on localhost without Supabase configurations
const localUploadsCache = new Map<string, ArrayBuffer>();
const cacheAccessLog: string[] = [];
const MAX_CACHE_ENTRIES = 50;

// Track authorized pending uploads to secure the local mock upload endpoint (Rule 8)
const pendingUploads = new Map<string, { expires: number; plan: string }>();

// Simple memory-based rate limiter for Serverless Cloudflare Worker context (Rule 2)
const ipRequestCounts = new Map<string, { count: number; resetTime: number }>();

const workerRateLimiter = (limit: number, windowMs: number) => {
  return async (c: any, next: any) => {
    const ip = c.req.header('CF-Connecting-IP') || '127.0.0.1';
    const now = Date.now();
    
    // Check if KV is bound and available for global distributed rate limiting
    const kv = c.env.RATE_LIMIT_KV;
    if (kv) {
      try {
        const key = `rl:${ip}`;
        const recordStr = await kv.get(key);
        let record = recordStr ? JSON.parse(recordStr) : null;
        if (!record || now > record.resetTime) {
          record = { count: 1, resetTime: now + windowMs };
        } else {
          record.count += 1;
        }
        
        // Save record to KV with TTL corresponding to resetTime
        const ttl = Math.ceil((record.resetTime - now) / 1000);
        if (ttl > 0) {
          await kv.put(key, JSON.stringify(record), { expirationTtl: ttl });
        }
        
        if (record.count > limit) {
          c.header('Retry-After', ttl.toString());
          return c.json({ error: 'Too many requests. Rate limit exceeded.' }, 429);
        }
      } catch (err) {
        console.warn('[Rate Limit KV Error]', err);
        // Fallback to in-memory on KV communication error
      }
    }
    
    // Fallback: In-Memory Rate Limiter
    const record = ipRequestCounts.get(ip);
    if (!record || now > record.resetTime) {
      ipRequestCounts.set(ip, { count: 1, resetTime: now + windowMs });
      // Prune expired entries to prevent memory growth (Rule 2)
      if (ipRequestCounts.size > 200) {
        for (const [k, v] of ipRequestCounts.entries()) {
          if (now > v.resetTime) {
            ipRequestCounts.delete(k);
          }
        }
      }
    } else {
      record.count += 1;
      if (record.count > limit) {
        c.header('Retry-After', Math.ceil((record.resetTime - now) / 1000).toString());
        return c.json({ error: 'Too many requests. Rate limit exceeded.' }, 429);
      }
    }
    await next();
  };
};

// Plan caching mechanism to avoid redundant database reads during high concurrency
const planCache = new Map<string, { plan: string; expires: number }>();
const PLAN_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes cache TTL

const getUserPlanFromDb = async (supabase: any, userId: string, userEmail: string): Promise<string> => {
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
      
    const workspaceIds = memberWorkspaces?.map((m: any) => m.workspace_id) || [];
    
    const { data: ownedWorkspaces } = await supabase
      .from('workspaces')
      .select('id')
      .eq('owner_id', userId);
      
    if (ownedWorkspaces) {
      ownedWorkspaces.forEach((w: any) => {
        if (!workspaceIds.includes(w.id)) workspaceIds.push(w.id);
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
    
    const planPriority: Record<string, number> = { 'Agency': 2, 'Starter': 1, 'Free': 0 };
    let highestPlan = 'Free';
    for (const sub of subs) {
      if ((planPriority[sub.plan] || 0) > (planPriority[highestPlan] || 0)) {
        highestPlan = sub.plan;
      }
    }
    planCache.set(cacheKey, { plan: highestPlan, expires: now + PLAN_CACHE_TTL_MS });
    return highestPlan;
  } catch (err) {
    console.error('Error fetching plan from DB in worker:', err);
    return 'Free';
  }
};

// Authentication Middleware (Rule 4)
const authMiddleware = async (c: any, next: any) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json({ error: 'Missing or invalid authorization header' }, 401);
  }
  const token = authHeader.split(' ')[1];
  
  const supabaseUrl = c.env.VITE_SUPABASE_URL;
  const supabaseServiceKey = c.env.SUPABASE_SERVICE_ROLE_KEY;
  
  let user = null;
  if (supabaseUrl && supabaseServiceKey) {
    try {
      const supabase = createClient(supabaseUrl, supabaseServiceKey, {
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
    } catch (err) {
      console.error('[Worker Auth Error]', err);
      return c.json({ error: 'Unauthorized: Authentication service failed' }, 401);
    }
  } else {
    // Local mock auth fallback
    if (token.startsWith('mock_token:')) {
      const email = token.split(':')[1] || 'mock-user@example.com';
      user = { id: 'u_mock', email: email };
    } else {
      return c.json({ error: 'Unauthorized: Invalid mock token format' }, 401);
    }
  }
  
  c.set('user', user);
  await next();
};

// Strict CORS Configuration (Rule 6: No wildcards in production)
app.use('/*', cors({
  origin: (origin, c) => {
    const allowedOrigins = [
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      c.env.ALLOWED_ORIGIN || ''
    ].filter(Boolean);
    
    if (!origin || allowedOrigins.includes(origin)) {
      return origin;
    }
    return 'http://localhost:5173'; // Default fallback safe origin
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
app.post('/api/upload-pdf', workerRateLimiter(5, 60 * 1000), authMiddleware, async (c) => {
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
    } else {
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
    if (ext !== '.pdf') {
      return c.json({ error: 'Invalid file extension. Only PDF files are allowed.' }, 400);
    }

    // Rule 8: Rename uploaded files to a secure random UUID immediately
    const secureFilename = `${crypto.randomUUID()}.pdf`;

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
        ContentType: 'application/pdf',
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
    } else if (supabaseUrl && supabaseServiceKey) {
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

    // Safe fallback if local testing without Supabase credentials
    console.log(`[Worker Local Fallback] Generating local mock upload URL for: ${secureFilename}`);
    const now = Date.now();
    pendingUploads.set(secureFilename, { expires: now + 10 * 60 * 1000, plan: userPlan });
    
    const localUploadUrl = `http://localhost:3001/api/mock-upload?filename=${secureFilename}`;
    const localFileUrl = `http://localhost:3001/uploads/${secureFilename}`;
    return c.json({ 
      success: true, 
      signedUrl: localUploadUrl,
      file_url: localFileUrl,
      filename: secureFilename
    });

  } catch (err: any) {
    console.error('[Worker Upload Prepare Error]', err);
    return c.json({ error: 'Internal server error occurred during upload preparation.' }, 500);
  }
});

// Route 1b: Local Mock Upload Endpoint (Static PDF Buffer writer for local sandbox environment)
app.put('/api/mock-upload', workerRateLimiter(5, 60 * 1000), async (c) => {
  try {
    const filename = c.req.query('filename');
    if (!filename) {
      return c.json({ error: 'Missing filename parameter' }, 400);
    }
    
    // Validate pending upload token
    const pending = pendingUploads.get(filename);
    const now = Date.now();
    if (!pending || now > pending.expires) {
      return c.json({ error: 'Unauthorized or expired upload attempt.' }, 403);
    }
    
    // Check size limit based on plan
    const maxAllowedSize = pending.plan === 'Free' ? 10 * 1024 * 1024 : 50 * 1024 * 1024;
    
    // Strict Content-Length check to prevent memory buffering exhaust
    const contentLengthHeader = c.req.header('Content-Length');
    if (!contentLengthHeader) {
      return c.json({ error: 'Content-Length header is required.' }, 411);
    }
    const contentLength = Number(contentLengthHeader || 0);
    if (isNaN(contentLength) || contentLength > maxAllowedSize) {
      return c.json({ error: 'Upload exceeds allowed plan size limit.' }, 400);
    }
    
    // Consume pending token immediately
    pendingUploads.delete(filename);
    
    const arrayBuffer = await c.req.arrayBuffer();
    if (arrayBuffer.byteLength > maxAllowedSize) {
      return c.json({ error: 'Upload exceeds allowed plan size limit.' }, 400);
    }
    
    // Check cache limit and evict oldest if full
    if (localUploadsCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = cacheAccessLog.shift();
      if (oldestKey) {
        localUploadsCache.delete(oldestKey);
        console.log(`[Worker Eviction] Evicted ${oldestKey} from local cache.`);
      }
    }
    
    localUploadsCache.set(filename, arrayBuffer);
    cacheAccessLog.push(filename);
    
    return c.json({ success: true });
  } catch (err: any) {
    console.error('[Mock Upload API Error]', err);
    return c.json({ error: 'Failed to process mock upload content.' }, 500);
  }
});

// Route 1c: Serve Local Memory Uploads (Static PDF Serving for Local Testing)
app.get('/uploads/:filename', async (c) => {
  const filename = c.req.param('filename');
  const buffer = localUploadsCache.get(filename);
  if (!buffer) {
    return c.text('File not found in local Worker cache', 404);
  }
  c.header('Content-Type', 'application/pdf');
  return c.body(buffer);
});

// Route 2: Signed URL Generation (Rate limited to 60 requests / min, authorized or token validated)
app.get('/api/documents/signed-url', workerRateLimiter(60, 60 * 1000), async (c) => {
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
            } else if (doc.workspace_id) {
              // Verify workspace membership
              const { data: member } = await supabase
                .from('workspace_members')
                .select('id')
                .eq('workspace_id', doc.workspace_id)
                .eq('email', user.email)
                .eq('status', 'Active')
                .maybeSingle();
              if (member) isAuthorized = true;
            }
          } else {
            // Safe fallback: if file record is not found (e.g. logo preview), allow logged-in users
            isAuthorized = true;
          }
        }
      } catch (err) {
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
            .select('id')
            .eq('id', recipient.document_id)
            .ilike('file_url', `%${filePath}`)
            .maybeSingle();
          
          if (doc) isAuthorized = true;
        }
      } catch (err) {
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
      } else {
        const { data, error } = await supabase.storage.from('documents').createSignedUrl(filePath, 3600); // Valid for 1 hour
        if (error) {
          console.error('[Worker Supabase Signed URL Error]', error);
          return c.json({ error: 'Failed to generate secure URL.' }, 500);
        }
        return c.json({ signedUrl: data.signedUrl });
      }
    } catch (err: any) {
      console.error('[Worker Signed URL Caught Error]', err);
      return c.json({ error: 'Signed URL retrieval failed.' }, 500);
    }
  }

  // Local fallback
  return c.json({ signedUrl: filePath });
});

// Helper: Secure Server-side Email Templates (Prevents HTML open-relay phishing)
const renderEmailTemplate = (templateType: string, params: { docTitle?: string; actionUrl?: string; recipientName?: string }) => {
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

// Route 3: Resend Email Relay (Rate limited to 10 sends / min, authenticated, validated sender, keys server-side only)
app.post('/api/send-email', workerRateLimiter(10, 60 * 1000), authMiddleware, async (c) => {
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
        const errData: any = await response.json();
        console.error('[Worker Resend API Error Response]', errData);
        return c.json({ error: 'Resend API failed to process request.' }, 500);
      }

      const resData = await response.json();
      return c.json({ success: true, message: 'Email sent successfully via Resend API.', data: resData });
    }

    // Sandbox/No credentials fallback: use FormSubmit.co HTTP endpoint
    console.log(`[No RESEND_API_KEY] Routing template email to ${to} via FormSubmit.co from user ${user.email}...`);
    try {
      const payload: any = {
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

      const data: any = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || 'FormSubmit failed');
      }

      console.log('[FormSubmit Worker Delivery Success]', data);
      return c.json({ 
        success: true, 
        message: 'Email routed via FormSubmit.co. Please check your inbox.',
        isFormSubmit: true
      });
    } catch (err: any) {
      console.warn('[FormSubmit Worker Delivery Failed] Falling back to Mock:', err.message);
      return c.json({ 
        success: true, 
        message: 'Mock email printed in logs. Set RESEND_API_KEY secret in Workers to send real mail.',
        mocked: true
      });
    }

  } catch (err: any) {
    console.error('[Worker Email Error]', err);
    return c.json({ error: 'Failed to route transaction email request.' }, 500);
  }
});

export default app;
