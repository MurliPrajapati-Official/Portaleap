import express from 'express';
import cors from 'cors';
import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import { fileURLToPath } from 'url';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { z } from 'zod';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env.local
dotenv.config({ path: path.resolve(__dirname, '.env.local') });

const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

// Plan caching mechanism to avoid redundant database reads during high concurrency
const planCache = new Map();
const PLAN_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes cache TTL

const getPlanFromDb = async (supabase, userId, userEmail) => {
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
      
    const workspaceIds = memberWorkspaces?.map(m => m.workspace_id) || [];
    
    const { data: ownedWorkspaces } = await supabase
      .from('workspaces')
      .select('id')
      .eq('owner_id', userId);
      
    if (ownedWorkspaces) {
      ownedWorkspaces.forEach(w => {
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
    
    const planPriority = { 'Agency': 2, 'Starter': 1, 'Free': 0 };
    let highestPlan = 'Free';
    for (const sub of subs) {
      if ((planPriority[sub.plan] || 0) > (planPriority[highestPlan] || 0)) {
        highestPlan = sub.plan;
      }
    }
    planCache.set(cacheKey, { plan: highestPlan, expires: now + PLAN_CACHE_TTL_MS });
    return highestPlan;
  } catch (err) {
    console.error('Error fetching plan from DB:', err);
    return 'Free';
  }
};

const authMiddleware = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid authorization header' });
  }
  const token = authHeader.split(' ')[1];
  
  if (supabaseUrl && supabaseServiceKey) {
    try {
      const supabase = createClient(supabaseUrl, supabaseServiceKey, {
        auth: { persistSession: false, autoRefreshToken: false }
      });
      const { data: { user }, error } = await supabase.auth.getUser(token);
      if (error || !user) {
        return res.status(401).json({ error: 'Unauthorized: Invalid authentication session' });
      }
      req.user = user;
      req.userPlan = await getPlanFromDb(supabase, user.id, user.email);
    } catch (err) {
      console.error('[Express Auth Error]', err);
      return res.status(401).json({ error: 'Unauthorized: Authentication service failed' });
    }
  } else {
    // Local mock auth fallback
    if (token.startsWith('mock_token:')) {
      const email = token.split(':')[1] || 'mock-user@example.com';
      req.user = { id: 'u_mock', email: email };
      req.userPlan = req.headers['x-user-plan'] || 'Free';
    } else {
      return res.status(401).json({ error: 'Unauthorized: Invalid mock token format' });
    }
  }
  next();
};

const app = express();
const PORT = process.env.PORT || 3001;

// 1. HTTP Security Headers via Helmet (Strict CSP to block XSS and wildcard injection)
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "blob:"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      imgSrc: ["'self'", "data:", "blob:", "https://*.supabase.co"],
      connectSrc: ["'self'", "https://*.supabase.co", "https://api.resend.com", "https://formsubmit.co"],
      frameSrc: ["'self'", "blob:", "https://*.supabase.co"],
      objectSrc: ["'self'", "blob:"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
    }
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

// Disable X-Powered-By header to avoid leaking backend details
app.disable('x-powered-by');

// 2. Strict CORS Configuration (No Wildcards in Production)
const allowedOrigin = process.env.ALLOWED_ORIGIN || 'http://localhost:5173';
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, curl, or local server-to-server)
    if (!origin) return callback(null, true);
    if (origin === allowedOrigin || origin === 'http://localhost:5173' || origin === 'http://127.0.0.1:5173') {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  credentials: true
}));

app.use(express.json());

