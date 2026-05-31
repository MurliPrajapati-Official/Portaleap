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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env.local
dotenv.config({ path: path.resolve(__dirname, '.env.local') });

const app = express();
const PORT = process.env.PORT || 3001;

// 1. HTTP Security Headers via Helmet
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "blob:"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "blob:", "*"],
      connectSrc: ["'self'", "*"],
      frameSrc: ["'self'", "blob:", "*"],
      objectSrc: ["'self'", "blob:", "*"],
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
  methods: ['GET', 'POST', 'OPTIONS'],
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

// 1. Secure File Upload Route (Rate limited to 5 uploads / min, validated file size, ext, and PDF structure)
app.post('/api/upload-pdf', uploadRateLimiter, upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const { path: tempPath, filename, originalname, size } = req.file;
  const userPlan = req.headers['x-user-plan'] || 'Free';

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

// 2. Signed URL Request Route
app.get('/api/documents/signed-url', apiRateLimiter, (req, res) => {
  const { filePath } = req.query;
  if (!filePath || typeof filePath !== 'string') {
    return res.status(400).json({ error: 'Missing or invalid filePath query parameter' });
  }
  
  // Local bypass returning the filepath
  console.log(`[Signed URL Requested] Resolving mock URL for: ${filePath}`);
  return res.json({ signedUrl: filePath });
});

// 3. Email Sending Route (Rate limited & Zod Validated)
const sendEmailSchema = z.object({
  to: z.string().email('Invalid recipient email address').max(254),
  subject: z.string().min(1, 'Subject is required').max(200, 'Subject is too long'),
  body: z.string().min(1, 'Body is required').max(20000, 'Body is too long'),
  actionUrl: z.string().optional().or(z.literal('#')).or(z.literal(''))
});

app.post('/api/send-email', emailRateLimiter, async (req, res) => {
  // Validate request body
  const validationResult = sendEmailSchema.safeParse(req.body);
  if (!validationResult.success) {
    return res.status(400).json({ 
      error: 'Invalid request data', 
      details: validationResult.error.errors.map(e => e.message).join(', ') 
    });
  }

  const { to, subject, body, actionUrl } = validationResult.data;

  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const hasSmtpConfig = host && port && user && pass;

  if (hasSmtpConfig) {
    try {
      const transporter = await transporterPromise;
      const fromAddress = process.env.SMTP_FROM || `"OmniFlow Official" <ominiflowofficial@gmail.com>`;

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
        message: "This is a signature/notification email from OmniFlow running on localhost.",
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
        const fromAddress = `"OmniFlow Official" <ominiflowofficial@gmail.com>`;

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

// --- PAYPAL WEBHOOK HANDLER ---
const getPayPalAccessToken = async () => {
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
  const environment = process.env.PAYPAL_ENVIRONMENT === 'live' ? 'api-m.paypal.com' : 'api-m.sandbox.paypal.com';
  
  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  
  const response = await fetch(`https://${environment}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: 'grant_type=client_credentials'
  });
  
  const data = await response.json();
  return data.access_token;
};

const verifyPayPalWebhook = async (req, accessToken) => {
  const environment = process.env.PAYPAL_ENVIRONMENT === 'live' ? 'api-m.paypal.com' : 'api-m.sandbox.paypal.com';
  const webhookId = process.env.PAYPAL_WEBHOOK_ID;
  
  const response = await fetch(`https://${environment}/v1/notifications/verify-webhook-signature`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      auth_algo: req.headers['paypal-auth-algo'],
      cert_url: req.headers['paypal-cert-url'],
      transmission_id: req.headers['paypal-transmission-id'],
      transmission_sig: req.headers['paypal-transmission-sig'],
      transmission_time: req.headers['paypal-transmission-time'],
      webhook_id: webhookId,
      webhook_event: req.body
    })
  });
  
  const data = await response.json();
  return data.verification_status === 'SUCCESS';
};

app.post('/api/paypal/webhook', async (req, res) => {
  try {
    // 1. Check if PayPal credentials are configured
    if (!process.env.PAYPAL_CLIENT_ID || !process.env.PAYPAL_CLIENT_SECRET || !process.env.PAYPAL_WEBHOOK_ID) {
      console.warn('[PayPal Webhook] PayPal environment variables are not configured.');
      return res.status(500).json({ error: 'PayPal is not configured' });
    }

    // 2. Get Access Token and Verify Signature
    const accessToken = await getPayPalAccessToken();
    const isValid = await verifyPayPalWebhook(req, accessToken);

    if (!isValid) {
      console.warn('[PayPal Webhook] Invalid webhook signature detected.');
      return res.status(400).json({ error: 'Invalid signature' });
    }

    // 3. Process the Event
    const event = req.body;
    console.log(`[PayPal Webhook] Received Event: ${event.event_type}`);

    switch (event.event_type) {
      case 'BILLING.SUBSCRIPTION.CREATED':
        console.log('Subscription created:', event.resource.id);
        break;
      case 'BILLING.SUBSCRIPTION.ACTIVATED':
        console.log('Subscription activated:', event.resource.id);
        break;
      case 'BILLING.SUBSCRIPTION.CANCELLED':
        console.log('Subscription cancelled:', event.resource.id);
        break;
      case 'PAYMENT.SALE.COMPLETED':
        console.log('Payment completed for subscription:', event.resource.billing_agreement_id);
        // TODO: Update your database (e.g., Supabase) to mark the user as paid.
        break;
      case 'PAYMENT.SALE.REFUNDED':
        console.log('Payment refunded:', event.resource.id);
        break;
      default:
        console.log(`Unhandled webhook event: ${event.event_type}`);
    }

    // Always return a 200 OK so PayPal knows we received it
    res.status(200).send('OK');
  } catch (error) {
    console.error('[PayPal Webhook Error]', error);
    res.status(500).json({ error: 'Internal server error processing webhook' });
  }
});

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
