const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3001';

export interface EmailEventDetail {
  to: string;
  subject: string;
  body: string;
  templateType: 'sign_request' | 'document_signed' | 'password_reset';
}

export const emailService = {
  send: async (to: string, subject: string, body: string, templateType: EmailEventDetail['templateType'], actionUrl?: string) => {
    console.log(`[Email Dispatched to Backend] To: ${to} | Subject: ${subject}`);
    const event = new CustomEvent('email-sent', {
      detail: { to, subject, body, templateType }
    });
    window.dispatchEvent(event);

    try {
      const response = await fetch(`${BACKEND_URL}/api/send-email`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          to,
          subject,
          body,
          actionUrl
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
    const body = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1c1d1f; max-width: 540px; margin: 20px auto; border: 1px solid #e1e4e6; padding: 32px; border-radius: 12px; background: #ffffff; box-shadow: 0 4px 12px rgba(0,0,0,0.03);">
        <div style="display: flex; align-items: center; margin-bottom: 24px;">
          <span style="display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 8px; background: #000; color: #fff; font-size: 18px; font-weight: bold; margin-right: 10px;">A</span>
          <span style="font-size: 16px; font-weight: bold; color: #000; letter-spacing: -0.5px;">AgencyFlow</span>
        </div>
        <h2 style="font-size: 22px; font-weight: 700; color: #111111; margin-bottom: 12px; letter-spacing: -0.5px;">Onboarding Agreement</h2>
        <p style="font-size: 14px; color: #505256; line-height: 1.6; margin-bottom: 24px;">You have been requested to review, fill out, and digitally sign: <strong style="color: #000;">${docTitle}</strong>.</p>
        <p style="margin: 28px 0 12px;">
          <a href="${signUrl}" style="background-color: #000000; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block; text-align: center; width: 100%; box-sizing: border-box; box-shadow: 0 4px 8px rgba(0,0,0,0.1);">Review & Sign Agreement</a>
        </p>
        <p style="color: #888e90; font-size: 12px; line-height: 1.5; margin-top: 32px; border-top: 1px solid #f1f3f5; paddingTop: 20px;">This secure signing link is unique to your client profile. If you have questions about this contract request, please contact the sending agency directly.</p>
      </div>
    `;
    emailService.send(recipientEmail, subject, body, 'sign_request', signUrl);
  },

  sendDocumentSignedEmail: (ownerEmail: string, docTitle: string, viewUrl: string) => {
    const subject = `✅ Document Signed: ${docTitle}`;
    const body = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1c1d1f; max-width: 540px; margin: 20px auto; border: 1px solid #e1e4e6; padding: 32px; border-radius: 12px; background: #ffffff; box-shadow: 0 4px 12px rgba(0,0,0,0.03);">
        <div style="display: flex; align-items: center; margin-bottom: 24px;">
          <span style="display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 8px; background: #10B981; color: #fff; font-size: 18px; font-weight: bold; margin-right: 10px;">✓</span>
          <span style="font-size: 16px; font-weight: bold; color: #000; letter-spacing: -0.5px;">AgencyFlow</span>
        </div>
        <h2 style="font-size: 22px; font-weight: 700; color: #10B981; margin-bottom: 12px; letter-spacing: -0.5px;">Client Completed Signing!</h2>
        <p style="font-size: 14px; color: #505256; line-height: 1.6; margin-bottom: 24px;">Great news! Your client has successfully completed and digitally finalized all fields on: <strong style="color: #000;">${docTitle}</strong>.</p>
        <p style="margin: 28px 0 12px;">
          <a href="${viewUrl}" style="background-color: #10B981; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block; text-align: center; width: 100%; box-sizing: border-box; box-shadow: 0 4px 8px rgba(16,185,129,0.2);">Open Completed Document</a>
        </p>
        <p style="color: #888e90; font-size: 12px; line-height: 1.5; margin-top: 32px; border-top: 1px solid #f1f3f5; paddingTop: 20px;">You can view detailed client responses, download certified PDFs, and view full onboarding timeline logs inside your active dashboard portal.</p>
      </div>
    `;
    emailService.send(ownerEmail, subject, body, 'document_signed', viewUrl);
  },

  sendTeamInviteEmail: (recipientEmail: string, recipientName: string, inviteUrl: string) => {
    const subject = `👥 Join Your Team on AgencyFlow`;
    const body = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1c1d1f; max-width: 540px; margin: 20px auto; border: 1px solid #e1e4e6; padding: 32px; border-radius: 12px; background: #ffffff; box-shadow: 0 4px 12px rgba(0,0,0,0.03);">
        <div style="display: flex; align-items: center; margin-bottom: 24px;">
          <span style="display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 8px; background: #000; color: #fff; font-size: 18px; font-weight: bold; margin-right: 10px;">A</span>
          <span style="font-size: 16px; font-weight: bold; color: #000; letter-spacing: -0.5px;">AgencyFlow</span>
        </div>
        <h2 style="font-size: 22px; font-weight: 700; color: #111111; margin-bottom: 12px; letter-spacing: -0.5px;">You have been invited!</h2>
        <p style="font-size: 14px; color: #505256; line-height: 1.6; margin-bottom: 24px;">Hi ${recipientName}, you have been invited to collaborate as a team member on AgencyFlow. Click below to register and join your agency roster.</p>
        <p style="margin: 28px 0 12px;">
          <a href="${inviteUrl}" style="background-color: #000000; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block; text-align: center; width: 100%; box-sizing: border-box;">Accept Invitation & Join Team</a>
        </p>
        <p style="color: #888e90; font-size: 12px; line-height: 1.5; margin-top: 32px; border-top: 1px solid #f1f3f5; paddingTop: 20px;">If you did not expect this invitation, please contact your administrator.</p>
      </div>
    `;
    emailService.send(recipientEmail, subject, body, 'sign_request', inviteUrl);
  },

  sendForgotPasswordReset: (email: string) => {
    const subject = `🔒 Reset Your AgencyFlow Password`;
    const body = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1c1d1f; max-width: 540px; margin: 20px auto; border: 1px solid #e1e4e6; padding: 32px; border-radius: 12px; background: #ffffff; box-shadow: 0 4px 12px rgba(0,0,0,0.03);">
        <div style="display: flex; align-items: center; margin-bottom: 24px;">
          <span style="display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 8px; background: #000; color: #fff; font-size: 18px; font-weight: bold; margin-right: 10px;">A</span>
          <span style="font-size: 16px; font-weight: bold; color: #000; letter-spacing: -0.5px;">AgencyFlow</span>
        </div>
        <h2 style="font-size: 22px; font-weight: 700; color: #111111; margin-bottom: 12px; letter-spacing: -0.5px;">Password Recovery Request</h2>
        <p style="font-size: 14px; color: #505256; line-height: 1.6; margin-bottom: 24px;">We received a request to reset the password for your AgencyFlow profile. Click the secure link below to proceed.</p>
        <p style="margin: 28px 0 12px;">
          <a href="#" style="background-color: #3b9eff; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block; text-align: center; width: 100%; box-sizing: border-box;">Configure New Password</a>
        </p>
        <p style="color: #888e90; font-size: 12px; line-height: 1.5; margin-top: 32px; border-top: 1px solid #f1f3f5; paddingTop: 20px;">If you did not request a password change, you can safely ignore this message and continue using your current password.</p>
      </div>
    `;
    emailService.send(email, subject, body, 'password_reset', '#');
  }
};