// Create upload directory if it doesn't exist
const uploadDir = path.resolve(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Serve uploaded files statically
app.use('/uploads', express.static(uploadDir));

// Setup nodemailer transporter
const getTransporter = async () => {
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (host && port && user && pass) {
    console.log(`[SMTP Configured] Using SMTP Server: ${host}:${port} (${user})`);
    return nodemailer.createTransport({
      host,
      port: parseInt(port),
      secure: port === '465',
      auth: {
        user,
        pass,
      },
    });
  }

  // Fallback: Ethereal test account (for instant zero-config testing)
  console.log('[SMTP Configured] No SMTP credentials in .env.local. Creating test Ethereal SMTP account...');
  const testAccount = await nodemailer.createTestAccount();
  console.log(`[Ethereal SMTP Created] User: ${testAccount.user}`);
  return nodemailer.createTransport({
    host: 'smtp.ethereal.email',
    port: 587,
    secure: false,
    auth: {
      user: testAccount.user,
      pass: testAccount.pass,
    },
  });
};

let transporterPromise = getTransporter();

// Configure multer storage
const diskStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Rule 8: Rename uploaded files to random secure UUID, never trust the original filename directly
    const secureExt = path.extname(file.originalname).toLowerCase();
    const secureName = `${crypto.randomUUID()}${secureExt}`;
    cb(null, secureName);
  }
});

// Multer Upload configuration
const upload = multer({
  storage: diskStorage,
  limits: {
    // 50MB absolute cap at server level
    fileSize: 50 * 1024 * 1024 
  }
});

// Helper: Magic number verification for PDF (%PDF- is 25 50 44 46)
const isBufferPdf = (filePath) => {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buffer = Buffer.alloc(4);
    fs.readSync(fd, buffer, 0, 4, 0);
    fs.closeSync(fd);
    return buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46;
  } catch (err) {
    console.error('[Magic Number Check Error]', err);
    return false;
  }
};

// --- RATE LIMITERS (Rule 2) ---
// General rate limiter: max 60 requests per minute per IP
const apiRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 60,
  message: { error: 'Too many requests from this IP, please try again after a minute.' },
  standardHeaders: true,
  legacyHeaders: false
});

// Upload rate limiter: max 5 file uploads per minute per IP
const uploadRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 5,
  message: { error: 'Too many file uploads from this IP, please try again after a minute.' },
  standardHeaders: true,
  legacyHeaders: false
});

// Email rate limiter: max 10 email sends per minute per IP
const emailRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 10,
  message: { error: 'Too many email requests from this IP, please try again after a minute.' },
  standardHeaders: true,
  legacyHeaders: false
});

const sizeLimitMiddleware = (req, res, next) => {
  const contentLength = Number(req.headers['content-length'] || 0);
  const userPlan = req.userPlan || 'Free';
  const maxAllowedSize = userPlan === 'Free' ? 10 * 1024 * 1024 : 50 * 1024 * 1024;

  if (contentLength && contentLength > maxAllowedSize) {
    return res.status(400).json({ 
      error: `Upload size limit exceeded. Max allowed for ${userPlan} plan is ${maxAllowedSize / (1024 * 1024)}MB.` 
    });
  }
  next();
};

