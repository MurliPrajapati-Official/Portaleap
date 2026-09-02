/**
 * Transactional Email Dispatcher Service
 * Architecture: v8.0.0 (Cloudflare Edge Worker API Gateway)
 */

import { db } from './db';

const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL || 'https://portaleap.pages.dev/api').replace(/\/+$/, '');

export interface EmailEventDetail {
  to: string;
  subject: string;
  body?: string;
  templateType: 'sign_request' | 'document_signed' | 'password_reset' | 'team_invite';
}

export const emailService = {
  send: async (to: string, subject: string, templateType: EmailEventDetail['templateType'], actionUrl?: string, extraParams?: { docTitle?: string; recipientName?: string }) => {
    console.log(`[Email Dispatched to Backend] To: ${to} | Subject: ${subject}`);
    const event = new CustomEvent('email-sent', {
      detail: { to, subject, templateType }
    });
    window.dispatchEvent(event);

    const token = await db.getAuthToken();

    try {
      const response = await fetch(`${BACKEND_URL}/send-email`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({
          to,
          subject,
          templateType,
          actionUrl,
          docTitle: extraParams?.docTitle,
          recipientName: extraParams?.recipientName
        })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to dispatch email');
      }
      return data;
    } catch (err: any) {
      console.error('[Backend Mailer Failed]', err);
      return { success: false, error: err.message };
    }
  },
  
  sendDocumentEmail: (recipientEmail: string, docTitle: string, signUrl: string) => {
    const subject = `✍️ Signature Requested: ${docTitle}`;
    emailService.send(recipientEmail, subject, 'sign_request', signUrl, { docTitle });
  },

  sendDocumentSignedEmail: (ownerEmail: string, docTitle: string, viewUrl: string) => {
    const subject = `✅ Document Signed: ${docTitle}`;
    emailService.send(ownerEmail, subject, 'document_signed', viewUrl, { docTitle });
  },

  sendTeamInviteEmail: (recipientEmail: string, recipientName: string, inviteUrl: string) => {
    const subject = `👥 Join Your Team on Portaleap`;
    emailService.send(recipientEmail, subject, 'team_invite', inviteUrl, { recipientName });
  },

  sendForgotPasswordReset: (email: string) => {
    const subject = `🔒 Reset Your Portaleap Password`;
    emailService.send(email, subject, 'password_reset', '#');
  }
};
