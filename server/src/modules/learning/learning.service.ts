import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { signMediaToken, verifyMediaToken } from '../../common/crypto.util';

const TTL_MAX_SECONDS = 300; // 5 phút tối đa mỗi Signed URL (theo Chương 5 mục 5.1.1)

@Injectable()
export class LearningService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyEnrollments(userId: string) {
    const now = new Date();
    const rows = await this.prisma.enrollment.findMany({
      where: { user_id: userId },
      include: {
        course: {
          include: {
            chapters: {
              orderBy: { sort_order: 'asc' },
              include: { lessons: { orderBy: { sort_order: 'asc' } } },
            },
          },
        },
        lesson_progress: true,
        share_tokens: {
          where: { token_type: { in: ['SHARE', 'PASS'] } },
          include: {
            participants: {
              where: { left_at: null },
              include: { user: { select: { full_name: true, short_name: true, edu_email: true } } },
            },
          },
          orderBy: { created_at: 'desc' },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    const enrollments = rows.map((e) => {
      const isTempExpired =
        e.access_type === 'SHARED_TEMP' && e.expires_at && e.expires_at <= now;
      const effectiveActive = e.is_active && !isTempExpired;
      const activeShare = e.share_tokens.find(
        (t) =>
          t.token_type === 'SHARE' &&
          t.status === 'ACTIVE' &&
          t.expires_at &&
          t.expires_at > now,
      );
      const latestPass = e.share_tokens.find((t) => t.token_type === 'PASS');

      return {
        enrollmentId: e.enrollment_id,
        courseId: e.course_id,
        accessType: e.access_type,
        isActive: effectiveActive,
        isPassed: e.is_passed,
        expiresAt: e.expires_at,
        remainingSeconds:
          e.access_type === 'SHARED_TEMP' && e.expires_at
            ? Math.max(0, Math.floor((e.expires_at.getTime() - now.getTime()) / 1000))
            : null,
        completedLessonIds: e.lesson_progress.map((p) => p.lesson_id),
        totalLessons: e.course.lesson_count,
        progressPercent: Math.min(
          100,
          Math.round((e.lesson_progress.length / Math.max(1, e.course.lesson_count)) * 100),
        ),
        activeShareSession: activeShare
          ? {
              tokenId: activeShare.token_id,
              code: activeShare.code,
              status: activeShare.status,
              maxSlots: activeShare.max_activations,
              usedSlots: activeShare.current_activations,
              durationMinutes: activeShare.duration_minutes,
              expiresAt: activeShare.expires_at,
              remainingSeconds: Math.max(
                0,
                Math.floor((activeShare.expires_at!.getTime() - now.getTime()) / 1000),
              ),
              activePeers: activeShare.participants.map((p) => ({
                fullName: p.user.full_name,
                email: p.user.edu_email,
              })),
            }
          : null,
        passCode: latestPass?.code || null,
        passedToUserId: latestPass?.redeemed_by_user_id || null,
        course: {
          id: e.course.course_id,
          code: e.course.code,
          title: e.course.title,
          instructor: e.course.instructor_name,
          lessonCount: e.course.lesson_count,
          materials: JSON.parse(e.course.materials_json || '[]'),
          chapters: e.course.chapters.map((ch) => ({
            id: ch.chapter_id,
            number: ch.number,
            title: ch.title,
            meta: ch.meta,
            previewable: ch.previewable,
            lessons: ch.lessons.map((l) => ({
              id: l.lesson_id,
              number: l.number,
              title: l.title,
              duration: l.duration,
              chapterLabel: l.chapter_label,
            })),
          })),
        },
      };
    });

    return { enrollments };
  }

  async toggleLessonProgress(userId: string, enrollmentId: string, lessonId: string) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { enrollment_id: enrollmentId },
    });
    if (!enrollment || enrollment.user_id !== userId) {
      throw new ForbiddenException('Không có quyền cập nhật tiến độ học tập này.');
    }
    if (!enrollment.is_active || enrollment.is_passed) {
      throw new ForbiddenException('Quyền học tập đã chấm dứt.');
    }
    if (enrollment.access_type === 'SHARED_TEMP' && enrollment.expires_at && enrollment.expires_at <= new Date()) {
      throw new ForbiddenException('Phiên học tạm thời đã hết hạn.');
    }

    const existing = await this.prisma.lessonProgress.findUnique({
      where: {
        enrollment_id_lesson_id: {
          enrollment_id: enrollmentId,
          lesson_id: lessonId,
        },
      },
    });

    if (existing) {
      await this.prisma.lessonProgress.delete({ where: { id: existing.id } });
      return { completed: false, lessonId };
    }

    await this.prisma.lessonProgress.create({
      data: {
        enrollment_id: enrollmentId,
        lesson_id: lessonId,
      },
    });
    return { completed: true, lessonId };
  }

