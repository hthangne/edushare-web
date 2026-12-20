import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { AuditService } from '../common/audit.service';
import { MailerService } from '../common/mailer.service';

@Global()
@Module({
  providers: [PrismaService, AuditService, MailerService],
  exports: [PrismaService, AuditService, MailerService],
})
export class PrismaModule {}
