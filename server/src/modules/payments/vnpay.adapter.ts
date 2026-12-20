import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';
import {
  PaymentGatewayAdapter,
  PaymentInitRequest,
  PaymentInitResponse,
} from './payment-gateway.interface';
import { timingSafeEqualHex } from '../../common/crypto.util';

/**
 * Định dạng thời gian chuẩn VNPay (YYYYMMDDHHmmss theo múi giờ UTC+7 Việt Nam)
 */
export function formatVnpayDate(date: Date): string {
  const vnTime = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    vnTime.getUTCFullYear() +
    pad(vnTime.getUTCMonth() + 1) +
    pad(vnTime.getUTCDate()) +
    pad(vnTime.getUTCHours()) +
    pad(vnTime.getUTCMinutes()) +
    pad(vnTime.getUTCSeconds())
  );
}

/**
 * Chuẩn hóa chuỗi tham số và ký HMAC-SHA512 theo đặc tả VNPay v2.1.0
 */
export function buildSortedVnpayQuery(params: Record<string, string | number | undefined>): string {
  const keys = Object.keys(params)
    .filter(
      (k) =>
        k !== 'vnp_SecureHash' &&
        k !== 'vnp_SecureHashType' &&
        params[k] !== undefined &&
        params[k] !== null &&
        String(params[k]) !== '',
    )
    .sort();

  return keys
    .map(
      (k) =>
        `${encodeURIComponent(k)}=${encodeURIComponent(String(params[k])).replace(/%20/g, '+')}`,
    )
    .join('&');
}

export function signVnpayHmacSha512(signData: string, secret: string): string {
  return crypto
    .createHmac('sha512', secret)
    .update(Buffer.from(signData, 'utf-8'))
    .digest('hex');
}

@Injectable()
export class VnpaySandboxAdapter implements PaymentGatewayAdapter {
  readonly providerName = 'VNPAY';

  private getConfig() {
    const tmnCode = process.env.VNP_TMN_CODE || 'EDUSHARE1';
    const hashSecret =
      process.env.VNP_HASH_SECRET || 'EDUSHARE_SANDBOX_SECRET_KEY_2026_CO3027_HCMUT';
    const vnpUrl =
      process.env.VNP_URL || 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html';
    // Luôn lấy Return URL từ cấu hình server, tuyệt đối không nhận từ client (chống Open Redirect)
    const returnUrl =
      process.env.VNP_RETURN_URL ||
      `${process.env.FRONTEND_URL || 'http://localhost:5173'}/payment-result`;
    return { tmnCode, hashSecret, vnpUrl, returnUrl };
  }

  createPaymentUrl(req: PaymentInitRequest): PaymentInitResponse {
    const { tmnCode, hashSecret, vnpUrl, returnUrl } = this.getConfig();
    const now = new Date();
    const cleanIp = (req.clientIp || '127.0.0.1').replace(/^::ffff:/, '');

    const vnpParams: Record<string, string | number> = {
      vnp_Version: '2.1.0',
      vnp_Command: 'pay',
      vnp_TmnCode: tmnCode,
      vnp_Locale: 'vn',
      vnp_CurrCode: 'VND',
      vnp_TxnRef: req.transactionRef,
      vnp_OrderInfo: req.orderInfo,
      vnp_OrderType: 'education',
      vnp_Amount: Math.round(req.amountVnd) * 100,
      vnp_ReturnUrl: returnUrl,
      vnp_IpAddr: cleanIp === '::1' ? '127.0.0.1' : cleanIp,
      vnp_CreateDate: formatVnpayDate(now),
      vnp_ExpireDate: formatVnpayDate(req.expiresAt),
    };

    const signData = buildSortedVnpayQuery(vnpParams);
    const secureHash = signVnpayHmacSha512(signData, hashSecret);

    return {
      provider: this.providerName,
      paymentUrl: `${vnpUrl}?${signData}&vnp_SecureHash=${secureHash}`,
    };
  }

  verifyIpnSignature(query: Record<string, string>): boolean {
    const { hashSecret } = this.getConfig();
    const receivedHash = String(query.vnp_SecureHash || '');
    if (!receivedHash) return false;
    const signData = buildSortedVnpayQuery(query);
    const expectedHash = signVnpayHmacSha512(signData, hashSecret);
    return timingSafeEqualHex(receivedHash, expectedHash);
  }
}