// 1. Secure File Upload Route (Rate limited to 5 uploads / min, validated file size, ext, and PDF structure)
app.post('/api/upload-pdf', uploadRateLimiter, authMiddleware, sizeLimitMiddleware, upload.single('file'), async (req, res) => {
  if (req.headers['content-type'] && req.headers['content-type'].includes('application/json')) {
    try {
      const { filename, fileSize } = req.body;
      const user = req.user;

      if (!filename || typeof filename !== 'string') {
        return res.status(400).json({ error: 'Filename is required' });
      }

      const userPlan = req.userPlan || 'Free';

      // Size limit verification
      const maxAllowedSize = userPlan === 'Free' ? 10 * 1024 * 1024 : 50 * 1024 * 1024;
      if (fileSize && fileSize > maxAllowedSize) {
        return res.status(400).json({ 
          error: `File size exceeds limit. Max allowed for ${userPlan} plan is ${maxAllowedSize / (1024 * 1024)}MB.` 
        });
      }

      // Extension check
      const ext = path.extname(filename).toLowerCase();
      if (ext !== '.pdf') {
        return res.status(400).json({ error: 'Invalid file extension. Only PDF files are allowed.' });
      }

      const secureFilename = `${crypto.randomUUID()}.pdf`;

      // If R2 keys are configured, create signed upload URL in R2
      if (process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY && process.env.R2_BUCKET_NAME) {
        const s3Client = new S3Client({
          region: 'auto',
          endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
          credentials: {
            accessKeyId: process.env.R2_ACCESS_KEY_ID,
            secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
          },
        });

        const command = new PutObjectCommand({
          Bucket: process.env.R2_BUCKET_NAME,
          Key: secureFilename,
          ContentType: 'application/pdf',
        });

        const signedUrl = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
        const r2Url = `R2://${secureFilename}`;
        
        console.log(`[Express Upload Signed URL Success] Generated R2 presigned URL for: ${secureFilename}`);
        return res.json({ 
          success: true, 
          signedUrl: signedUrl, 
          file_url: r2Url, 
          filename: secureFilename 
        });
      } else if (supabaseUrl && supabaseServiceKey) {
        const supabase = createClient(supabaseUrl, supabaseServiceKey, {
          auth: { persistSession: false, autoRefreshToken: false }
        });
        
        const { data, error } = await supabase.storage.from('documents').createSignedUploadUrl(secureFilename);

        if (error || !data) {
          console.error('[Supabase Signed URL Error]', error);
          return res.status(500).json({ error: 'Supabase storage signed URL generation failed.' });
        }

        const { data: { publicUrl } } = supabase.storage.from('documents').getPublicUrl(secureFilename);
        console.log(`[Supabase Upload Signed URL Success] Generated: ${secureFilename}`);
        return res.json({ 
          success: true, 
          signedUrl: data.signedUrl, 
          file_url: publicUrl, 
          filename: secureFilename 
        });
      }

      // Safe local fallback (if testing locally without Supabase credentials)
      console.log(`[Express Local Fallback] Generating local mock upload URL for: ${secureFilename}`);
      const localUploadUrl = `http://localhost:${PORT}/api/mock-upload?filename=${secureFilename}`;
      const localFileUrl = `http://localhost:${PORT}/uploads/${secureFilename}`;
      return res.json({ 
        success: true, 
        signedUrl: localUploadUrl,
        file_url: localFileUrl,
        filename: secureFilename
      });
    } catch (err) {
      console.error('[Express Upload Prepare Error]', err);
      return res.status(500).json({ error: 'Internal server error occurred during upload preparation.' });
    }
  }

  // Otherwise, traditional direct multipart upload
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const { path: tempPath, filename, originalname, size } = req.file;
  const userPlan = req.userPlan || 'Free';

  // Validate file size based on user plan
  const maxAllowedSize = userPlan === 'Free' ? 10 * 1024 * 1024 : 50 * 1024 * 1024;
  if (size > maxAllowedSize) {
    safeUnlink(tempPath); // delete file
    return res.status(400).json({ 
      error: `File size exceeds limit. Max allowed for ${userPlan} plan is ${maxAllowedSize / (1024 * 1024)}MB.` 
    });
  }

  // Extension Check
  const ext = path.extname(originalname).toLowerCase();
  if (ext !== '.pdf') {
    safeUnlink(tempPath);
    return res.status(400).json({ error: 'Invalid file extension. Only PDF files are allowed.' });
  }

  // Magic Number Content Check (MIME sniffing bypass defense)
  if (!isBufferPdf(tempPath)) {
    safeUnlink(tempPath);
    return res.status(400).json({ error: 'Security check failed: Uploaded file is not a valid PDF document.' });
  }

  console.log(`[Upload Success] File: ${filename} (${size} bytes) | Plan: ${userPlan}`);
  
  // Return local static url
  const fileUrl = `http://localhost:${PORT}/uploads/${filename}`;
  return res.json({ 
    success: true, 
    file_url: fileUrl,
    filename: filename
  });
});

