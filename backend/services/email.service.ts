import nodemailer from 'nodemailer';

export interface SendResetEmailParams {
  to: string;
  userName: string;
  userId: number;
  token: string;
}

export interface EmailSendResult {
  sent: boolean;
  mode: 'smtp' | 'preview';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getSmtpConfig() {
  const host = process.env.SMTP_HOST?.trim() ?? '';
  const portRaw = Number(process.env.SMTP_PORT?.trim() || '587');
  const port = Number.isFinite(portRaw) && portRaw > 0 ? portRaw : 587;
  const user = process.env.SMTP_USER?.trim() ?? '';
  const pass = process.env.SMTP_PASS?.trim() ?? '';
  const from = process.env.SMTP_FROM?.trim() || user || 'no-reply@kicks.pk';

  return { host, port, user, pass, from };
}

export function isSmtpConfigured(): boolean {
  const cfg = getSmtpConfig();
  return cfg.host.length > 0 && cfg.user.length > 0 && cfg.pass.length > 0;
}

export async function sendPasswordResetTokenEmail({
  to,
  userName,
  userId,
  token,
}: SendResetEmailParams): Promise<EmailSendResult> {
  if (!isSmtpConfigured()) {
    return { sent: false, mode: 'preview' };
  }

  const cfg = getSmtpConfig();
  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.port === 465,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
  });

  const safeName = escapeHtml(userName);
  const safeToken = escapeHtml(token);
  const safeEmail = escapeHtml(to);

  await transporter.sendMail({
    from: `KICKS. Store <${cfg.from}>`,
    to,
    subject: 'KICKS. Password Reset Verification Token',
    text: [
      `Hello ${userName},`,
      '',
      `We received a password reset request for your KICKS. account (Member ID: #${userId}, Email: ${to}).`,
      '',
      `Your email verification token is: ${token}`,
      '',
      'This token expires in 15 minutes and can only be used once. Enter this token in the Reset Password form to set your new password.',
      '',
      'If you did not request this, you can safely ignore this email.',
    ].join('\n'),
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #111111; background-color: #ffffff; border: 1px solid #e5e5e5; border-radius: 12px;">
        <div style="font-size: 22px; font-weight: 800; letter-spacing: -0.02em; margin-bottom: 16px;">KICKS.</div>
        <p style="font-size: 14px; line-height: 1.5; margin: 0 0 12px;">Hello ${safeName},</p>
        <p style="font-size: 14px; line-height: 1.5; color: #525252; margin: 0 0 18px;">
          Use the verification token below to confirm your email (<strong>${safeEmail}</strong> · Member ID <strong>#${userId}</strong>) and save a new password.
        </p>
        <div style="background-color: #f4f4f5; border: 1px solid #e4e4e7; border-radius: 10px; padding: 16px; text-align: center; margin-bottom: 18px;">
          <span style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 24px; font-weight: 700; letter-spacing: 0.16em; color: #09090b;">
            ${safeToken}
          </span>
        </div>
        <p style="font-size: 12px; line-height: 1.5; color: #71717a; margin: 0;">
          This verification token is valid for 15 minutes and works once. If you did not request a password reset, please ignore this email.
        </p>
      </div>
    `,
  });

  return { sent: true, mode: 'smtp' };
}

export async function sendAccountVerificationEmail({
  to,
  userName,
  userId,
  token,
}: SendResetEmailParams): Promise<EmailSendResult> {
  if (!isSmtpConfigured()) {
    return { sent: false, mode: 'preview' };
  }

  const cfg = getSmtpConfig();
  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.port === 465,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
  });

  const safeName = escapeHtml(userName);
  const safeToken = escapeHtml(token);
  const safeEmail = escapeHtml(to);

  await transporter.sendMail({
    from: `KICKS. Store <${cfg.from}>`,
    to,
    subject: 'KICKS. Account Verification Code',
    text: [
      `Hello ${userName},`,
      '',
      `Use the verification code below to verify your KICKS. account (Member ID: #${userId}, Email: ${to}) and unlock your order history:`,
      '',
      `Verification Code: ${token}`,
      '',
      'This code expires in 15 minutes and can only be used once.',
    ].join('\n'),
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #111111; background-color: #ffffff; border: 1px solid #e5e5e5; border-radius: 12px;">
        <div style="font-size: 22px; font-weight: 800; letter-spacing: -0.02em; margin-bottom: 16px;">KICKS.</div>
        <p style="font-size: 14px; line-height: 1.5; margin: 0 0 12px;">Hello ${safeName},</p>
        <p style="font-size: 14px; line-height: 1.5; color: #525252; margin: 0 0 18px;">
          Enter this code to verify your account (<strong>${safeEmail}</strong> · Member ID <strong>#${userId}</strong>) and view your order history.
        </p>
        <div style="background-color: #f4f4f5; border: 1px solid #e4e4e7; border-radius: 10px; padding: 16px; text-align: center; margin-bottom: 18px;">
          <span style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 24px; font-weight: 700; letter-spacing: 0.16em; color: #09090b;">
            ${safeToken}
          </span>
        </div>
        <p style="font-size: 12px; line-height: 1.5; color: #71717a; margin: 0;">
          This verification code is valid for 15 minutes.
        </p>
      </div>
    `,
  });

  return { sent: true, mode: 'smtp' };
}

