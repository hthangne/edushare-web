export interface PaymentInitRequest {
  transactionRef: string;
  amountVnd: number;
  orderInfo: string;
  clientIp: string;
  expiresAt: Date;
}

export interface PaymentInitResponse {
  provider: string;
  paymentUrl: string;
  fields?: Record<string, string>;
}

export interface PaymentGatewayAdapter {
  readonly providerName: string;
  createPaymentUrl(req: PaymentInitRequest): PaymentInitResponse;
}
