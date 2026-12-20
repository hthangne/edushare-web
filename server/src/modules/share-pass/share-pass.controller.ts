import { Body, Controller, HttpCode, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { SharePassService } from './share-pass.service';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/auth.guard';

@Controller('api/v1')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SharePassController {
  constructor(private readonly sharePassService: SharePassService) {}

  /**
   * Share khóa học trực tiếp cho email người nhận (hoặc mở phiên Share)
   */
  @Post('enrollments/:id/share')
  @Roles('STUDENT', 'ADMIN')
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  createOrGrantShare(
    @Req() req: any,
    @Param('id') enrollmentId: string,
    @Body() body: { recipientEmail?: string; recipientEmails?: string[] },
  ) {
    return this.sharePassService.createOrGrantShareByEmail(
      req.user.userId,
      enrollmentId,
      body,
      req.ip,
    );
  }

  /**
   * Thu hồi quyền Share tức thì (1 email cụ thể hoặc toàn bộ phiên)
   */
  @Post('enrollments/:id/share/revoke')
  @HttpCode(200)
  @Roles('STUDENT', 'ADMIN')
  revokeShare(
    @Req() req: any,
    @Param('id') enrollmentId: string,
    @Body() body?: { recipientEmail?: string },
  ) {
    return this.sharePassService.revokeShareSession(
      req.user.userId,
      enrollmentId,
      body?.recipientEmail,
      req.ip,
    );
  }

  /**
   * Pass khóa học trực tiếp sang tài khoản email người nhận (2 bước xác nhận, ACID)
   */
  @Post('enrollments/:id/pass')
  @Roles('STUDENT', 'ADMIN')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  passToEmail(
    @Req() req: any,
    @Param('id') enrollmentId: string,
    @Body() body: { confirmed: boolean; recipientEmail: string },
  ) {
    return this.sharePassService.passCourseToEmail(
      req.user.userId,
      enrollmentId,
      body,
      req.ip,
    );
  }

  /**
   * Giới hạn tối đa 5 req/phút/IP chống vét cạn dò mã Share (TC-SEC-04)
   */
  @Post('tokens/redeem-share')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  redeemShare(@Req() req: any, @Body() body: { code: string }) {
    return this.sharePassService.redeemShareCode(req.user.userId, body?.code, req.ip);
  }
}
