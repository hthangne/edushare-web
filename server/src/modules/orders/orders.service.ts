import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit.service';
import { VnpaySandboxAdapter } from '../payments/vnpay.adapter';
import { CheckoutDto } from './orders.dto';
import { AuthenticatedUser } from '../../common/auth.guard';

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly vnpayAdapter: VnpaySandboxAdapter,
  ) {}

  private generateTransactionRef(): string {
    const rand = crypto.randomInt(100000, 999999);
    return `ES-${rand}`;
  }

  /**
   * Tạo đơn hàng & tính giá ĐỘC QUYỀN phía Server (chống Price Tampering):
   * - Bỏ qua hoàn toàn mọi giá trị tiền từ Frontend gửi lên.
   * - Mua nhóm 3 SV giảm 30%, nhóm 5 SV giảm 40%, xác minh toàn bộ email .edu.vn trong nhóm.
   */
  async checkout(authUser: AuthenticatedUser, dto: CheckoutDto, clientIp: string) {
    if (!dto.accept_terms) {
      throw new BadRequestException('Bạn cần đồng ý Điều khoản giao dịch trước khi thanh toán.');
    }

    const paymentMethod = dto.payment_method || 'VNPAY';
    let courseId: string | null = null;
    let planId: string | null = null;
    let quantity = 1;
    let originalAmount = 0;
    let discountAmount = 0;
    let totalAmount = 0;
    let orderInfo = '';
    const memberUserIds: string[] = [];

    if (dto.order_type === 'SINGLE_COURSE' || dto.order_type === 'GROUP_COURSE') {
      if (!dto.course_id) {
        throw new BadRequestException('Thiếu mã khóa học (course_id).');
      }
      const course = await this.prisma.course.findUnique({
        where: { course_id: dto.course_id },
      });
      if (!course || course.status !== 'PUBLISHED') {
        throw new NotFoundException('Khóa học không tồn tại hoặc chưa được phát hành.');
      }

      courseId = course.course_id;

      if (dto.order_type === 'SINGLE_COURSE') {
        quantity = 1;
        originalAmount = course.individual_price;
        discountAmount = 0;
        totalAmount = originalAmount;
        memberUserIds.push(authUser.userId);
        orderInfo = `EduShare mua khoa ${course.code}`;
      } else {
        // GROUP_COURSE: Ưu đãi mua nhóm dành cho sinh viên đã xác thực email .edu.vn (nhóm 3 giảm 30%, nhóm 5 giảm 40%)
        const rawEmails = (dto.member_emails || []).map((e) => e.trim().toLowerCase()).filter(Boolean);
        const uniqueEmails = Array.from(new Set([authUser.email.toLowerCase(), ...rawEmails]));

        if (uniqueEmails.length !== 3 && uniqueEmails.length !== 5) {
          throw new BadRequestException(
            'Mua nhóm yêu cầu đúng 3 sinh viên (giảm 30%) hoặc 5 sinh viên (giảm 40%), đã bao gồm tài khoản của bạn.',
          );
        }

        const matchedUsers = await this.prisma.user.findMany({
          where: {
            OR: [
              { edu_email: { in: uniqueEmails } },
              { student_edu_email: { in: uniqueEmails } },
            ],
            is_verified: true,
            is_active: true,
          },
          select: {
            user_id: true,
            edu_email: true,
            student_edu_email: true,
            is_student_verified: true,
          },
        });

        const matchedByInput = new Map<string, (typeof matchedUsers)[number]>();
        for (const u of matchedUsers) {
          matchedByInput.set(u.edu_email.toLowerCase(), u);
          if (u.student_edu_email) matchedByInput.set(u.student_edu_email.toLowerCase(), u);
        }

        const missingEmails = uniqueEmails.filter((e) => !matchedByInput.has(e));
        if (missingEmails.length > 0) {
          throw new BadRequestException(
            `Các email sau chưa đăng ký tài khoản trên EduShare: ${missingEmails.join(', ')}`,
          );
        }

        const resolvedUsers = Array.from(
          new Map(uniqueEmails.map((e) => [matchedByInput.get(e)!.user_id, matchedByInput.get(e)!])).values(),
        );

        const unverifiedStudents = resolvedUsers.filter((u) => !u.is_student_verified);
        if (unverifiedStudents.length > 0) {
          throw new ForbiddenException(
            `Ưu đãi mua nhóm sinh viên (-30%/-40%) yêu cầu xác thực email trường (.edu.vn). Các tài khoản chưa xác thực SV: ${unverifiedStudents
              .map((u) => u.edu_email)
              .join(', ')}`,
          );
        }

        quantity = resolvedUsers.length;
        const discountPct = quantity === 5 ? course.group5_discount : course.group3_discount;
        originalAmount = course.individual_price * quantity;
        discountAmount = Math.round((originalAmount * discountPct) / 100);
        totalAmount = originalAmount - discountAmount;
        memberUserIds.push(...resolvedUsers.map((u) => u.user_id));
        orderInfo = `EduShare mua nhom ${quantity} SV khoa ${course.code}`;
      }
    } else if (dto.order_type === 'SUBSCRIPTION_PLAN') {
      const planCode = (dto.plan_code || 'EDU_PLUS').toUpperCase();
      const plan = await this.prisma.subscriptionPlan.findUnique({ where: { code: planCode } });
      if (!plan || plan.price <= 0) {
        throw new BadRequestException('Gói nâng cấp không hợp lệ (chọn EDU_PLUS hoặc EDU_TEAM).');
      }
      planId = plan.plan_id;
      originalAmount = plan.price;
      discountAmount = 0;
      totalAmount = plan.price;
      orderInfo = `EduShare nang cap goi ${plan.code}`;
    } else if (dto.order_type === 'PASS_FEE') {
      originalAmount = 50000;
      discountAmount = 0;
      totalAmount = 50000;
      courseId = dto.course_id || null;
      orderInfo = `EduShare phi xac thuc Pass khoa hoc`;
    }

    const transactionRef = this.generateTransactionRef();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // Giữ chỗ 15 phút theo vnp_ExpireDate

    const order = await this.prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          transaction_ref: transactionRef,
          buyer_id: authUser.userId,
          course_id: courseId,
          plan_id: planId,
          order_type: dto.order_type,
          payment_method: paymentMethod,
          quantity,
          original_amount: originalAmount,
          discount_amount: discountAmount,
          total_amount: totalAmount,
          status: 'PENDING',
          expires_at: expiresAt,
        },
      });

      if (memberUserIds.length > 0) {
        await tx.orderMember.createMany({
          data: memberUserIds.map((uid) => ({
            order_id: created.order_id,
            member_user_id: uid,
          })),
        });
      }

      await tx.orderStatusHistory.create({
        data: {
          order_id: created.order_id,
          from_status: null,
          to_status: 'PENDING',
          actor_type: 'USER',
          actor_id: authUser.userId,
          note: `Khởi tạo đơn ${dto.order_type} (${totalAmount.toLocaleString('vi-VN')}đ)`,
        },
      });

      return created;
    });

    const gatewayRes = this.vnpayAdapter.createPaymentUrl({
      transactionRef: order.transaction_ref,
      amountVnd: order.total_amount,
      orderInfo,
      clientIp,
      expiresAt: order.expires_at,
    });

    await this.audit.log({
      actorId: authUser.userId,
      actorRole: authUser.role,
      action: 'ORDER_CHECKOUT_CREATED',
      targetType: 'ORDER',
      targetId: order.order_id,
      metadata: {
        transactionRef: order.transaction_ref,
        orderType: order.order_type,
        totalAmount: order.total_amount,
        quantity,
      },
      ipAddress: clientIp,
    });

    return {
      order_id: order.order_id,
      transaction_ref: order.transaction_ref,
      order_type: order.order_type,
      payment_method: order.payment_method,
      quantity: order.quantity,
      original_amount: order.original_amount,
      discount_amount: order.discount_amount,
      total_amount: order.total_amount,
      status: order.status,
      expires_at: order.expires_at,
      payment_url: gatewayRes.paymentUrl,
    };
  }

  async getMyOrders(userId: string) {
    await this.expireOverdueOrders();
    const orders = await this.prisma.order.findMany({
      where: { buyer_id: userId },
      include: {
        course: { select: { course_id: true, code: true, title: true, school: true } },
        plan: { select: { code: true, name: true } },
        order_members: {
          include: { member: { select: { edu_email: true, full_name: true } } },
        },
        status_history: {
          where: { is_internal: false }, // Ẩn ghi chú nội bộ quản trị viên
          orderBy: { created_at: 'asc' },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    return { orders };
  }

  async getOrderByRef(authUser: AuthenticatedUser, ref: string) {
    await this.expireOverdueOrders();
    const order = await this.prisma.order.findFirst({
      where: {
        OR: [{ transaction_ref: ref }, { order_id: ref }],
      },
      include: {
        course: { select: { course_id: true, code: true, title: true, school: true } },
        plan: { select: { code: true, name: true } },
        order_members: {
          include: { member: { select: { edu_email: true, full_name: true } } },
        },
        status_history: {
          where: authUser.role === 'ADMIN' ? {} : { is_internal: false },
          orderBy: { created_at: 'asc' },
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Không tìm thấy đơn hàng.');
    }

    // Chống IDOR: chỉ chủ đơn hoặc ADMIN được xem
    if (order.buyer_id !== authUser.userId && authUser.role !== 'ADMIN') {
      throw new ForbiddenException('Bạn không có quyền truy cập đơn hàng của người dùng khác.');
    }

    return { order };
  }

  async cancelOrder(authUser: AuthenticatedUser, ref: string, ipAddress?: string) {
    const order = await this.prisma.order.findFirst({
      where: {
        OR: [{ transaction_ref: ref }, { order_id: ref }],
      },
    });

    if (!order) {
      throw new NotFoundException('Không tìm thấy đơn hàng.');
    }
    if (order.buyer_id !== authUser.userId && authUser.role !== 'ADMIN') {
      throw new ForbiddenException('Bạn không có quyền hủy đơn hàng này.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.order.updateMany({
        where: { order_id: order.order_id, status: 'PENDING' },
        data: { status: 'CANCELLED' },
      });
      if (res.count === 0) return false;

      await tx.orderStatusHistory.create({
        data: {
          order_id: order.order_id,
          from_status: 'PENDING',
          to_status: 'CANCELLED',
          actor_type: 'USER',
          actor_id: authUser.userId,
          note: 'Người dùng chủ động hủy đơn chờ thanh toán',
        },
      });
      return true;
    });

    if (!updated) {
      throw new BadRequestException('Chỉ có thể hủy đơn hàng đang ở trạng thái chờ thanh toán (PENDING).');
    }

    await this.audit.log({
      actorId: authUser.userId,
      actorRole: authUser.role,
      action: 'ORDER_CANCELLED_BY_USER',
      targetType: 'ORDER',
      targetId: order.order_id,
      ipAddress,
    });

    return { message: 'Đã hủy đơn hàng thành công.', status: 'CANCELLED' };
  }

  /**
   * Tác vụ quét định kỳ hủy đơn PENDING quá hạn 15 phút -> EXPIRED
   */
  async expireOverdueOrders(): Promise<number> {
    const now = new Date();
    const overdue = await this.prisma.order.findMany({
      where: { status: 'PENDING', expires_at: { lt: now } },
      select: { order_id: true },
    });

    let expiredCount = 0;
    for (const o of overdue) {
      const res = await this.prisma.order.updateMany({
        where: { order_id: o.order_id, status: 'PENDING' },
        data: { status: 'EXPIRED' },
      });
      if (res.count > 0) {
        expiredCount++;
        await this.prisma.orderStatusHistory.create({
          data: {
            order_id: o.order_id,
            from_status: 'PENDING',
            to_status: 'EXPIRED',
            actor_type: 'SYSTEM',
            note: 'Tự động hết hạn sau 15 phút chưa thanh toán',
          },
        });
      }
    }
    return expiredCount;
  }
}
