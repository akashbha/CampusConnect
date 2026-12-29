import * as nodemailer from 'nodemailer';

let transporter: nodemailer.Transporter | null = null;

export async function sendEmail({ to, subject, text, html }: { to: string, subject: string, text: string, html?: string }) {
  if (!transporter) {
    if (process.env.SMTP_HOST && process.env.SMTP_USER) {
      transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
    } else {
      if (process.env.NODE_ENV !== 'production') {
        console.info('SMTP is not configured. Email delivery skipped in development.');
      }
      return null;

    }
  }

  const info = await transporter.sendMail({
    from: process.env.EMAIL_FROM || '"Campus Connect" <noreply@campusconnect.rvce.edu.in>',
    to,
    subject,
    text,
    html: html || text,
  });

  console.log(`✉️ Email sent: ${info.messageId}`);

  
  return info;
}
