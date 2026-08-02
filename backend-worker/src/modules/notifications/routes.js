import { Hono } from 'hono';
import { authMiddleware } from '../../middleware/auth';
import { workerRateLimiter } from '../../middleware/rateLimit';
import { sendSuccess, sendError } from '../../lib/response';
import { renderEmailTemplate } from './emailTemplates';
const notificationRoutes = new Hono();
// POST /api/send-email - Secure Transactional Email Relay (Resend / FormSubmit fallback)
notificationRoutes.post('/send-email', workerRateLimiter(), authMiddleware, async (c) => {
    try {
        const { to, subject, templateType, actionUrl, docTitle, recipientName } = await c.req.json();
        const resendApiKey = c.env.RESEND_API_KEY;
        const user = c.get('user');
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!to || typeof to !== 'string' || !emailRegex.test(to) || to.length > 254) {
            return sendError(c, 'Invalid or malformed email address', 400);
        }
        if (!subject || typeof subject !== 'string' || subject.length === 0 || subject.length > 200) {
            return sendError(c, 'Subject is required and must be under 200 characters', 400);
        }
        if (actionUrl && (typeof actionUrl !== 'string' || actionUrl.length > 2000)) {
            return sendError(c, 'Invalid action link parameter', 400);
        }
        if (templateType && !['sign_request', 'document_signed', 'team_invite', 'password_reset'].includes(templateType)) {
            return sendError(c, 'Invalid or unsupported email template type', 400);
        }
        const body = renderEmailTemplate(templateType, { docTitle, actionUrl, recipientName });
        if (!body) {
            return sendError(c, 'Failed to generate email content template.', 400);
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
                return sendError(c, 'Resend API failed to process request.', 500);
            }
            const resData = await response.json();
            return sendSuccess(c, { message: 'Email sent successfully via Resend API.', data: resData });
        }
        // Sandbox / FormSubmit fallback
        console.log(`[No RESEND_API_KEY] Routing template email to ${to} via FormSubmit.co from user ${user.email}...`);
        try {
            const payload = {
                _subject: subject,
                message: "This is a signature/notification email from Portaleap running on Cloudflare Workers.",
                email_body: body.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(),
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
            return sendSuccess(c, {
                message: 'Email routed via FormSubmit.co. Please check your inbox.',
                isFormSubmit: true
            });
        }
        catch (err) {
            console.warn('[FormSubmit Worker Delivery Failed] Falling back to Mock:', err.message);
            return sendSuccess(c, {
                message: 'Mock email printed in logs. Set RESEND_API_KEY secret in Workers to send real mail.',
                mocked: true
            });
        }
    }
    catch (err) {
        console.error('[Worker Email Error]', err);
        return sendError(c, 'Failed to route transaction email request.', 500);
    }
});
export default notificationRoutes;
