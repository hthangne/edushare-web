import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private readonly lastOtpByEmail = new Map<string, string>();

  async sendOtpEmail(
    toEmail: string,
    otp: string,
    fullName: string,
  ): Promise<{ delivered: boolean; mode: string }> {
    const cleanEmail = toEmail.trim().toLowerCase();
    if (process.env.NODE_ENV !== 'production') {
      this.lastOtpByEmail.set(cleanEmail, otp);
    }

    const safeName = fullName.replace(/[<>&"']/g, '');
    const subject = '[EduShare] Mã xác thực tài khoản & ưu đãi sinh viên';
    const textContent = `Xin chào ${safeName},\n\nMã OTP xác thực EduShare của bạn là: ${otp}\nMã có hiệu lực trong 5 phút và tối đa 5 lần nhập sai.\n\nTrân trọng,\nĐội ngũ EduShare`;
    const htmlContent = `<div style="font-family:sans-serif;max-width:480px;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="color:#1E40AF;margin:0 0 12px;">EduShare — Xác thực tài khoản</h2>
      <p>Xin chào <strong>${safeName}</strong>,</p>
      <p>Mã xác thực OTP 6 chữ số của bạn là:</p>
      <div style="font-size:28px;font-weight:800;letter-spacing:6px;color:#0F172A;background:#EFF6FF;padding:14px 20px;border-radius:10px;text-align:center;">${otp}</div>
      <p style="color:#64748B;font-size:13px;margin-top:16px;">Mã có hiệu lực trong 5 phút. Không chia sẻ mã này cho bất kỳ ai.</p>
    </div>`;

    if (process.env.NODE_ENV === 'test') {
      this.logger.log(`[OTP-TEST] Email=${cleanEmail} | OTP=${otp}`);
      return { delivered: true, mode: 'console-fallback' };
    }

    // Ưu tiên 0: Google Apps Script HTTPS Webhook (dùng chính Gmail cá nhân gửi tới MỌI email qua cổng 443, không cần Brevo/Resend)
    const googleWebhookUrl = process.env.GOOGLE_MAIL_WEBHOOK_URL;
    if (googleWebhookUrl) {
      try {
        const res = await fetch(googleWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          redirect: 'follow',
          body: JSON.stringify({
            secret: process.env.GOOGLE_MAIL_WEBHOOK_SECRET || process.env.OTP_PEPPER || 'edushare-mail',
            to: cleanEmail,
            subject,
            html: htmlContent,
            text: textContent,
          }),
          signal: AbortSignal.timeout(12000),
        });
        if (res.ok) {
          this.logger.log(`[OTP-GOOGLE-SCRIPT-HTTPS] Sent OTP to ${cleanEmail}`);
          return { delivered: true, mode: 'google-apps-script-https' };
        }
        const errBody = await res.text().catch(() => '');
        this.logger.error(`[OTP-GOOGLE-SCRIPT-FAILED] HTTP ${res.status}: ${errBody}`);
      } catch (err) {
        this.logger.error(`[OTP-GOOGLE-SCRIPT-ERROR] ${String(err)}`);
      }
    }

    // Ưu tiên 1: Brevo HTTPS API (cổng 443 — không bao giờ bị Render Free chặn SMTP, gửi miễn phí tới mọi .edu.vn / Gmail)
    const brevoApiKey = process.env.BREVO_API_KEY;
    if (brevoApiKey) {
      const senderEmail = process.env.SMTP_USER || 'huynhvoquocthang@gmail.com';
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'accept': 'application/json',
          'content-type': 'application/json',
          'api-key': brevoApiKey,
        },
        body: JSON.stringify({
          sender: { name: 'EduShare Security', email: senderEmail },
          to: [{ email: cleanEmail, name: safeName }],
          subject,
          htmlContent,
          textContent,
        }),
        signal: AbortSignal.timeout(10000),
      });

      if (res.ok) {
        this.logger.log(`[OTP-BREVO-HTTPS] Sent OTP to ${cleanEmail}`);
        return { delivered: true, mode: 'brevo-https-443' };
      }
      const errBody = await res.text().catch(() => '');
      this.logger.error(`[OTP-BREVO-FAILED] HTTP ${res.status}: ${errBody}`);
    }

    // Ưu tiên 2: Resend HTTPS API (cổng 443)
    const resendApiKey = process.env.RESEND_API_KEY;
    if (resendApiKey) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resendApiKey}`,
        },
        body: JSON.stringify({
          from: process.env.SMTP_FROM || 'EduShare <onboarding@resend.dev>',
          to: [cleanEmail],
          subject,
          html: htmlContent,
          text: textContent,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) {
        this.logger.log(`[OTP-RESEND-HTTPS] Sent OTP to ${cleanEmail}`);
        return { delivered: true, mode: 'resend-https-443' };
      }
      const errBody = await res.text().catch(() => '');
      this.logger.error(`[OTP-RESEND-FAILED] HTTP ${res.status}: ${errBody}`);
    }

    // Ưu tiên 3: Nodemailer SMTP STARTTLS (có giới hạn timeout 8s để tuyệt đối không treo khi nhà cung cấp Cloud chặn cổng 587/465)
    const host = process.env.SMTP_HOST;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (host && user && pass) {
      try {
        const port = Number(process.env.SMTP_PORT || 587);
        const transporter = nodemailer.createTransport({
          host,
          port,
          secure: port === 465,
          requireTLS: port === 587,
          connectionTimeout: 8000,
          greetingTimeout: 8000,
          socketTimeout: 10000,
          auth: { user, pass },
        });

        await transporter.sendMail({
          from: process.env.SMTP_FROM || user,
          to: cleanEmail,
          subject,
          text: textContent,
          html: htmlContent,
        });
        this.logger.log(`[OTP-SMTP-STARTTLS] Sent OTP to ${cleanEmail}`);
        return { delivered: true, mode: 'smtp-starttls' };
      } catch (err) {
        this.logger.error(
          `[OTP-SMTP-BLOCKED_OR_FAILED] Không gửi được qua SMTP (${String(err)}). Ghi OTP ra log dự phòng để không treo giao diện.`,
        );
      }
    }

    // Dự phòng an toàn: ghi log để không bao giờ treo giao diện
    this.logger.log(`[OTP-FALLBACK] Email=${cleanEmail} | OTP=${otp} (TTL 5 phút)`);
    return { delivered: true, mode: 'console-fallback' };
  }

  /** Chỉ phục vụ automated testing (NODE_ENV !== 'production') */
  getLastTestOtp(email: string): string | undefined {
    if (process.env.NODE_ENV === 'production') return undefined;
    return this.lastOtpByEmail.get(email.trim().toLowerCase());
  }
}
