import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit.service';
import {
  encryptAes256Gcm,
  escapeCsvCell,
  sanitizeUserText,
} from '../../common/crypto.util';

@Injectable()
export class InstructorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async getOverview(instructorId: string) {
    const courses = await this.prisma.course.findMany({
      where: { instructor_id: instructorId },
      include: {
        _count: {
          select: {
            enrollments: true,
            share_tokens: true,
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    const ledgers = await this.prisma.revenueLedger.findMany({
      where: { instructor_id: instructorId },
      orderBy: { created_at: 'desc' },
    });

    const totalRevenue = ledgers.reduce((sum, l) => sum + l.instructor_share, 0);
    const totalGross = ledgers.reduce((sum, l) => sum + l.gross_amount, 0);

    const shareCount = await this.prisma.shareToken.count({
      where: { course: { instructor_id: instructorId }, token_type: 'SHARE' },
    });
    const passCount = await this.prisma.shareToken.count({
      where: { course: { instructor_id: instructorId }, token_type: 'PASS' },
    });

    const kyc = await this.prisma.instructorProfile.findUnique({
      where: { user_id: instructorId },
      select: {
        bank_name: true,
        cccd_last4: true,
        bank_last4: true,
        verified_at: true,
      },
    });

    return {
      monthlyRevenue: totalRevenue,
      totalGross,
      totalPurchases: ledgers.length,
      shareActivations: shareCount,
      passTransfers: passCount,
      kycProfile: kyc
        ? {
            bankName: kyc.bank_name,
            cccdMasked: `********${kyc.cccd_last4}`,
            bankAccountMasked: `**********${kyc.bank_last4}`,
            verifiedAt: kyc.verified_at,
          }
        : null,
      courses: courses.map((c) => ({
        id: c.course_id,
        code: c.code,
        name: `${c.code} · ${c.title}`,
        price: c.individual_price,
        purchases: c._count.enrollments,
        shares: c._count.share_tokens,
        status: c.status,
      })),
    };
  }

  async createCourse(
    instructorId: string,
    body: {
      title: string;
      schoolAndCode: string;
      price: number;
      supportsPass?: boolean;
      videoName?: string;
    },
    ipAddress?: string,
  ) {
    const cleanTitle = sanitizeUserText(body.title);
    if (cleanTitle.length < 4) {
      throw new BadRequestException('Tên khóa học tối thiểu 4 ký tự.');
    }

    const cleanPrice = Math.max(50000, Math.round(Number(body.price) || 250000));
    const parts = String(body.schoolAndCode || 'HCMUT / CO3027')
      .split('/')
      .map((s) => sanitizeUserText(s).toUpperCase())
      .filter(Boolean);
    const school = parts[0] || 'HCMUT';
    const code = parts[1] || 'CO3027';

    const instructor = await this.prisma.user.findUnique({
      where: { user_id: instructorId },
    });

    const courseId = `crs-${crypto.randomBytes(4).toString('hex')}`;
    const created = await this.prisma.course.create({
      data: {
        course_id: courseId,
        code,
        category_label: 'NEW COURSE',
        school,
        school_full: school === 'UIT' ? 'ĐH Công nghệ Thông tin' : 'ĐH Bách Khoa TP.HCM',
        banner_theme: 'blue',
        title: cleanTitle,
        full_title: cleanTitle,
        instructor_id: instructorId,
        instructor_name: instructor?.full_name || 'Giảng viên EduShare',
        instructor_bio: `${instructor?.full_name || 'Giảng viên'} · Mentor trên EduShare Studio.`,
        individual_price: cleanPrice,
        group_price: Math.round(cleanPrice * 0.7),
        supports_pass: body.supportsPass !== false,
        lesson_count: 1,
        chapter_count: 1,
        status: 'PENDING_REVIEW',
        overview_json: JSON.stringify([`Bám sát đề cương ${code} tại ${school}.`]),
        materials_json: JSON.stringify([
          { id: `${courseId}-m1`, name: `Slide ${code}.pdf`, size: '1.5 MB', summary: 'Tài liệu đính kèm.' },
        ]),
        chapters: {
          create: {
            chapter_id: `${courseId}-ch1`,
            number: '01',
            title: 'Nội dung tổng ôn trọng tâm',
            meta: '1 bài · 20 phút',
            previewable: true,
            sort_order: 1,
            lessons: {
              create: {
                lesson_id: `${courseId}-l1`,
                number: '01',
                title: sanitizeUserText(body.videoName || 'Tổng ôn trọng tâm HK261'),
                duration: '20:00',
                chapter_label: 'BÀI 01 / 01 · CHƯƠNG 1',
                slides_json: JSON.stringify([
                  { eyebrow: '01 / Bài giảng mới', heading: cleanTitle, body: 'Nội dung đang chờ Admin phê duyệt.' },
                ]),
              },
            },
          },
        },
      },
    });

    await this.audit.log({
      actorId: instructorId,
      actorRole: 'INSTRUCTOR',
      action: 'INSTRUCTOR_COURSE_CREATED',
      targetType: 'COURSE',
      targetId: created.course_id,
      metadata: { title: cleanTitle, price: cleanPrice, status: 'PENDING_REVIEW' },
      ipAddress,
    });

    return { course: created };
  }

  /**
   * Sửa khóa học — Bắt buộc kiểm tra course.instructor_id === req.user.userId (chống IDOR TC-SEC-05)
   */
  async updateCourse(
    instructorId: string,
    role: string,
    courseId: string,
    body: { title?: string; price?: number },
    ipAddress?: string,
  ) {
    const course = await this.prisma.course.findUnique({ where: { course_id: courseId } });
    if (!course) throw new NotFoundException('Không tìm thấy khóa học.');

    if (course.instructor_id !== instructorId && role !== 'ADMIN') {
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa khóa học của giảng viên khác (IDOR blocked).');
    }

    const nextTitle = body.title ? sanitizeUserText(body.title) : course.title;
    const nextPrice = body.price ? Math.max(50000, Math.round(Number(body.price))) : course.individual_price;

    const updated = await this.prisma.course.update({
      where: { course_id: courseId },
      data: {
        title: nextTitle,
        full_title: nextTitle,
        individual_price: nextPrice,
        group_price: Math.round(nextPrice * 0.7),
      },
    });

    await this.audit.log({
      actorId: instructorId,
      actorRole: role,
      action: 'INSTRUCTOR_COURSE_UPDATED',
      targetType: 'COURSE',
      targetId: courseId,
      metadata: { beforePrice: course.individual_price, afterPrice: nextPrice },
      ipAddress,
    });

    return { course: updated };
  }

  /**
   * Lưu thông tin định danh Giảng viên (CCCD, MST, Số tài khoản) được mã hóa AES-256-GCM
   */
  async upsertKycProfile(
    instructorId: string,
    body: { cccd: string; taxCode: string; bankAccount: string; bankName: string },
    ipAddress?: string,
  ) {
    const cccd = String(body.cccd || '').replace(/\s+/g, '');
    const taxCode = String(body.taxCode || '').replace(/\s+/g, '');
    const bankAccount = String(body.bankAccount || '').replace(/\s+/g, '');
    const bankName = sanitizeUserText(body.bankName || '');

    if (cccd.length < 9 || taxCode.length < 8 || bankAccount.length < 6 || !bankName) {
      throw new BadRequestException('Thông tin định danh (CCCD, MST, STK, Ngân hàng) không hợp lệ.');
    }

    const profile = await this.prisma.instructorProfile.upsert({
      where: { user_id: instructorId },
      update: {
        cccd_encrypted: encryptAes256Gcm(cccd),
        tax_code_encrypted: encryptAes256Gcm(taxCode),
        bank_account_encrypted: encryptAes256Gcm(bankAccount),
        bank_name: bankName,
        cccd_last4: cccd.slice(-4),
        bank_last4: bankAccount.slice(-4),
      },
      create: {
        user_id: instructorId,
        cccd_encrypted: encryptAes256Gcm(cccd),
        tax_code_encrypted: encryptAes256Gcm(taxCode),
        bank_account_encrypted: encryptAes256Gcm(bankAccount),
        bank_name: bankName,
        cccd_last4: cccd.slice(-4),
        bank_last4: bankAccount.slice(-4),
      },
    });

    await this.audit.log({
      actorId: instructorId,
      actorRole: 'INSTRUCTOR',
      action: 'INSTRUCTOR_KYC_ENCRYPTED_SAVED',
      targetType: 'INSTRUCTOR_PROFILE',
      targetId: profile.id,
      metadata: { cccdLast4: profile.cccd_last4, bankLast4: profile.bank_last4 },
      ipAddress,
    });

    return {
      message: 'Thông tin định danh đã được mã hóa AES-256-GCM và lưu trữ an toàn.',
      cccdMasked: `********${profile.cccd_last4}`,
      bankAccountMasked: `**********${profile.bank_last4}`,
      bankName: profile.bank_name,
    };
  }

  /**
   * Xuất báo cáo doanh thu CSV kèm cơ chế phòng chống CSV Formula Injection (OWASP A03)
   */
  async exportRevenueCsv(instructorId: string, role: string): Promise<string> {
    const where = role === 'ADMIN' ? {} : { instructor_id: instructorId };
    const ledgers = await this.prisma.revenueLedger.findMany({
      where,
      include: {
        order: {
          include: {
            course: { select: { code: true, title: true } },
            buyer: { select: { edu_email: true, full_name: true } },
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    const header = [
      'TransactionRef',
      'OrderType',
      'CourseTitle',
      'BuyerName',
      'GrossVND',
      'InstructorShareVND',
      'PlatformShareVND',
      'RatioNote',
    ]
      .map(escapeCsvCell)
      .join(',');

    const lines = ledgers.map((l) =>
      [
        l.order.transaction_ref,
        l.order.order_type,
        l.order.course?.title || l.order.order_type,
        l.order.buyer?.full_name || 'N/A',
        l.gross_amount,
        l.instructor_share,
        l.platform_share,
        l.share_ratio_note,
      ]
        .map(escapeCsvCell)
        .join(','),
    );

    return [header, ...lines].join('\n');
  }
}