  /**
   * Cấp Signed URL động bảo vệ nội dung bài giảng:
   * TTL_URL = min(TTL_max, T_remaining) theo đồng hồ UTC trên Server.
   * Ngăn triệt để kẽ hở xem vượt giờ hoặc xem sau khi chủ sở hữu bấm Revoke.
   */
  async issueSignedStreamUrl(userId: string, courseId: string, lessonId: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { lesson_id: lessonId },
      include: { chapter: true },
    });
    if (!lesson || lesson.chapter.course_id !== courseId) {
      throw new NotFoundException('Không tìm thấy bài giảng.');
    }

    const now = new Date();
    const enrollments = await this.prisma.enrollment.findMany({
      where: {
        user_id: userId,
        course_id: courseId,
        is_active: true,
        is_passed: false,
      },
      orderBy: { created_at: 'desc' },
    });

    // Ưu tiên quyền OWNER / PASSED_OWNER trước SHARED_TEMP
    const validEnrollment =
      enrollments.find((e) => e.access_type === 'OWNER' || e.access_type === 'PASSED_OWNER') ||
      enrollments.find(
        (e) => e.access_type === 'SHARED_TEMP' && e.expires_at && e.expires_at > now,
      );

    if (!validEnrollment) {
      throw new ForbiddenException(
        'Quyền truy cập bài giảng không tồn tại, đã hết hạn hoặc đã bị chủ sở hữu thu hồi.',
      );
    }

    let ttlSeconds = TTL_MAX_SECONDS;
    if (validEnrollment.access_type === 'SHARED_TEMP' && validEnrollment.expires_at) {
      const remainingSeconds = Math.floor(
        (validEnrollment.expires_at.getTime() - now.getTime()) / 1000,
      );
      if (remainingSeconds <= 0) {
        throw new ForbiddenException('Phiên học Share ID đã hết thời gian.');
      }
      ttlSeconds = Math.min(TTL_MAX_SECONDS, remainingSeconds);
    }

    const expUnix = Math.floor(now.getTime() / 1000) + ttlSeconds;
    const sig = signMediaToken({
      lessonId,
      userId,
      enrollmentId: validEnrollment.enrollment_id,
      expUnix,
    });

    const signedUrl = `/api/v1/media/stream?lessonId=${encodeURIComponent(
      lessonId,
    )}&userId=${encodeURIComponent(userId)}&enrollmentId=${encodeURIComponent(
      validEnrollment.enrollment_id,
    )}&exp=${expUnix}&sig=${sig}`;

    return {
      signedUrl,
      ttlSeconds,
      expiresAt: new Date(expUnix * 1000).toISOString(),
      accessType: validEnrollment.access_type,
      hlsManifest: `https://media.edushare.vn/${lesson.video_key}?exp=${expUnix}&sig=${sig.slice(0, 16)}`,
    };
  }

  /**
   * Xác thực Signed URL + tái kiểm tra trạng thái thu hồi tức thì trong DB
   */
  async verifyAndServeMedia(query: {
    lessonId: string;
    userId: string;
    enrollmentId: string;
    exp: string;
    sig: string;
  }) {
    const expUnix = Number(query.exp);
    const validSig = verifyMediaToken({
      lessonId: query.lessonId,
      userId: query.userId,
      enrollmentId: query.enrollmentId,
      expUnix,
      sig: query.sig,
    });

    if (!validSig) {
      throw new UnauthorizedException('Signed URL không hợp lệ hoặc đã hết hạn.');
    }

    // Kiểm tra lại DB bảo đảm không bị chủ sở hữu Revoke giữa chừng
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { enrollment_id: query.enrollmentId },
    });

    if (
      !enrollment ||
      enrollment.user_id !== query.userId ||
      !enrollment.is_active ||
      enrollment.is_passed ||
      (enrollment.access_type === 'SHARED_TEMP' &&
        enrollment.expires_at &&
        enrollment.expires_at <= new Date())
    ) {
      throw new ForbiddenException('Quyền xem bài giảng đã bị thu hồi hoặc hết phiên.');
    }

    const lesson = await this.prisma.lesson.findUnique({
      where: { lesson_id: query.lessonId },
    });
    if (!lesson) throw new NotFoundException('Không tìm thấy nội dung bài giảng.');

    return {
      lessonId: lesson.lesson_id,
      title: lesson.title,
      duration: lesson.duration,
      chapterLabel: lesson.chapter_label,
      slides: JSON.parse(lesson.slides_json || '[]'),
      streamProtected: true,
    };
  }
}
