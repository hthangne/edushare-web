import { Module } from '@nestjs/common';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { VnpaySandboxAdapter } from './vnpay.adapter';
import { SepaySandboxAdapter } from './sepay.adapter';

@Module({
  controllers: [PaymentsController],
  providers: [PaymentsService, VnpaySandboxAdapter, SepaySandboxAdapter],
  exports: [PaymentsService, VnpaySandboxAdapter, SepaySandboxAdapter],
})
export class PaymentsModule {}
