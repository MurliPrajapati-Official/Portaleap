import express from 'express';
import cors from 'cors';
import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env.local
dotenv.config({ path: path.resolve(__dirname, '.env.local') });

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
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
    cb(null, `${Date.now()}_${file.originalname}`);
  }
});

const upload = multer({
  storage: diskStorage,
  limits: {
    // 50MB absolute cap at server level. Specific limits (10MB vs 50MB) enforced in route.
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

// 1. Secure File Upload Route
app.post('/api/upload-pdf', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const { path: tempPath, filename, originalname, size } = req.file;
  const userPlan = req.headers['x-user-plan'] || 'Free';

  // Enforcement: Limit Check
  const maxAllowedSize = userPlan === 'Free' ? 10 * 1024 * 1024 : 50 * 1024 * 1024;
  if (size > maxAllowedSize) {
    fs.unlinkSync(tempPath); // delete file
    return res.status(400).json({ 
      error: `File size exceeds limit. Max allowed for ${userPlan} plan is ${maxAllowedSize / (1024 * 1024)}MB.` 
    });
  }

  // Extension Check
  const ext = path.extname(originalname).toLowerCase();
  if (ext !== '.pdf') {
    fs.unlinkSync(tempPath);
    return res.status(400).json({ error: 'Invalid file extension. Only PDF files are allowed.' });
  }

  // Magic Number Content Check
  if (!isBufferPdf(tempPath)) {
    fs.unlinkSync(tempPath);
    return res.status(400).json({ error: 'Security breach: Uploaded file is not a valid PDF document.' });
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

// 2. Signed URL Request Route (Local Mock placeholder)
app.get('/api/documents/signed-url', (req, res) => {
  const { filePath } = req.query;
  if (!filePath) {
    return res.status(400).json({ error: 'Missing filePath query param' });
  }
  
  // On localhost, we bypass Supabase private links and return the file path directly
  console.log(`[Signed URL Requested] Resolving mock URL for: ${filePath}`);
  return res.json({ signedUrl: filePath });
});

// 3. Email Sending Route
app.post('/api/send-email', async (req, res) => {
  const { to, subject, body, actionUrl } = req.body;

  if (!to || !subject || !body) {
    return res.status(400).json({ error: 'Missing required fields: to, subject, body' });
  }

  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const hasSmtpConfig = host && port && user && pass;

  if (hasSmtpConfig) {
    try {
      const transporter = await transporterPromise;
      const fromAddress = process.env.SMTP_FROM || `"AgencyFlow Onboarding" <onboarding@agencyflow.com>`;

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
      console.error('[SMTP Nodemailer Error]', err);
      return res.status(500).json({ error: 'Failed to send email via SMTP', details: err.message });
    }
  } else {
    // Fallback: Send real email using FormSubmit.co from the backend!
    console.log(`[No SMTP credentials in .env.local] Routing email to ${to} via FormSubmit.co from backend...`);
    try {
      const payload = {
        _subject: subject,
        message: "This is a signature/notification email from AgencyFlow running on localhost.",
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
        const fromAddress = `"AgencyFlow Onboarding" <onboarding@agencyflow.com>`;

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
        console.error('[Ethereal Fallback Error]', etherealErr);
        return res.status(500).json({ error: 'Failed to send email', details: etherealErr.message });
      }
    }
  }
});

app.listen(PORT, () => {
  console.log(`[Backend Mail & Security Server] Running at http://localhost:${PORT}`);
});
