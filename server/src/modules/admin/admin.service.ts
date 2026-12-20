import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit.service';
import { decryptAes256Gcm } from '../../common/crypto.util';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async getPendingCourses() {
    const courses = await this.prisma.course.findMany({
      where: { status: { in: ['PENDING_REVIEW', 'DRAFT', 'REJECTED'] } },
      orderBy: { created_at: 'desc' },
    });
    return { courses };
  }

  async reviewCourse(
    adminId: string,
    courseId: string,
    decision: 'PUBLISHED' | 'REJECTED',
    ipAddress?: string,
  ) {
    if (decision !== 'PUBLISHED' && decision !== 'REJECTED') {
      throw new BadRequestException('Trạng thái duyệt phải là PUBLISHED hoặc REJECTED.');
    }

    const course = await this.prisma.course.findUnique({ where: { course_id: courseId } });
    if (!course) throw new NotFoundException('Không tìm thấy khóa học.');

    const updated = await this.prisma.course.update({
      where: { course_id: courseId },
      data: { status: decision },
    });

    await this.audit.log({
      actorId: adminId,
      actorRole: 'ADMIN',
      action: `ADMIN_COURSE_${decision}`,
      targetType: 'COURSE',
      targetId: courseId,
      metadata: { previousStatus: course.status, newStatus: decision },
      ipAddress,
    });

    return { course: updated };
  }

  /**
   * Chỉ ADMIN được phép giải mã thông tin định danh Giảng viên (AES-256-GCM) và bắt buộc ghi Audit Log
   */
  async getInstructorKycDecrypted(adminId: string, instructorUserId: string, ipAddress?: string) {
    const profile = await this.prisma.instructorProfile.findUnique({
      where: { user_id: instructorUserId },
      include: { user: { select: { full_name: true, edu_email: true } } },
    });
    if (!profile) throw new NotFoundException('Không tìm thấy hồ sơ định danh giảng viên.');

    const decrypted = {
      instructorId: profile.user_id,
      fullName: profile.user.full_name,
      email: profile.user.edu_email,
      cccd: decryptAes256Gcm(profile.cccd_encrypted),
      taxCode: decryptAes256Gcm(profile.tax_code_encrypted),
      bankAccount: decryptAes256Gcm(profile.bank_account_encrypted),
      bankName: profile.bank_name,
      verifiedAt: profile.verified_at,
    };

    await this.audit.log({
      actorId: adminId,
      actorRole: 'ADMIN',
      action: 'ADMIN_DECRYPT_INSTRUCTOR_KYC',
      targetType: 'INSTRUCTOR_PROFILE',
      targetId: profile.id,
      metadata: { targetInstructorId: instructorUserId },
      ipAddress,
    });

    return decrypted;
  }

  async getAllOrders() {
    const orders = await this.prisma.order.findMany({
      include: {
        buyer: { select: { edu_email: true, full_name: true } },
        course: { select: { code: true, title: true } },
        revenue_ledger: true,
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
    return { orders };
  }

  async markRefundCompleted(
    adminId: string,
    orderId: string,
    refundReference: string,
    ipAddress?: string,
  ) {
    const order = await this.prisma.order.findUnique({ where: { order_id: orderId } });
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng.');
    if (!refundReference || refundReference.trim().length < 4) {
      throw new BadRequestException('Vui lòng nhập mã giao dịch hoàn tiền hợp lệ.');
    }

    const updated = await this.prisma.order.update({
      where: { order_id: orderId },
      data: {
        status: 'CANCELLED',
        refund_reference: refundReference.trim(),
      },
    });

    await this.prisma.orderStatusHistory.create({
      data: {
        order_id: orderId,
        from_status: order.status,
        to_status: 'CANCELLED',
        actor_type: 'ADMIN',
        actor_id: adminId,
        note: `Admin đã hoàn tiền thành công (Ref: ${refundReference.trim()})`,
        is_internal: false,
      },
    });

    await this.audit.log({
      actorId: adminId,
      actorRole: 'ADMIN',
      action: 'ADMIN_ORDER_REFUND_RECORDED',
      targetType: 'ORDER',
      targetId: orderId,
      metadata: { refundReference: refundReference.trim() },
      ipAddress,
    });

    return { order: updated };
  }

  async getAuditLogs() {
    const logs = await this.prisma.auditLog.findMany({
      include: {
        actor: { select: { edu_email: true, full_name: true } },
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
    return { logs };
  }

  /**
   * Bảng kiểm tra Toàn vẹn Dữ liệu 5 Bất biến (Chỉ đọc, không sửa dữ liệu):
   * 1. Tổng tiền đơn hàng khớp công thức (original - discount = total)
   * 2. Lịch sử trạng thái cuối cùng khớp ORDERS.status
   * 3. Sổ cái RevenueLedger khớp 100% đơn PAID và instructor_share + platform_share = gross
   * 4. Giới hạn Share ID: không có phiên nào có current_activations > max_activations
   * 5. Tính nhất quán Pass & Mua nhóm: mã Pass REDEEMED có chủ cũ is_passed=true & không còn Share ACTIVE
   */
  async runIntegrityChecks() {
    const startedAt = Date.now();

    const [orders, ledgers, shareTokens] = await Promise.all([
      this.prisma.order.findMany({
        include: {
          status_history: { orderBy: { created_at: 'desc' } },
          order_members: true,
        },
      }),
      this.prisma.revenueLedger.findMany(),
      this.prisma.shareToken.findMany({
        include: {
          enrollment: true,
        },
      }),
    ]);

    // 1. Công thức tổng tiền đơn hàng
    const badPriceOrders = orders.filter(
      (o) => o.original_amount - o.discount_amount !== o.total_amount || o.total_amount < 0,
    );

    // 2. Lịch sử trạng thái khớp ORDERS.status
    const badHistoryOrders = orders.filter((o) => {
      if (o.status_history.length === 0) return false;
      const maxTs = Math.max(...o.status_history.map((h) => h.created_at.getTime()));
      const latestAtMaxTs = o.status_history.filter((h) => h.created_at.getTime() === maxTs);
      // Nếu có 2 bản ghi cùng 1 mili-giây (ví dụ PENDING -> PAID), ưu tiên bản ghi chuyển trạng thái (from_status != null)
      const finalEntry = latestAtMaxTs.find((h) => h.from_status !== null) || latestAtMaxTs[0];
      return finalEntry.to_status !== o.status;
    });

    // 3. Đối soát RevenueLedger cho tất cả đơn PAID
    const paidOrders = orders.filter((o) => o.status === 'PAID');
    const ledgerByOrderId = new Map(ledgers.map((l) => [l.order_id, l]));
    const badLedgers = paidOrders.filter((o) => {
      const l = ledgerByOrderId.get(o.order_id);
      if (!l) return true;
      return l.gross_amount !== o.total_amount || l.instructor_share + l.platform_share !== l.gross_amount;
    });

    // 4. Giới hạn slot Share ID
    const overflowShareTokens = shareTokens.filter(
      (t) => t.current_activations > t.max_activations,
    );

    // 5. Tính nhất quán Pass & Mua nhóm
    const redeemedPasses = shareTokens.filter(
      (t) => t.token_type === 'PASS' && t.status === 'REDEEMED',
    );
    const badPasses = redeemedPasses.filter(
      (t) => !t.enrollment.is_passed || t.enrollment.is_active,
    );
    const badGroupCounts = orders.filter(
      (o) => o.order_type === 'GROUP_COURSE' && o.order_members.length !== o.quantity,
    );

    const checks = [
      {
        id: 'INV-01',
        name: 'Tổng tiền đơn hàng đúng công thức',
        formula: 'ORDERS.total_amount = original_amount - discount_amount',
        passed: badPriceOrders.length === 0,
        violations: badPriceOrders.length,
      },
      {
        id: 'INV-02',
        name: 'Lịch sử trạng thái khớp đơn hàng',
        formula: 'Last(ORDER_STATUS_HISTORY.to_status) = ORDERS.status',
        passed: badHistoryOrders.length === 0,
        violations: badHistoryOrders.length,
      },
      {
        id: 'INV-03',
        name: 'Sổ cái phân bổ doanh thu khớp đơn PAID',
        formula: 'REVENUE_LEDGER: instructor_share + platform_share = total_amount',
        passed: badLedgers.length === 0,
        violations: badLedgers.length,
      },
      {
        id: 'INV-04',
        name: 'Giới hạn slot Share ID không vượt ngưỡng',
        formula: 'SHARE_TOKENS.current_activations <= max_activations',
        passed: overflowShareTokens.length === 0,
        violations: overflowShareTokens.length,
      },
      {
        id: 'INV-05',
        name: 'Tính nhất quán chuyển nhượng Pass & số thành viên Mua nhóm',
        formula: 'Pass REDEEMED -> chủ cũ is_passed=true; Group members = quantity',
        passed: badPasses.length === 0 && badGroupCounts.length === 0,
        violations: badPasses.length + badGroupCounts.length,
      },
    ];

    const durationMs = Date.now() - startedAt;
    return {
      allPassed: checks.every((c) => c.passed),
      checkedAt: new Date().toISOString(),
      durationMs,
      checks,
    };
  }
}
