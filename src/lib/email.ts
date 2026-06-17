import { supabase, OWNER_EMAIL } from './supabase';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3001';

export interface EmailEventDetail {
  to: string;
  subject: string;
  body: string;
  templateType: 'sign_request' | 'document_signed' | 'password_reset';
}

export const emailService = {
  send: async (to: string, subject: string, templateType: EmailEventDetail['templateType'] | 'team_invite', actionUrl?: string, extraParams?: { docTitle?: string; recipientName?: string }) => {
    console.log(`[Email Dispatched to Backend] To: ${to} | Subject: ${subject}`);
    const event = new CustomEvent('email-sent', {
      detail: { to, subject, templateType }
    });
    window.dispatchEvent(event);

    let token = null;
    if (supabase) {
      const { data: { session } } = await supabase.auth.getSession();
      token = session?.access_token;
    } else {
      const mockUserEmail = localStorage.getItem('mock_user_email') || OWNER_EMAIL;
      token = `mock_token:${mockUserEmail}`;
    }

    try {
      const response = await fetch(`${BACKEND_URL}/api/send-email`, {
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
      console.log('[Backend Mailer Success]', data);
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
