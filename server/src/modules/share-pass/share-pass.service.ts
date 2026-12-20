import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit.service';
import { generateSecureCode } from '../../common/crypto.util';

@Injectable()
export class SharePassService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private async findVerifiedUserByEmail(rawEmail: string) {
    const clean = String(rawEmail || '').trim().toLowerCase();
    if (!clean) return null;
    return this.prisma.user.findFirst({
      where: {
        OR: [{ edu_email: clean }, { student_edu_email: clean }],
        is_verified: true,
        is_active: true,
      },
    });
  }

  /**
   * Share khóa học trực tiếp cho Email người nhận (POST /api/v1/enrollments/:id/share):
   * - Chỉ OWNER hoặc PASSED_OWNER được Share (cấm SHARED_TEMP chia sẻ dây chuyền — Bảng 5.2b).
   * - Hỗ trợ truyền `recipientEmail` (hoặc `recipientEmails`) để cấp quyền SHARED_TEMP trực tiếp cho tài khoản đó
   *   mà không cần phát tán mã Share ra ngoài (vẫn giữ mã Share nội bộ để quản lý phiên & tương thích ngược).
   * - Kiểm soát giới hạn slot bằng khóa dòng ACID (chống Race Condition vượt 5/10 slot).
   */
  async createOrGrantShareByEmail(
    userId: string,
    enrollmentId: string,
    body: { recipientEmail?: string; recipientEmails?: string[] } = {},
    ipAddress?: string,
  ) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { enrollment_id: enrollmentId },
      include: { user: true, course: true },
    });

    if (!enrollment || enrollment.user_id !== userId) {
      throw new ForbiddenException('Bạn không sở hữu bản ghi đăng ký khóa học này.');
    }
    if (!enrollment.is_active || enrollment.is_passed) {
      throw new ForbiddenException('Quyền học khóa học này đã chấm dứt.');
    }
    if (enrollment.access_type === 'SHARED_TEMP') {
      throw new ForbiddenException(
        'Người học tạm thời (SHARED_TEMP) không được phép chia sẻ tiếp dạng dây chuyền.',
      );
    }

    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { code: enrollment.user.current_plan },
    });
    const maxSlots = plan?.max_share_slots || 5;
    const durationMinutes = plan?.share_duration_minutes || 60;
    const now = new Date();

    // Lấy hoặc tạo phiên Share đang hoạt động
    let session = await this.prisma.shareToken.findFirst({
      where: {
        enrollment_id: enrollmentId,
        token_type: 'SHARE',
        status: 'ACTIVE',
        expires_at: { gt: now },
      },
    });

    if (!session) {
      const code = generateSecureCode('EDU', 8);
      const expiresAt = new Date(now.getTime() + durationMinutes * 60 * 1000);
      session = await this.prisma.shareToken.create({
        data: {
          code,
          token_type: 'SHARE',
          enrollment_id: enrollment.enrollment_id,
          course_id: enrollment.course_id,
          owner_id: userId,
          max_activations: maxSlots,
          current_activations: 0,
          duration_minutes: durationMinutes,
          expires_at: expiresAt,
          status: 'ACTIVE',
        },
      });
    }

    // Gom danh sách email cần cấp quyền trực tiếp (nếu có)
    const rawEmails = [
      ...(body?.recipientEmail ? [body.recipientEmail] : []),
      ...(Array.isArray(body?.recipientEmails) ? body.recipientEmails : []),
    ]
      .map((e) => String(e || '').trim().toLowerCase())
      .filter(Boolean);
    const uniqueEmails = Array.from(new Set(rawEmails));

    const grantedEmails: string[] = [];

    for (const email of uniqueEmails) {
      const targetUser = await this.findVerifiedUserByEmail(email);
      if (!targetUser) {
        throw new NotFoundException(`Không tìm thấy tài khoản EduShare đã xác thực cho email: ${email}`);
      }
      if (targetUser.user_id === userId) {
        throw new BadRequestException('Bạn không thể tự Share khóa học cho chính email của mình.');
      }

      await this.prisma.$transaction(async (tx) => {
        if (this.prisma.isPostgres()) {
          await tx.$queryRaw`SELECT token_id FROM share_tokens WHERE token_id = ${session!.token_id} FOR UPDATE`;
        }

        const alreadyJoined = await tx.shareParticipant.findUnique({
          where: {
            token_id_user_id: {
              token_id: session!.token_id,
              user_id: targetUser.user_id,
            },
          },
        });

        if (!alreadyJoined || alreadyJoined.left_at) {
          const updated = await tx.shareToken.updateMany({
            where: {
              token_id: session!.token_id,
              status: 'ACTIVE',
              current_activations: { lt: session!.max_activations },
              expires_at: { gt: new Date() },
            },
            data: { current_activations: { increment: 1 } },
          });

          if (updated.count === 0) {
            throw new ConflictException(
              `Phiên Share đã đủ giới hạn ${session!.max_activations}/${session!.max_activations} slot.`,
            );
          }

          if (alreadyJoined) {
            await tx.shareParticipant.update({
              where: { id: alreadyJoined.id },
              data: { left_at: null, joined_at: new Date() },
            });
          } else {
            await tx.shareParticipant.create({
              data: { token_id: session!.token_id, user_id: targetUser.user_id },
            });
          }
        }

        const existingTemp = await tx.enrollment.findFirst({
          where: {
            user_id: targetUser.user_id,
            course_id: enrollment.course_id,
            access_type: 'SHARED_TEMP',
          },
        });

        if (existingTemp) {
          await tx.enrollment.update({
            where: { enrollment_id: existingTemp.enrollment_id },
            data: { is_active: true, expires_at: session!.expires_at },
          });
        } else {
          await tx.enrollment.create({
            data: {
              user_id: targetUser.user_id,
              course_id: enrollment.course_id,
              access_type: 'SHARED_TEMP',
              is_active: true,
              is_passed: false,
              expires_at: session!.expires_at,
            },
          });
        }
      });

      grantedEmails.push(targetUser.edu_email);
    }

    const refreshed = await this.prisma.shareToken.findUnique({
      where: { token_id: session.token_id },
      include: {
        participants: {
          where: { left_at: null },
          include: { user: { select: { full_name: true, edu_email: true } } },
        },
      },
    });

    await this.audit.log({
      actorId: userId,
      actorRole: 'STUDENT',
      action: grantedEmails.length > 0 ? 'SHARE_GRANTED_TO_EMAIL' : 'SHARE_SESSION_CREATED',
      targetType: 'SHARE_TOKEN',
      targetId: session.token_id,
      metadata: {
        code: session.code,
        courseId: enrollment.course_id,
        grantedEmails,
        maxSlots: session.max_activations,
      },
      ipAddress,
    });

    return {
      tokenId: refreshed!.token_id,
      code: refreshed!.code,
      maxSlots: refreshed!.max_activations,
      usedSlots: refreshed!.current_activations,
      durationMinutes: refreshed!.duration_minutes,
      expiresAt: refreshed!.expires_at,
      grantedEmails,
      activePeers: refreshed!.participants.map((p) => ({
        fullName: p.user.full_name,
        email: p.user.edu_email,
      })),
    };
  }

  /**
   * Thu hồi quyền Share tức thì (POST /api/v1/enrollments/:id/share/revoke):
   * - Nếu truyền `recipientEmail` -> chỉ thu hồi đúng email đó.
   * - Nếu không truyền -> thu hồi toàn bộ phiên Share đang mở.
   */
  async revokeShareSession(
    userId: string,
    enrollmentId: string,
    recipientEmail?: string,
    ipAddress?: string,
  ) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { enrollment_id: enrollmentId },
    });
    if (!enrollment || enrollment.user_id !== userId) {
      throw new ForbiddenException('Bạn không có quyền thu hồi phiên Share này.');
    }

    const activeTokens = await this.prisma.shareToken.findMany({
      where: { enrollment_id: enrollmentId, token_type: 'SHARE', status: 'ACTIVE' },
      include: { participants: { include: { user: true } } },
    });

    const cleanTargetEmail = recipientEmail?.trim().toLowerCase();

    await this.prisma.$transaction(async (tx) => {
      for (const tok of activeTokens) {
        if (cleanTargetEmail) {
          const matched = tok.participants.find(
            (p) =>
              !p.left_at &&
              (p.user.edu_email.toLowerCase() === cleanTargetEmail ||
                p.user.student_edu_email?.toLowerCase() === cleanTargetEmail),
          );
          if (matched) {
            await tx.shareParticipant.update({
              where: { id: matched.id },
              data: { left_at: new Date() },
            });
            await tx.shareToken.update({
              where: { token_id: tok.token_id },
              data: {
                current_activations: Math.max(0, tok.current_activations - 1),
              },
            });
            await tx.enrollment.updateMany({
              where: {
                user_id: matched.user_id,
                course_id: tok.course_id,
                access_type: 'SHARED_TEMP',
                is_active: true,
              },
              data: { is_active: false },
            });
          }
        } else {
          await tx.shareToken.update({
            where: { token_id: tok.token_id },
            data: { status: 'REVOKED' },
          });
          const peerIds = tok.participants.map((p) => p.user_id);
          if (peerIds.length > 0) {
            await tx.enrollment.updateMany({
              where: {
                user_id: { in: peerIds },
                course_id: tok.course_id,
                access_type: 'SHARED_TEMP',
                is_active: true,
              },
              data: { is_active: false },
            });
          }
          await tx.shareParticipant.updateMany({
            where: { token_id: tok.token_id, left_at: null },
            data: { left_at: new Date() },
          });
        }
      }
    });

    await this.audit.log({
      actorId: userId,
      actorRole: 'STUDENT',
      action: cleanTargetEmail ? 'SHARE_SINGLE_EMAIL_REVOKED' : 'SHARE_SESSION_REVOKED',
      targetType: 'ENROLLMENT',
      targetId: enrollmentId,
      metadata: { recipientEmail: cleanTargetEmail || 'ALL', revokedTokenCount: activeTokens.length },
      ipAddress,
    });

    return {
      message: cleanTargetEmail
        ? `Đã thu hồi quyền học tạm thời của ${cleanTargetEmail}.`
        : 'Đã thu hồi toàn bộ quyền truy cập của các phiên Share đang mở.',
    };
  }

  /**
   * Kích hoạt Share ID (tương thích ngược + kiểm chứng Race Condition TC-SEC-06)
   */
  async redeemShareCode(userId: string, rawCode: string, ipAddress?: string) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) throw new BadRequestException('Vui lòng nhập mã Share ID.');

    const now = new Date();

    const result = await this.prisma.$transaction(async (tx) => {
      if (this.prisma.isPostgres()) {
        await tx.$queryRaw`SELECT token_id FROM share_tokens WHERE code = ${code} FOR UPDATE`;
      }

      const token = await tx.shareToken.findUnique({
        where: { code },
        include: {
          owner: { select: { full_name: true } },
          course: { select: { course_id: true, code: true, title: true } },
        },
      });

      if (!token || token.token_type !== 'SHARE') {
        throw new NotFoundException('Mã Share ID không tồn tại.');
      }
      if (token.owner_id === userId) {
        throw new BadRequestException('Bạn đã là chủ sở hữu của phiên Share này.');
      }
      if (token.status === 'REVOKED' || token.status === 'EXPIRED' || !token.expires_at || token.expires_at <= now) {
        if (token.status === 'ACTIVE') {
          await tx.shareToken.update({
            where: { token_id: token.token_id },
            data: { status: 'EXPIRED' },
          });
        }
        throw new ForbiddenException('Phiên Share ID đã hết thời gian hoặc bị chủ phiên thu hồi.');
      }

      const alreadyJoined = await tx.shareParticipant.findUnique({
        where: { token_id_user_id: { token_id: token.token_id, user_id: userId } },
      });

      if (!alreadyJoined) {
        const updated = await tx.shareToken.updateMany({
          where: {
            token_id: token.token_id,
            status: 'ACTIVE',
            current_activations: { lt: token.max_activations },
            expires_at: { gt: now },
          },
          data: { current_activations: { increment: 1 } },
        });

        if (updated.count === 0) {
          throw new ConflictException(
            `Phiên Share ID đã đủ giới hạn ${token.max_activations}/${token.max_activations} slot.`,
          );
        }

        await tx.shareParticipant.create({
          data: { token_id: token.token_id, user_id: userId },
        });
      }

      const existingTemp = await tx.enrollment.findFirst({
        where: {
          user_id: userId,
          course_id: token.course_id,
          access_type: 'SHARED_TEMP',
          is_active: true,
        },
      });

      const tempEnrollment = existingTemp
        ? await tx.enrollment.update({
            where: { enrollment_id: existingTemp.enrollment_id },
            data: { expires_at: token.expires_at, is_active: true },
          })
        : await tx.enrollment.create({
            data: {
              user_id: userId,
              course_id: token.course_id,
              access_type: 'SHARED_TEMP',
              is_active: true,
              is_passed: false,
              expires_at: token.expires_at,
            },
          });

      return {
        enrollmentId: tempEnrollment.enrollment_id,
        courseId: token.course_id,
        courseCode: token.course.code,
        hostName: token.owner.full_name,
        code: token.code,
        expiresAt: token.expires_at,
        remainingSeconds: Math.max(0, Math.floor((token.expires_at.getTime() - now.getTime()) / 1000)),
      };
    });

    await this.audit.log({
      actorId: userId,
      actorRole: 'STUDENT',
      action: 'SHARE_CODE_REDEEMED',
      targetType: 'SHARE_TOKEN',
      targetId: code,
      metadata: { courseId: result.courseId },
      ipAddress,
    });

    return result;
  }

  /**
   * Pass khóa học TRỰC TIẾP cho Email người nhận (POST /api/v1/enrollments/:id/pass):
   * - Yêu cầu xác nhận 2 bước (confirmed === true) & tiến độ học >= 80%.
   * - Chỉ OWNER gốc được Pass; khóa tuyệt đối PASSED_OWNER pass lại lần 2.
   * - Kiểm tra email người nhận đã đăng ký trên hệ thống (Gmail hoặc .edu.vn đều được).
   * - Trong 1 Transaction ACID: chấm dứt quyền chủ cũ + thu hồi mọi phiên Share + cấp ngay PASSED_OWNER cho email người nhận.
   */
  async passCourseToEmail(
    userId: string,
    enrollmentId: string,
    body: { confirmed: boolean; recipientEmail: string },
    ipAddress?: string,
  ) {
    if (!body?.confirmed) {
      throw new BadRequestException(
        'Vui lòng xác nhận bước 2 (đồng ý chấm dứt vĩnh viễn quyền truy cập) trước khi chuyển nhượng.',
      );
    }

    const cleanRecipientEmail = String(body?.recipientEmail || '').trim().toLowerCase();
    if (!cleanRecipientEmail || !cleanRecipientEmail.includes('@')) {
      throw new BadRequestException('Vui lòng nhập địa chỉ email tài khoản người nhận Pass.');
    }

    const recipient = await this.findVerifiedUserByEmail(cleanRecipientEmail);
    if (!recipient) {
      throw new NotFoundException(
        `Không tìm thấy tài khoản EduShare đã xác thực với email: ${cleanRecipientEmail}`,
      );
    }
    if (recipient.user_id === userId) {
      throw new BadRequestException('Bạn không thể tự Pass khóa học cho chính mình.');
    }

    const enrollment = await this.prisma.enrollment.findUnique({
      where: { enrollment_id: enrollmentId },
      include: { course: true, lesson_progress: true },
    });

    if (!enrollment || enrollment.user_id !== userId) {
      throw new ForbiddenException('Bạn không sở hữu khóa học này.');
    }
    if (!enrollment.is_active || enrollment.is_passed) {
      throw new ConflictException('Khóa học này đã được chuyển nhượng hoặc không còn hiệu lực.');
    }
    if (enrollment.access_type === 'SHARED_TEMP') {
      throw new ForbiddenException('Quyền học tạm thời không thể Pass.');
    }
    if (enrollment.access_type === 'PASSED_OWNER') {
      throw new ForbiddenException(
        'Khóa học nhận qua chuyển nhượng (PASSED_OWNER) bị khóa Pass lại lần 2 nhằm bảo vệ doanh thu giảng viên.',
      );
    }
    if (!enrollment.course.supports_pass) {
      throw new ForbiddenException('Khóa học này không bật chính sách Pass.');
    }

    const totalLessons = Math.max(1, enrollment.course.lesson_count);
    const progressPct = (enrollment.lesson_progress.length / totalLessons) * 100;
    if (progressPct < 80) {
      throw new BadRequestException(
        `Điều kiện Pass yêu cầu hoàn thành tối thiểu 80% khóa học (hiện tại: ${Math.round(progressPct)}%).`,
      );
    }

    const recipientAlreadyOwns = await this.prisma.enrollment.findFirst({
      where: {
        user_id: recipient.user_id,
        course_id: enrollment.course_id,
        is_active: true,
        access_type: { in: ['OWNER', 'PASSED_OWNER'] },
      },
    });
    if (recipientAlreadyOwns) {
      throw new ConflictException(`Tài khoản ${recipient.edu_email} đã sở hữu khóa học này rồi.`);
    }

    const transferRef = generateSecureCode('PASS', 8);

    const outcome = await this.prisma.$transaction(async (tx) => {
      // 1. Chấm dứt vĩnh viễn quyền chủ cũ (Atomic chống 2 request Pass song song)
      const updated = await tx.enrollment.updateMany({
        where: { enrollment_id: enrollmentId, is_active: true, is_passed: false },
        data: { is_active: false, is_passed: true },
      });
      if (updated.count === 0) {
        throw new ConflictException('Khóa học đã được chuyển nhượng trước đó.');
      }

      // 2. Thu hồi toàn bộ Share session đang hoạt động của chủ cũ
      const activeShares = await tx.shareToken.findMany({
        where: { enrollment_id: enrollmentId, token_type: 'SHARE', status: 'ACTIVE' },
        include: { participants: true },
      });
      for (const s of activeShares) {
        await tx.shareToken.update({
          where: { token_id: s.token_id },
          data: { status: 'REVOKED' },
        });
        const peerIds = s.participants.map((p) => p.user_id);
        if (peerIds.length > 0) {
          await tx.enrollment.updateMany({
            where: {
              user_id: { in: peerIds },
              course_id: s.course_id,
              access_type: 'SHARED_TEMP',
              is_active: true,
            },
            data: { is_active: false },
          });
        }
      }

      // 3. Ghi nhận bản ghi chuyển nhượng PASS đã hoàn tất (phục vụ kiểm toán 5 bất biến)
      await tx.shareToken.create({
        data: {
          code: transferRef,
          token_type: 'PASS',
          enrollment_id: enrollmentId,
          course_id: enrollment.course_id,
          owner_id: userId,
          max_activations: 1,
          current_activations: 1,
          duration_minutes: 0,
          status: 'REDEEMED',
          redeemed_by_user_id: recipient.user_id,
          redeemed_at: new Date(),
        },
      });

      // 4. Cấp thẳng quyền PASSED_OWNER cho tài khoản email người nhận
      const recipientEnrollment = await tx.enrollment.create({
        data: {
          user_id: recipient.user_id,
          course_id: enrollment.course_id,
          access_type: 'PASSED_OWNER',
          is_active: true,
          is_passed: false,
        },
      });

      return {
        transferRef,
        recipientEnrollmentId: recipientEnrollment.enrollment_id,
        recipientEmail: recipient.edu_email,
        recipientName: recipient.full_name,
        courseId: enrollment.course_id,
        accessType: 'PASSED_OWNER',
      };
    });

    await this.audit.log({
      actorId: userId,
      actorRole: 'STUDENT',
      action: 'COURSE_PASSED_TO_EMAIL',
      targetType: 'ENROLLMENT',
      targetId: enrollmentId,
      metadata: {
        transferRef: outcome.transferRef,
        courseId: outcome.courseId,
        toUserId: recipient.user_id,
        recipientEmail: outcome.recipientEmail,
      },
      ipAddress,
    });

    return {
      ...outcome,
      message: `Đã chuyển nhượng trực tiếp khóa học cho ${outcome.recipientEmail}. Quyền truy cập của bạn đã chấm dứt.`,
    };
  }
}
