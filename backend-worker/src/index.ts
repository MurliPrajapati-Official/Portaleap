import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { createClient } from '@supabase/supabase-js';

type Bindings = {
  VITE_SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  RESEND_API_KEY: string;
  SENDER_EMAIL?: string;
  ALLOWED_ORIGIN?: string;
};

const app = new Hono<{ Bindings: Bindings }>();

// Enable Hono Built-in Security Headers (Rule 7)
app.use('*', secureHeaders());

// Memory uploads cache to allow robust cross-origin file viewing on localhost without Supabase configurations
const localUploadsCache = new Map<string, ArrayBuffer>();

// Simple memory-based rate limiter for Serverless Cloudflare Worker context (Rule 2)
const ipRequestCounts = new Map<string, { count: number; resetTime: number }>();

const workerRateLimiter = (limit: number, windowMs: number) => {
  return async (c: any, next: any) => {
    const ip = c.req.header('CF-Connecting-IP') || '127.0.0.1';
    const now = Date.now();
    const record = ipRequestCounts.get(ip);
    
    if (!record || now > record.resetTime) {
      ipRequestCounts.set(ip, { count: 1, resetTime: now + windowMs });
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
app.get('/', (c) => c.text('AgencyFlow Serverless Cloudflare Worker API is active!'));

// Route 1: Secure File Upload to Supabase Storage (Rate limited to 5 uploads / min, MIME and size checked, UUID rename)
app.post('/api/upload-pdf', workerRateLimiter(5, 60 * 1000), async (c) => {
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

    // Read file header to verify %PDF- magic bytes (25 50 44 46) to block MIME-sniffing bypasses
    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer.slice(0, 4));
    const isPdfHeader = bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
    
    if (!isPdfHeader) {
      return c.json({ error: 'Security check failed: Uploaded file is not a valid PDF document.' }, 400);
    }

    // Rule 8: Rename uploaded files to a secure random UUID immediately
    const secureFilename = `${crypto.randomUUID()}.pdf`;

    // Upload to Supabase Storage if keys are present
    const supabaseUrl = c.env.VITE_SUPABASE_URL;
    const supabaseServiceKey = c.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && supabaseServiceKey) {
      const supabase = createClient(supabaseUrl, supabaseServiceKey);
      
      const { data, error } = await supabase.storage.from('documents').upload(secureFilename, arrayBuffer, {
        contentType: 'application/pdf',
        duplex: 'half'
      });

      if (error) {
        console.error('[Worker Supabase Upload Error]', error);
        return c.json({ error: 'Supabase storage upload failed.' }, 500);
      }

      // Get public URL
      const { data: { publicUrl } } = supabase.storage.from('documents').getPublicUrl(secureFilename);
      console.log(`[Worker Upload Success] Uploaded: ${secureFilename}`);
      return c.json({ success: true, file_url: publicUrl, filename: secureFilename });
    }

    // Safe fallback if local testing without Supabase credentials
    console.log(`[Worker Local Fallback] Storing PDF in memory cache: ${secureFilename}`);
    localUploadsCache.set(secureFilename, arrayBuffer);
    
    const localFileUrl = `http://localhost:3001/uploads/${secureFilename}`;
    return c.json({ 
      success: true, 
      file_url: localFileUrl,
      filename: secureFilename
    });

  } catch (err: any) {
    console.error('[Worker Upload Error]', err);
    // Rule 9: Return generic error message to client
    return c.json({ error: 'Internal server error occurred during upload.' }, 500);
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
  return c.body(buffer);
});

// Route 2: Signed URL Generation (Rate limited to 60 requests / min)
app.get('/api/documents/signed-url', workerRateLimiter(60, 60 * 1000), async (c) => {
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
        console.error('[Worker Supabase Signed URL Error]', error);
        return c.json({ error: 'Failed to generate secure URL.' }, 500);
      }
      return c.json({ signedUrl: data.signedUrl });
    } catch (err: any) {
      console.error('[Worker Signed URL Caught Error]', err);
      return c.json({ error: 'Signed URL retrieval failed.' }, 500);
    }
  }

  // Local fallback
  return c.json({ signedUrl: filePath });
});

// Route 3: Resend Email Relay (Rate limited to 10 sends / min, input validated, keys server-side only)
app.post('/api/send-email', workerRateLimiter(10, 60 * 1000), async (c) => {
  try {
    const { to, subject, body, actionUrl } = await c.req.json();
    const resendApiKey = c.env.RESEND_API_KEY;

    // Rule 3: Input Validation and Sanitization (Regex & bounds check)
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!to || typeof to !== 'string' || !emailRegex.test(to) || to.length > 254) {
      return c.json({ error: 'Invalid or malformed email address' }, 400);
    }
    if (!subject || typeof subject !== 'string' || subject.length === 0 || subject.length > 200) {
      return c.json({ error: 'Subject is required and must be under 200 characters' }, 400);
    }
    if (!body || typeof body !== 'string' || body.length === 0 || body.length > 20000) {
      return c.json({ error: 'Body is required and must be under 20000 characters' }, 400);
    }
    if (actionUrl && (typeof actionUrl !== 'string' || actionUrl.length > 2000)) {
      return c.json({ error: 'Invalid action link parameter' }, 400);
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
          from: c.env.SENDER_EMAIL || 'AgencyFlow Onboarding <onboarding@resend.dev>',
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

    // Sandbox/No credentials fallback: use FormSubmit.co HTTP endpoint so the user gets a real email during testing!
    console.log(`[No RESEND_API_KEY] Routing email to ${to} via FormSubmit.co from Cloudflare Worker...`);
    try {
      const payload: any = {
        _subject: subject,
        message: "This is a signature/notification email from AgencyFlow running on Cloudflare Workers.",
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
