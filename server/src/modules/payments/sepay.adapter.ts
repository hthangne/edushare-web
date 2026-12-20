import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';
import {
  PaymentGatewayAdapter,
  PaymentInitRequest,
  PaymentInitResponse,
} from './payment-gateway.interface';
import { timingSafeEqualStr } from '../../common/crypto.util';

/**
 * Adapter dự phòng cho cổng SePay Sandbox (Hosted Checkout — HMAC-SHA256 Base64 & X-Secret-Key)
 * Minh họa khả năng mở rộng đa cổng theo Adapter Pattern trong Chương 5.
 */
@Injectable()
export class SepaySandboxAdapter implements PaymentGatewayAdapter {
  readonly providerName = 'SEPAY';

  createPaymentUrl(req: PaymentInitRequest): PaymentInitResponse {
    const merchant = process.env.SEPAY_MERCHANT_ID || 'SP-DEMO-EDUSHARE';
    const secret = process.env.SEPAY_SECRET_KEY || 'SEPAY_DEMO_SECRET';
    const checkoutUrl =
      process.env.SEPAY_CHECKOUT_URL || 'https://pay-sandbox.sepay.vn/v1/checkout/init';
    const baseReturn = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/payment-result`;

    const fields: Record<string, string> = {
      order_amount: String(Math.round(req.amountVnd)),
      merchant,
      currency: 'VND',
      operation: 'PURCHASE',
      order_description: req.orderInfo,
      order_invoice_number: req.transactionRef,
      success_url: `${baseReturn}?vnp_TxnRef=${req.transactionRef}&provider=sepay`,
      error_url: `${baseReturn}?vnp_TxnRef=${req.transactionRef}&status=error`,
      cancel_url: `${baseReturn}?vnp_TxnRef=${req.transactionRef}&status=cancel`,
    };

    const raw = Object.entries(fields)
      .map(([k, v]) => `${k}=${v}`)
      .join(',');
    fields.signature = crypto.createHmac('sha256', secret).update(raw).digest('base64');

    return {
      provider: this.providerName,
      paymentUrl: checkoutUrl,
      fields,
    };
  }

  verifyIpnHeader(headerSecret?: string): boolean {
    const expected = process.env.SEPAY_IPN_SECRET || '';
    if (!expected || !headerSecret) return false;
    return timingSafeEqualStr(headerSecret, expected);
  }
}