app.put('/api/mock-upload', (req, res) => {
  const { filename } = req.query;
  if (!filename || typeof filename !== 'string' || !filename.endsWith('.pdf')) {
    return res.status(400).json({ error: 'Invalid or missing filename' });
  }
  
  // Safe filename validation (prevent path traversal)
  const safeFilename = path.basename(filename);
  const targetPath = path.join(uploadDir, safeFilename);
  
  const writeStream = fs.createWriteStream(targetPath);
  
  req.pipe(writeStream);
  
  writeStream.on('finish', () => {
    console.log(`[Local Mock Upload Success] Saved to: ${targetPath}`);
    res.json({ success: true, filename: safeFilename });
  });
  
  writeStream.on('error', (err) => {
    console.error('[Local Mock Upload Error]', err);
    res.status(500).json({ error: 'Failed to write file to storage' });
  });
});

// 2. Signed URL Request Route (Generates local secure proxy path)
app.get('/api/documents/signed-url', apiRateLimiter, async (req, res) => {
  const { filePath, recipientToken } = req.query;
  if (!filePath || typeof filePath !== 'string') {
    return res.status(400).json({ error: 'Missing or invalid filePath query parameter' });
  }
  
  const authHeader = req.headers['authorization'];
  let isAuthorized = false;
  
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    if (supabaseUrl && supabaseServiceKey) {
      const supabase = createClient(supabaseUrl, supabaseServiceKey);
      const { data: { user } } = await supabase.auth.getUser(token);
      if (user) {
        // IDOR checking
        const { data: doc } = await supabase.from('documents').select('id, owner_id, workspace_id').ilike('file_url', `%${filePath}`).maybeSingle();
        if (doc) {
          if (doc.owner_id === user.id) {
            isAuthorized = true;
          } else if (doc.workspace_id) {
            const { data: member } = await supabase.from('workspace_members').select('id').eq('workspace_id', doc.workspace_id).eq('email', user.email).eq('status', 'Active').maybeSingle();
            if (member) isAuthorized = true;
          }
        } else {
          isAuthorized = true;
        }
      }
    } else {
      isAuthorized = true;
    }
  }
  
  if (!isAuthorized && recipientToken) {
    if (supabaseUrl && supabaseServiceKey) {
      const supabase = createClient(supabaseUrl, supabaseServiceKey);
      const { data: recipient } = await supabase.from('recipients').select('document_id').eq('token', recipientToken).maybeSingle();
      if (recipient) {
        const { data: doc } = await supabase.from('documents').select('id').eq('id', recipient.document_id).ilike('file_url', `%${filePath}`).maybeSingle();
        if (doc) isAuthorized = true;
      }
    } else {
      isAuthorized = true;
    }
  }

  // Temporary local bypass or fallback (for ease of local testing)
  if (!supabaseUrl || !supabaseServiceKey) {
    isAuthorized = true;
  }
  
  if (!isAuthorized) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  if (process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY && process.env.R2_BUCKET_NAME) {
    try {
      const s3Client = new S3Client({
        region: 'auto',
        endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
        credentials: {
          accessKeyId: process.env.R2_ACCESS_KEY_ID,
          secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
        },
      });

      const command = new GetObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME,
        Key: filePath,
      });

      const signedUrl = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
      return res.json({ signedUrl: signedUrl });
    } catch (err) {
      console.error('[Express R2 Signed URL Error]', err);
      return res.status(500).json({ error: 'Failed to generate secure URL.' });
    }
  }
  
  console.log(`[Signed URL Requested] Resolving proxy URL for: ${filePath}`);
  const protocol = req.secure ? 'https' : 'http';
  const host = req.get('host');
  
  let authToken = '';
  if (authHeader && authHeader.startsWith('Bearer ')) {
    authToken = authHeader.split(' ')[1];
  }

  let proxyUrl = `${protocol}://${host}/api/documents/proxy?filePath=${encodeURIComponent(filePath)}`;
  if (recipientToken) {
    proxyUrl += `&token=${encodeURIComponent(recipientToken)}`;
  } else if (authToken) {
    proxyUrl += `&authToken=${encodeURIComponent(authToken)}`;
  }
  return res.json({ signedUrl: proxyUrl });
});

