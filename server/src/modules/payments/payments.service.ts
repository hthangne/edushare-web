import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit.service';
import { VnpaySandboxAdapter } from './vnpay.adapter';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly vnpayAdapter: VnpaySandboxAdapter,
  ) {}

  /**
   * Tính toán phân bổ Sổ cái Doanh thu (Revenue Ledger — Bảng 5.5a Chương 5):
   * - Mua khóa học lẻ/nhóm: 75% Giảng viên / 25% EduShare
   * - Gói B2C (EduPlus/EduTeam): 30% Quỹ chia sẻ GV / 70% EduShare
   * - Phí xác thực chuyển nhượng (Pass Fee): 70% Giảng viên / 30% EduShare
   */
  private computeRevenueSplit(orderType: string, totalAmount: number) {
    if (orderType === 'SUBSCRIPTION_PLAN') {
      const instructorShare = Math.round(totalAmount * 0.3);
      return {
        instructorShare,
        platformShare: totalAmount - instructorShare,
        note: '30% Quỹ chia sẻ Giảng viên / 70% EduShare (Gói B2C)',
      };
    }
    if (orderType === 'PASS_FEE') {
      const instructorShare = Math.round(totalAmount * 0.7);
      return {
        instructorShare,
        platformShare: totalAmount - instructorShare,
        note: '70% Giảng viên / 30% EduShare (Phí xác thực Pass)',
      };
    }
    const instructorShare = Math.round(totalAmount * 0.75);
    return {
      instructorShare,
      platformShare: totalAmount - instructorShare,
      note: '75% Giảng viên / 25% EduShare (Mua khóa học)',
    };
  }

  /**
   * Xử lý IPN nguyên tử từ VNPay (GET /api/v1/payments/vnpay-ipn):
   * 1. Xác thực chữ ký HMAC-SHA512 bằng timingSafeEqual -> sai trả RspCode=97
   * 2. Đối chiếu tồn tại đơn hàng -> không thấy trả RspCode=01
   * 3. Đối chiếu tuyệt đối tổng tiền (total_amount * 100 === vnp_Amount) -> lệch trả RspCode=04
   * 4. Transaction ACID với updateMany({ where: { order_id, status: 'PENDING' } }) chống lặp/song song -> count===0 trả RspCode=02
   * 5. Phân nhánh cấp quyền theo order_type & ghi RevenueLedger
   */
  async handleVnpayIpn(query: Record<string, string>, ipAddress?: string) {
    const txnRef = String(query.vnp_TxnRef || '');

    // 1. Xác thực chữ ký HMAC-SHA512 theo hằng thời gian
    if (!this.vnpayAdapter.verifyIpnSignature(query)) {
      this.logger.warn(`[SECURITY] Invalid VNPay IPN Checksum ref=${txnRef}`);
      await this.audit.log({
        actorRole: 'VNPAY_IPN',
        action: 'SECURITY_INVALID_IPN_CHECKSUM',
        targetType: 'ORDER',
        targetId: txnRef,
        metadata: { vnp_ResponseCode: query.vnp_ResponseCode },
        ipAddress,
      });
      return { RspCode: '97', Message: 'Invalid Checksum' };
    }

    // 2. Đối chiếu đơn hàng
    const order = await this.prisma.order.findUnique({
      where: { transaction_ref: txnRef },
      include: {
        order_members: true,
        course: true,
        plan: true,
      },
    });

    if (!order) {
      return { RspCode: '01', Message: 'Order Not Found' };
    }

    // 3. Đối chiếu chính xác 100% số tiền (VNPay nhân 100)
    const receivedAmount = Number(query.vnp_Amount);
    if (!Number.isFinite(receivedAmount) || order.total_amount * 100 !== receivedAmount) {
      await this.audit.log({
        actorRole: 'VNPAY_IPN',
        action: 'SECURITY_IPN_AMOUNT_MISMATCH',
        targetType: 'ORDER',
        targetId: order.order_id,
        metadata: {
          expectedVnpAmount: order.total_amount * 100,
          receivedVnpAmount: receivedAmount,
        },
        ipAddress,
      });
      return { RspCode: '04', Message: 'Invalid Amount' };
    }

    const responseCode = String(query.vnp_ResponseCode || '');
    const transactionStatus = String(query.vnp_TransactionStatus || '');
    const gatewayTxnNo = String(query.vnp_TransactionNo || '');

    const isSuccess = responseCode === '00' && transactionStatus === '00';
    const nextStatus = isSuccess ? 'PAID' : responseCode === '24' ? 'CANCELLED' : 'FAILED';

    // 4. Giao dịch ACID + Atomic Conditional Update đảm bảo Idempotency tuyệt đối
    const outcome = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: {
          order_id: order.order_id,
          status: 'PENDING',
        },
        data: {
          status: nextStatus,
          gateway_txn_no: gatewayTxnNo || null,
          gateway_response_code: responseCode,
          paid_at: isSuccess ? new Date() : null,
        },
      });

      if (updated.count === 0) {
        // Kiểm tra ngoại lệ: tiền về muộn thành công sau khi đơn đã CANCELLED hoặc EXPIRED
        const latest = await tx.order.findUnique({ where: { order_id: order.order_id } });
        if (
          isSuccess &&
          latest &&
          (latest.status === 'CANCELLED' || latest.status === 'EXPIRED')
        ) {
          await tx.order.update({
            where: { order_id: order.order_id },
            data: {
              status: 'REFUND_REQUIRED',
              gateway_txn_no: gatewayTxnNo || latest.gateway_txn_no,
              gateway_response_code: responseCode,
            },
          });
          await tx.orderStatusHistory.create({
            data: {
              order_id: order.order_id,
              from_status: latest.status,
              to_status: 'REFUND_REQUIRED',
              actor_type: 'VNPAY_IPN',
              note: 'Tiền về muộn sau khi đơn đã hủy/hết hạn — cần Admin đối soát hoàn tiền',
              is_internal: true,
            },
          });
          return { RspCode: '00', Message: 'Confirm Success (Marked Refund Required)' };
        }

        return { RspCode: '02', Message: 'Order Already Confirmed' };
      }

      // Ghi lịch sử trạng thái đơn
      await tx.orderStatusHistory.create({
        data: {
          order_id: order.order_id,
          from_status: 'PENDING',
          to_status: nextStatus,
          actor_type: 'VNPAY_IPN',
          note: isSuccess
            ? `Thanh toán thành công qua VNPay (TxnNo: ${gatewayTxnNo || 'N/A'})`
            : `Giao dịch không thành công (ResponseCode: ${responseCode})`,
        },
      });

      if (isSuccess) {
        // 5a. Phân nhánh cấp quyền theo order_type
        if (order.order_type === 'SINGLE_COURSE' || order.order_type === 'GROUP_COURSE') {
          const memberUserIds =
            order.order_members.length > 0
              ? order.order_members.map((m) => m.member_user_id)
              : [order.buyer_id];

          for (const uid of memberUserIds) {
            await tx.enrollment.upsert({
              where: {
                user_id_course_id_source_order_id: {
                  user_id: uid,
                  course_id: order.course_id!,
                  source_order_id: order.order_id,
                },
              },
              update: { is_active: true, access_type: 'OWNER' },
              create: {
                user_id: uid,
                course_id: order.course_id!,
                source_order_id: order.order_id,
                access_type: 'OWNER',
                is_active: true,
                is_passed: false,
              },
            });
          }

          if (order.course_id) {
            await tx.course.update({
              where: { course_id: order.course_id },
              data: { student_count: { increment: memberUserIds.length } },
            });
          }
        } else if (order.order_type === 'SUBSCRIPTION_PLAN' && order.plan) {
          const buyer = await tx.user.findUnique({ where: { user_id: order.buyer_id } });
          const baseDate =
            buyer?.plan_expires_at && buyer.plan_expires_at > new Date()
              ? buyer.plan_expires_at
              : new Date();
          const newEndDate = new Date(
            baseDate.getTime() + order.plan.duration_days * 24 * 60 * 60 * 1000,
          );

          await tx.userSubscription.create({
            data: {
              user_id: order.buyer_id,
              plan_id: order.plan.plan_id,
              source_order_id: order.order_id,
              start_date: new Date(),
              end_date: newEndDate,
              status: 'ACTIVE',
            },
          });

          await tx.user.update({
            where: { user_id: order.buyer_id },
            data: {
              current_plan: order.plan.code,
              plan_expires_at: newEndDate,
            },
          });
        } else if (order.order_type === 'PASS_FEE') {
          await tx.shareToken.updateMany({
            where: { source_order_id: order.order_id, status: 'PENDING_PAYMENT' },
            data: { status: 'ACTIVE' },
          });
        }

        // 5b. Ghi Sổ cái Phân bổ Doanh thu (Revenue Ledger)
        const split = this.computeRevenueSplit(order.order_type, order.total_amount);
        await tx.revenueLedger.create({
          data: {
            order_id: order.order_id,
            instructor_id: order.course?.instructor_id || null,
            gross_amount: order.total_amount,
            instructor_share: split.instructorShare,
            platform_share: split.platformShare,
            share_ratio_note: split.note,
          },
        });
      }

      return { RspCode: '00', Message: 'Confirm Success' };
    });

    await this.audit.log({
      actorId: order.buyer_id,
      actorRole: 'VNPAY_IPN',
      action: `PAYMENT_IPN_${nextStatus}`,
      targetType: 'ORDER',
      targetId: order.order_id,
      metadata: {
        transactionRef: txnRef,
        orderType: order.order_type,
        totalAmount: order.total_amount,
        responseCode,
        rspCode: outcome.RspCode,
      },
      ipAddress,
    });

    return outcome;
  }
}
