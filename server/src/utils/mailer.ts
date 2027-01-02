import * as nodemailer from 'nodemailer';

let transporter: nodemailer.Transporter | null = null;
let cachedKey = '';

function buildConfigKey(): string {
  return [
    process.env.SMTP_HOST || '',
    process.env.SMTP_PORT || '',
    process.env.SMTP_USER || '',
    process.env.SMTP_PASS || '',
  ].join('|');
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_HOST.trim());
}

export function resetMailerTransport(): void {
  if (transporter && typeof transporter.close === 'function') {
    transporter.close();
  }
  transporter = null;
  cachedKey = '';
}

export async function sendEmail({
  to,
  subject,
  text,
  html,
}: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}) {
  if (!isEmailConfigured()) {
    if (process.env.NODE_ENV !== 'production') {
      console.info('SMTP is not configured. Email delivery skipped in development.');
    }
    return null;
  }

  const key = buildConfigKey();
  if (!transporter || cachedKey !== key) {
    resetMailerTransport();
    const port = Number(process.env.SMTP_PORT) || 587;
    const hasAuth = Boolean(process.env.SMTP_USER && process.env.SMTP_USER.trim());
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST!.trim(),
      port,
      secure: port === 465,
      ...(hasAuth
        ? {
            auth: {
              user: process.env.SMTP_USER,
              pass: process.env.SMTP_PASS || '',
            },
          }
        : {}),
      tls: {
        rejectUnauthorized: process.env.NODE_ENV === 'production',
      },
    });
    cachedKey = key;
  }

  const info = await transporter.sendMail({
    from: process.env.EMAIL_FROM || '"Campus Connect" <noreply@campusconnect.rvce.edu.in>',
    to,
    subject,
    text,
    html: html || text,
  });

  if (process.env.NODE_ENV !== 'test') {
    console.log(`✉️ Email sent: ${info.messageId}`);
  }
  return info;
}
