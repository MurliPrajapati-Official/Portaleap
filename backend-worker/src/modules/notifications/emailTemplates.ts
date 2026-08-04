export interface EmailTemplateParams {
  docTitle?: string;
  actionUrl?: string;
  recipientName?: string;
}

const escapeHtml = (str?: string): string => {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

const sanitizeUrl = (url?: string): string => {
  if (!url || typeof url !== 'string') return '#';
  const trimmed = url.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return escapeHtml(trimmed);
  }
  return '#';
};

export const renderEmailTemplate = (templateType: string, params: EmailTemplateParams): string => {
  const safeDocTitle = escapeHtml(params.docTitle) || 'Agreement';
  const safeRecipientName = escapeHtml(params.recipientName) || 'there';
  const safeActionUrl = sanitizeUrl(params.actionUrl);

  if (templateType === 'sign_request') {
    return `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1c1d1f; max-width: 540px; margin: 20px auto; border: 1px solid #e1e4e6; padding: 32px; border-radius: 12px; background: #ffffff; box-shadow: 0 4px 12px rgba(0,0,0,0.03);">
        <div style="display: flex; align-items: center; margin-bottom: 24px;">
          <span style="display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 8px; background: #000; color: #fff; font-size: 18px; font-weight: bold; margin-right: 10px;">A</span>
          <span style="font-size: 16px; font-weight: bold; color: #000; letter-spacing: -0.5px;">Portaleap</span>
        </div>
        <h2 style="font-size: 22px; font-weight: 700; color: #111111; margin-bottom: 12px; letter-spacing: -0.5px;">Onboarding Agreement</h2>
        <p style="font-size: 14px; color: #505256; line-height: 1.6; margin-bottom: 24px;">You have been requested to review, fill out, and digitally sign: <strong style="color: #000;">${safeDocTitle}</strong>.</p>
        <p style="margin: 28px 0 12px;">
          <a href="${safeActionUrl}" style="background-color: #000000; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block; text-align: center; width: 100%; box-sizing: border-box; box-shadow: 0 4px 8px rgba(0,0,0,0.1);">Review & Sign Agreement</a>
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
        <p style="font-size: 14px; color: #505256; line-height: 1.6; margin-bottom: 24px;">Great news! Your client has successfully completed and digitally finalized all fields on: <strong style="color: #000;">${safeDocTitle}</strong>.</p>
        <p style="margin: 28px 0 12px;">
          <a href="${safeActionUrl}" style="background-color: #10B981; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block; text-align: center; width: 100%; box-sizing: border-box; box-shadow: 0 4px 8px rgba(16,185,129,0.2);">Open Completed Document</a>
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
        <p style="font-size: 14px; color: #505256; line-height: 1.6; margin-bottom: 24px;">Hi ${safeRecipientName}, you have been invited to collaborate as a team member on Portaleap. Click below to register and join your agency roster.</p>
        <p style="margin: 28px 0 12px;">
          <a href="${safeActionUrl}" style="background-color: #000000; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block; text-align: center; width: 100%; box-sizing: border-box;">Accept Invitation & Join Team</a>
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
          <a href="${safeActionUrl}" style="background-color: #3b9eff; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block; text-align: center; width: 100%; box-sizing: border-box;">Configure New Password</a>
        </p>
        <p style="color: #888e90; font-size: 12px; line-height: 1.5; margin-top: 32px; border-top: 1px solid #f1f3f5; padding-top: 20px;">If you did not request a password change, you can safely ignore this message and continue using your current password.</p>
      </div>
    `;
  }

  return '';
};