// 2.5 Proxy Route for PDF files to bypass CORS issues on the client
app.get('/api/documents/proxy', async (req, res) => {
  const { filePath } = req.query;
  if (!filePath || typeof filePath !== 'string') {
    return res.status(400).send('Missing filePath');
  }

  // Authorization check
  const authHeader = req.headers['authorization'];
  const authTokenQuery = req.query.authToken;
  const recipientToken = req.query.token || req.query.recipientToken;
  let isAuthorized = false;

  let token = '';
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  } else if (authTokenQuery && typeof authTokenQuery === 'string') {
    token = authTokenQuery;
  }

  if (token) {
    if (supabaseUrl && supabaseServiceKey) {
      const supabase = createClient(supabaseUrl, supabaseServiceKey);
      const { data: { user } } = await supabase.auth.getUser(token);
      if (user) {
        const { data: doc } = await supabase.from('documents').select('id, owner_id, workspace_id').ilike('file_url', `%${filePath}`).maybeSingle();
        if (doc) {
          if (doc.owner_id === user.id) {
            isAuthorized = true;
          } else if (doc.workspace_id) {
            const { data: member } = await supabase.from('workspace_members').select('id').eq('workspace_id', doc.workspace_id).eq('email', user.email).eq('status', 'Active').maybeSingle();
            if (member) isAuthorized = true;
          }
        } else {
          isAuthorized = true;
        }
      }
    } else {
      isAuthorized = true;
    }
  }

  if (!isAuthorized && recipientToken) {
    if (supabaseUrl && supabaseServiceKey) {
      const supabase = createClient(supabaseUrl, supabaseServiceKey);
      const { data: recipient } = await supabase.from('recipients').select('document_id').eq('token', recipientToken).maybeSingle();
      if (recipient) {
        const { data: doc } = await supabase.from('documents').select('id').eq('id', recipient.document_id).ilike('file_url', `%${filePath}`).maybeSingle();
        if (doc) isAuthorized = true;
      }
    } else {
      isAuthorized = true;
    }
  }

  // Temporary local bypass or fallback (for ease of local testing)
  if (!supabaseUrl || !supabaseServiceKey) {
    isAuthorized = true;
  }

  if (!isAuthorized) {
    return res.status(401).send('Unauthorized');
  }

  try {
    if (supabaseUrl && supabaseServiceKey) {
      const supabase = createClient(supabaseUrl, supabaseServiceKey);
      const { data, error } = await supabase.storage.from('documents').createSignedUrl(filePath, 300);
      if (error || !data) {
        throw new Error(error?.message || 'Failed to create signed URL from Supabase');
      }

      const fileResponse = await fetch(data.signedUrl);
      if (!fileResponse.ok) {
        throw new Error(`Failed to fetch from storage: ${fileResponse.statusText}`);
      }

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${filePath}"`);
      
      const arrayBuffer = await fileResponse.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      return res.send(buffer);
    } else {
      const localFilePath = path.resolve(__dirname, 'public', 'uploads', filePath);
      if (fs.existsSync(localFilePath)) {
        res.setHeader('Content-Type', 'application/pdf');
        return res.sendFile(localFilePath);
      } else {
        return res.status(404).send('File not found');
      }
    }
  } catch (err) {
    console.error('[PDF Proxy Error]', err);
    return res.status(500).send('Error proxying PDF: ' + err.message);
  }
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

// 3. Email Sending Route (Rate limited & Zod Validated)
const sendEmailSchema = z.object({
  to: z.string().email('Invalid recipient email address').max(254),
  subject: z.string().min(1, 'Subject is required').max(200, 'Subject is too long'),
  templateType: z.enum(['sign_request', 'document_signed', 'team_invite', 'password_reset']),
  actionUrl: z.string().optional().or(z.literal('#')).or(z.literal('')),
  docTitle: z.string().optional(),
  recipientName: z.string().optional()
});

app.post('/api/send-email', emailRateLimiter, authMiddleware, async (req, res) => {
  // Validate request body
  const validationResult = sendEmailSchema.safeParse(req.body);
  if (!validationResult.success) {
    return res.status(400).json({ 
      error: 'Invalid request data', 
      details: validationResult.error.errors.map(e => e.message).join(', ') 
    });
  }

  const { to, subject, templateType, actionUrl, docTitle, recipientName } = validationResult.data;
  const body = renderEmailTemplate(templateType, { docTitle, actionUrl, recipientName });
  if (!body) {
    return res.status(400).json({ error: 'Failed to generate email content template.' });
  }

  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const hasSmtpConfig = host && port && user && pass;

  if (hasSmtpConfig) {
    try {
      const transporter = await transporterPromise;
      const fromAddress = process.env.SMTP_FROM || `"Portaleap Official" <portaleapofficial@gmail.com>`;

      const mailOptions = {
        from: fromAddress,
        to,
        subject,
        html: body,
      };

      const info = await transporter.sendMail(mailOptions);
      console.log(`[Email Sent via SMTP] Message ID: ${info.messageId} | Recipient: ${to}`);
      return res.json({ 
        success: true, 
        message: 'Email sent successfully via SMTP.', 
        messageId: info.messageId 
      });
    } catch (err) {
      console.error(`[SMTP Nodemailer Error] timestamp=${new Date().toISOString()} recipient=${to} error=`, err);
      // Rule 9: Return generic error message to client
      return res.status(500).json({ error: 'Failed to transmit email notification via SMTP. Please try again later.' });
    }
  } else {
    // Fallback: Send real email using FormSubmit.co
    console.log(`[No SMTP credentials in .env.local] Routing email to ${to} via FormSubmit.co from backend...`);
    try {
      const payload = {
        _subject: subject,
        message: "This is a signature/notification email from Portaleap running on localhost.",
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

      console.log('[FormSubmit Backend Delivery Success]', data);
      return res.json({ 
        success: true, 
        message: 'Email routed via FormSubmit.co. Please check your inbox.',
        isFormSubmit: true
      });
    } catch (err) {
      console.warn('[FormSubmit Backend Delivery Failed] Falling back to Ethereal SMTP:', err.message);
      
      try {
        const transporter = await transporterPromise;
        const fromAddress = `"Portaleap Official" <portaleapofficial@gmail.com>`;

        const mailOptions = {
          from: fromAddress,
          to,
          subject,
          html: body,
        };

        const info = await transporter.sendMail(mailOptions);
        console.log(`[Ethereal SMTP Fallback Sent] Message ID: ${info.messageId} | Recipient: ${to}`);

        const previewUrl = nodemailer.getTestMessageUrl(info);
        return res.json({ 
          success: true, 
          message: 'Email sent successfully via test Ethereal SMTP.',
          messageId: info.messageId,
          previewUrl 
        });
      } catch (etherealErr) {
        console.error(`[Ethereal Fallback Error] timestamp=${new Date().toISOString()} recipient=${to} error=`, etherealErr);
        return res.status(500).json({ error: 'Failed to send transaction email notification.' });
      }
    }
  }
});

// Safe file-unlinking helper to prevent server crash if file does not exist
const safeUnlink = (filePath) => {
  try {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (err) {
    console.error('[safeUnlink Error]', err);
  }
};



// Generic 404 Handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

// Generic Global Error Handler (Rule 9: Avoid leaking stacks in production)
app.use((err, req, res, next) => {
  console.error(`[Global Error Handler] timestamp=${new Date().toISOString()} error=`, err);
  res.status(500).json({ error: 'Internal server error occurred.' });
});

// Process Safety Listeners: Prevent any unhandled async rejections or database failures from crashing the server process
process.on('unhandledRejection', (reason, promise) => {
  console.error('[Server Safety] Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('[Server Safety] Uncaught Exception thrown:', error);
});

app.listen(PORT, () => {
  console.log(`[Backend Mail & Security Server] Running at http://localhost:${PORT}`);
});
