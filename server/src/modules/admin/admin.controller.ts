import { Body, Controller, Get, Param, Patch, Req, UseGuards } from '@nestjs/common';
import { AdminService } from './admin.service';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/auth.guard';

@Controller('api/v1/admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('courses/pending')
  getPendingCourses() {
    return this.adminService.getPendingCourses();
  }

  @Patch('courses/:id/review')
  reviewCourse(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { decision: 'PUBLISHED' | 'REJECTED' },
  ) {
    return this.adminService.reviewCourse(req.user.userId, id, body.decision, req.ip);
  }

  @Get('instructors/:id/kyc')
  getInstructorKyc(@Req() req: any, @Param('id') id: string) {
    return this.adminService.getInstructorKycDecrypted(req.user.userId, id, req.ip);
  }

  @Get('orders')
  getOrders() {
    return this.adminService.getAllOrders();
  }

  @Patch('orders/:id/refund')
  markRefund(@Req() req: any, @Param('id') id: string, @Body() body: { refundReference: string }) {
    return this.adminService.markRefundCompleted(
      req.user.userId,
      id,
      body.refundReference,
      req.ip,
    );
  }

  @Get('integrity')
  checkIntegrity() {
    return this.adminService.runIntegrityChecks();
  }

  @Get('audit-logs')
  getAuditLogs() {
    return this.adminService.getAuditLogs();
  }
}
