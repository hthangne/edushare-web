import { Controller, Get, Query, Req } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { PaymentsService } from './payments.service';

@Controller('api/v1/payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  /**
   * Điểm tiếp nhận VNPay IPN (Server-to-Server):
   * Miễn trừ Rate Limit & JWT vì đã bảo vệ bằng chữ ký HMAC-SHA512 (timingSafeEqual).
   */
  @Get('vnpay-ipn')
  @SkipThrottle()
  handleVnpayIpn(@Query() query: Record<string, string>, @Req() req: any) {
    return this.paymentsService.handleVnpayIpn(query, req.ip);
  }
}
