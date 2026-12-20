import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private readonly lastOtpByEmail = new Map<string, string>();

  async sendOtpEmail(toEmail: string, otp: string, fullName: string): Promise<{ delivered: boolean; mode: string }> {
    const cleanEmail = toEmail.trim().toLowerCase();
    // Store in memory only when in dev/test to support automated E2E tests
    if (process.env.NODE_ENV !== 'production') {
      this.lastOtpByEmail.set(cleanEmail, otp);
    }

    const host = process.env.SMTP_HOST;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (!host || !user || !pass || process.env.NODE_ENV === 'test') {
      this.logger.log(`[OTP-DEV/TEST] Email=${cleanEmail} | OTP=${otp} (TTL 5 phút)`);
      return { delivered: true, mode: 'console-fallback' };
    }

    const port = Number(process.env.SMTP_PORT || 587);
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      requireTLS: port === 587, // Bắt buộc STARTTLS theo chính sách an toàn truyền tải
      auth: { user, pass },
    });

    const safeName = fullName.replace(/[<>&"']/g, '');
    await transporter.sendMail({
      from: process.env.SMTP_FROM || user,
      to: cleanEmail,
      subject: '[EduShare] Mã xác thực sinh viên (.edu.vn) của bạn',
      text: `Xin chào ${safeName},\n\nMã OTP xác thực tài khoản EduShare của bạn là: ${otp}\nMã có hiệu lực trong 5 phút và tối đa 5 lần nhập sai.\n\nTrân trọng,\nĐội ngũ EduShare`,
      html: `<div style="font-family:sans-serif;max-width:480px;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
        <h2 style="color:#1E40AF;margin:0 0 12px;">EduShare — Xác thực sinh viên</h2>
        <p>Xin chào <strong>${safeName}</strong>,</p>
        <p>Mã xác thực OTP 6 chữ số của bạn là:</p>
        <div style="font-size:28px;font-weight:800;letter-spacing:6px;color:#0F172A;background:#EFF6FF;padding:14px 20px;border-radius:10px;text-align:center;">${otp}</div>
        <p style="color:#64748B;font-size:13px;margin-top:16px;">Mã có hiệu lực trong 5 phút. Không chia sẻ mã này cho bất kỳ ai.</p>
      </div>`,
    });

    return { delivered: true, mode: 'smtp-starttls' };
  }

  /** Chỉ phục vụ automated testing (NODE_ENV !== 'production') */
  getLastTestOtp(email: string): string | undefined {
    if (process.env.NODE_ENV === 'production') return undefined;
    return this.lastOtpByEmail.get(email.trim().toLowerCase());
  }
}
