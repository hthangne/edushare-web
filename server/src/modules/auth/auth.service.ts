import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit.service';
import { MailerService } from '../../common/mailer.service';
import {
  generateNumericOtp,
  hashOtp,
  sanitizeUserText,
  timingSafeEqualHex,
} from '../../common/crypto.util';
import { detectEduUniversity, extractShortName } from '../../common/university.util';
import {
  ChangePasswordDto,
  ConfirmStudentVerifyDto,
  LoginDto,
  RegisterDto,
  RequestStudentVerifyDto,
  ResendOtpDto,
  VerifyOtpDto,
} from './auth.dto';
import { AuthenticatedUser } from '../../common/auth.guard';

const UNIFORM_AUTH_ERROR = 'Email hoặc mật khẩu không chính xác.';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly audit: AuditService,
    private readonly mailer: MailerService,
  ) {}

  private async issueJwt(user: {
    user_id: string;
    edu_email: string;
    role: string;
    university_code: string;
  }) {
    const jti = crypto.randomUUID();
    const accessToken = await this.jwtService.signAsync(
      {
        sub: user.user_id,
        email: user.edu_email,
        role: user.role,
        university_code: user.university_code,
        jti,
      },
      {
        secret: process.env.JWT_SECRET || 'edushare-dev-jwt-secret-change-in-production-32chars',
        expiresIn: (process.env.JWT_EXPIRES_IN || '24h') as any,
        algorithm: 'HS256',
      },
    );
    return { accessToken, jti };
  }

  private toPublicUser(user: any) {
    return {
      userId: user.user_id,
      email: user.edu_email,
      isStudentVerified: Boolean(user.is_student_verified),
      studentEduEmail: user.student_edu_email || null,
      fullName: user.full_name,
      shortName: user.short_name,
      universityCode: user.university_code,
      schoolName: user.school_name,
      role: user.role,
      currentPlan: user.current_plan,
      planExpiresAt: user.plan_expires_at,
      isVerified: user.is_verified,
      privacyAcceptedAt: user.privacy_accepted_at,
    };
  }

  /**
   * Đăng ký mở cho MỌI địa chỉ email hợp lệ (Gmail, Outlook, .edu.vn...).
   * Nếu email là .edu.vn sẽ tự động nhận diện trường đại học và bật ưu đãi sinh viên sau khi xác thực OTP.
   * Nếu là Gmail/email cá nhân thì vẫn dùng đầy đủ tính năng cơ bản và có thể xác thực thêm mail .edu.vn sau để nhận ưu đãi SV.
   */
  async register(dto: RegisterDto, ipAddress?: string) {
    if (!dto.acceptPrivacy) {
      throw new BadRequestException('Bạn phải đồng ý với Chính sách bảo mật trước khi đăng ký.');
    }

    const cleanEmail = dto.email.trim().toLowerCase();
    const uni = detectEduUniversity(cleanEmail);

    const existing = await this.prisma.user.findUnique({ where: { edu_email: cleanEmail } });
    if (existing && existing.is_verified) {
      throw new ConflictException('Email này đã được đăng ký và xác thực.');
    }

    const safeFullName = sanitizeUserText(dto.fullName);
    const passwordHash = await bcrypt.hash(dto.password, 10);

    // Luôn gán cứng role = STUDENT phía máy chủ (chống leo thang đặc quyền)
    const user = existing
      ? await this.prisma.user.update({
          where: { edu_email: cleanEmail },
          data: {
            full_name: safeFullName,
            short_name: extractShortName(safeFullName),
            password_hash: passwordHash,
            university_code: uni ? uni.code : 'GENERAL',
            school_name: uni ? uni.name : 'Tài khoản phổ thông',
            privacy_accepted_at: new Date(),
            privacy_version: '2026.1',
          },
        })
      : await this.prisma.user.create({
          data: {
            edu_email: cleanEmail,
            is_student_verified: false,
            student_edu_email: null,
            university_code: uni ? uni.code : 'GENERAL',
            school_name: uni ? uni.name : 'Tài khoản phổ thông',
            full_name: safeFullName,
            short_name: extractShortName(safeFullName),
            password_hash: passwordHash,
            role: 'STUDENT',
            current_plan: 'FREE',
            is_verified: false,
            privacy_accepted_at: new Date(),
            privacy_version: '2026.1',
          },
        });

    const otp = generateNumericOtp(6);
    await this.prisma.emailOtp.create({
      data: {
        email: cleanEmail,
        purpose: 'REGISTER',
        otp_hash: hashOtp(otp),
        expires_at: new Date(Date.now() + 5 * 60 * 1000), // TTL 5 phút
      },
    });

    const mailResult = await this.mailer.sendOtpEmail(cleanEmail, otp, safeFullName);

    await this.audit.log({
      actorId: user.user_id,
      actorRole: 'STUDENT',
      action: 'AUTH_REGISTER_OTP_SENT',
      targetType: 'USER',
      targetId: user.user_id,
      metadata: {
        emailDomainType: uni ? 'EDU_VN' : 'GENERAL',
        universityCode: uni ? uni.code : 'GENERAL',
        deliveryMode: mailResult.mode,
      },
      ipAddress,
    });

    return {
      message: 'Mã OTP 6 chữ số đã được gửi tới hộp thư của bạn (hiệu lực 5 phút).',
      email: cleanEmail,
      university: uni,
      ...(process.env.NODE_ENV !== 'production' && mailResult.mode === 'console-fallback'
        ? { devOtpPreview: otp }
        : {}),
    };
  }

  async verifyOtp(dto: VerifyOtpDto, ipAddress?: string) {
    const cleanEmail = dto.email.trim().toLowerCase();
    const record = await this.prisma.emailOtp.findFirst({
      where: {
        email: cleanEmail,
        purpose: 'REGISTER',
        consumed_at: null,
      },
      orderBy: { created_at: 'desc' },
    });

    if (!record) {
      throw new BadRequestException('Không tìm thấy mã OTP hợp lệ. Vui lòng yêu cầu gửi lại mã.');
    }
    if (record.expires_at < new Date()) {
      throw new BadRequestException('Mã OTP đã hết hạn (5 phút). Vui lòng gửi lại mã mới.');
    }
    if (record.attempt_count >= 5) {
      throw new BadRequestException('Bạn đã nhập sai OTP quá 5 lần. Vui lòng yêu cầu mã mới.');
    }

    const inputHash = hashOtp(dto.otp);
    if (!timingSafeEqualHex(record.otp_hash, inputHash)) {
      await this.prisma.emailOtp.update({
        where: { id: record.id },
        data: { attempt_count: { increment: 1 } },
      });
      await this.audit.log({
        action: 'AUTH_OTP_FAILED',
        targetType: 'EMAIL_OTP',
        targetId: record.id,
        metadata: { email: cleanEmail, attempts: record.attempt_count + 1 },
        ipAddress,
      });
      throw new UnauthorizedException('Mã OTP không chính xác.');
    }

    const uni = detectEduUniversity(cleanEmail);

    const user = await this.prisma.$transaction(async (tx) => {
      await tx.emailOtp.update({
        where: { id: record.id },
        data: { consumed_at: new Date() },
      });
      return tx.user.update({
        where: { edu_email: cleanEmail },
        data: {
          is_verified: true,
          ...(uni
            ? {
                is_student_verified: true,
                student_edu_email: cleanEmail,
                university_code: uni.code,
                school_name: uni.name,
              }
            : {}),
        },
      });
    });

    const { accessToken } = await this.issueJwt(user);

    await this.audit.log({
      actorId: user.user_id,
      actorRole: user.role,
      action: 'AUTH_OTP_VERIFIED',
      targetType: 'USER',
      targetId: user.user_id,
      metadata: { autoStudentVerified: Boolean(uni) },
      ipAddress,
    });

    return {
      accessToken,
      user: this.toPublicUser(user),
    };
  }

  /**
   * Bước 1: Tài khoản Gmail / email thường gửi yêu cầu xác thực mail sinh viên (.edu.vn) để mở khóa ưu đãi SV
   */
  async requestStudentEmailVerification(
    authUser: AuthenticatedUser,
    dto: RequestStudentVerifyDto,
    ipAddress?: string,
  ) {
    const cleanEdu = dto.studentEmail.trim().toLowerCase();
    const uni = detectEduUniversity(cleanEdu);
    if (!uni) {
      throw new BadRequestException(
        'Để nhận ưu đãi sinh viên, vui lòng nhập đúng địa chỉ email trường đại học có đuôi .edu.vn.',
      );
    }

    const conflictUser = await this.prisma.user.findFirst({
      where: {
        OR: [{ student_edu_email: cleanEdu }, { edu_email: cleanEdu }],
        NOT: { user_id: authUser.userId },
      },
    });
    if (conflictUser) {
      throw new ConflictException('Email sinh viên .edu.vn này đã được liên kết với một tài khoản khác.');
    }

    const currentUser = await this.prisma.user.findUnique({ where: { user_id: authUser.userId } });
    if (!currentUser) throw new UnauthorizedException();

    const otp = generateNumericOtp(6);
    await this.prisma.emailOtp.create({
      data: {
        email: cleanEdu,
        purpose: 'STUDENT_VERIFY',
        otp_hash: hashOtp(otp),
        expires_at: new Date(Date.now() + 5 * 60 * 1000),
      },
    });

    const mailResult = await this.mailer.sendOtpEmail(cleanEdu, otp, currentUser.full_name);

    await this.audit.log({
      actorId: authUser.userId,
      actorRole: authUser.role,
      action: 'STUDENT_VERIFY_OTP_SENT',
      targetType: 'USER',
      targetId: authUser.userId,
      metadata: { studentEmail: cleanEdu, universityCode: uni.code },
      ipAddress,
    });

    return {
      message: `Mã OTP xác thực ưu đãi sinh viên đã được gửi tới ${cleanEdu} (hiệu lực 5 phút).`,
      studentEmail: cleanEdu,
      university: uni,
      ...(process.env.NODE_ENV !== 'production' && mailResult.mode === 'console-fallback'
        ? { devOtpPreview: otp }
        : {}),
    };
  }

  /**
   * Bước 2: Xác nhận OTP gửi tới email sinh viên .edu.vn -> bật is_student_verified = true
   */
  async confirmStudentEmailVerification(
    authUser: AuthenticatedUser,
    dto: ConfirmStudentVerifyDto,
    ipAddress?: string,
  ) {
    const cleanEdu = dto.studentEmail.trim().toLowerCase();
    const uni = detectEduUniversity(cleanEdu);
    if (!uni) {
      throw new BadRequestException('Email sinh viên phải có đuôi .edu.vn.');
    }

    const record = await this.prisma.emailOtp.findFirst({
      where: {
        email: cleanEdu,
        purpose: 'STUDENT_VERIFY',
        consumed_at: null,
      },
      orderBy: { created_at: 'desc' },
    });

    if (!record) {
      throw new BadRequestException('Không tìm thấy mã OTP xác thực sinh viên. Vui lòng gửi lại.');
    }
    if (record.expires_at < new Date()) {
      throw new BadRequestException('Mã OTP đã hết hạn (5 phút).');
    }
    if (record.attempt_count >= 5) {
      throw new BadRequestException('Bạn đã nhập sai OTP quá 5 lần.');
    }

    if (!timingSafeEqualHex(record.otp_hash, hashOtp(dto.otp))) {
      await this.prisma.emailOtp.update({
        where: { id: record.id },
        data: { attempt_count: { increment: 1 } },
      });
      throw new UnauthorizedException('Mã OTP xác thực sinh viên không chính xác.');
    }

    const updatedUser = await this.prisma.$transaction(async (tx) => {
      await tx.emailOtp.update({
        where: { id: record.id },
        data: { consumed_at: new Date() },
      });
      return tx.user.update({
        where: { user_id: authUser.userId },
        data: {
          is_student_verified: true,
          student_edu_email: cleanEdu,
          university_code: uni.code,
          school_name: uni.name,
        },
      });
    });

    await this.audit.log({
      actorId: authUser.userId,
      actorRole: authUser.role,
      action: 'STUDENT_EMAIL_VERIFIED',
      targetType: 'USER',
      targetId: authUser.userId,
      metadata: { studentEmail: cleanEdu, universityCode: uni.code },
      ipAddress,
    });

    return {
      message: `Xác thực sinh viên ${uni.name} thành công! Bạn đã mở khóa ưu đãi mua nhóm giảm 30%–40%.`,
      user: this.toPublicUser(updatedUser),
    };
  }

  async resendOtp(dto: ResendOtpDto, ipAddress?: string) {
    const cleanEmail = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { edu_email: cleanEmail } });
    if (!user) {
      throw new BadRequestException('Email chưa được đăng ký trong hệ thống.');
    }
    if (user.is_verified) {
      throw new BadRequestException('Tài khoản này đã được xác thực email.');
    }

    const otp = generateNumericOtp(6);
    await this.prisma.emailOtp.create({
      data: {
        email: cleanEmail,
        purpose: 'REGISTER',
        otp_hash: hashOtp(otp),
        expires_at: new Date(Date.now() + 5 * 60 * 1000),
      },
    });

    const mailResult = await this.mailer.sendOtpEmail(cleanEmail, otp, user.full_name);

    await this.audit.log({
      actorId: user.user_id,
      actorRole: user.role,
      action: 'AUTH_OTP_RESENT',
      targetType: 'USER',
      targetId: user.user_id,
      ipAddress,
    });

    return {
      message: 'Mã OTP mới đã được gửi tới email của bạn.',
      ...(process.env.NODE_ENV !== 'production' && mailResult.mode === 'console-fallback'
        ? { devOtpPreview: otp }
        : {}),
    };
  }

  async login(dto: LoginDto, ipAddress?: string) {
    const cleanEmail = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { edu_email: cleanEmail } });

    if (!user || !user.is_active || !user.is_verified) {
      await this.audit.log({
        action: 'AUTH_LOGIN_FAILED',
        targetType: 'USER',
        metadata: { email: cleanEmail, reason: !user ? 'not_found' : 'inactive_or_unverified' },
        ipAddress,
      });
      throw new UnauthorizedException(UNIFORM_AUTH_ERROR);
    }

    const passwordMatch = await bcrypt.compare(dto.password, user.password_hash);
    if (!passwordMatch) {
      await this.audit.log({
        actorId: user.user_id,
        actorRole: user.role,
        action: 'AUTH_LOGIN_FAILED',
        targetType: 'USER',
        targetId: user.user_id,
        metadata: { reason: 'wrong_password' },
        ipAddress,
      });
      throw new UnauthorizedException(UNIFORM_AUTH_ERROR);
    }

    const { accessToken } = await this.issueJwt(user);

    await this.audit.log({
      actorId: user.user_id,
      actorRole: user.role,
      action: 'AUTH_LOGIN_SUCCESS',
      targetType: 'USER',
      targetId: user.user_id,
      ipAddress,
    });

    return {
      accessToken,
      user: this.toPublicUser(user),
    };
  }

  async logout(authUser: AuthenticatedUser, ipAddress?: string) {
    await this.prisma.revokedToken.upsert({
      where: { jti: authUser.jti },
      update: {},
      create: {
        jti: authUser.jti,
        user_id: authUser.userId,
        reason: 'LOGOUT',
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    await this.audit.log({
      actorId: authUser.userId,
      actorRole: authUser.role,
      action: 'AUTH_LOGOUT_REVOKED_JTI',
      targetType: 'USER',
      targetId: authUser.userId,
      metadata: { jti: authUser.jti },
      ipAddress,
    });

    return { message: 'Đã đăng xuất và thu hồi mã phiên (JTI) thành công.' };
  }

  async changePassword(authUser: AuthenticatedUser, dto: ChangePasswordDto, ipAddress?: string) {
    const user = await this.prisma.user.findUnique({ where: { user_id: authUser.userId } });
    if (!user) throw new UnauthorizedException('Tài khoản không tồn tại.');

    const ok = await bcrypt.compare(dto.currentPassword, user.password_hash);
    if (!ok) {
      throw new UnauthorizedException('Mật khẩu hiện tại không đúng.');
    }

    const newHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { user_id: user.user_id },
        data: { password_hash: newHash },
      });
      await tx.revokedToken.upsert({
        where: { jti: authUser.jti },
        update: {},
        create: {
          jti: authUser.jti,
          user_id: user.user_id,
          reason: 'PASSWORD_CHANGE',
          expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });
    });

    await this.audit.log({
      actorId: user.user_id,
      actorRole: user.role,
      action: 'AUTH_PASSWORD_CHANGED_SESSION_REVOKED',
      targetType: 'USER',
      targetId: user.user_id,
      ipAddress,
    });

    return { message: 'Đổi mật khẩu thành công. Phiên đăng nhập cũ đã bị thu hồi.' };
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { user_id: userId } });
    if (!user) throw new UnauthorizedException();

    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { code: user.current_plan },
    });

    return {
      user: this.toPublicUser(user),
      planLimits: plan
        ? {
            code: plan.code,
            name: plan.name,
            maxSlots: plan.max_share_slots,
            maxMinutes: plan.share_duration_minutes,
            freePassQuota: plan.free_pass_quota,
          }
        : { code: 'FREE', name: 'Free', maxSlots: 5, maxMinutes: 60, freePassQuota: 1 },
    };
  }
}
