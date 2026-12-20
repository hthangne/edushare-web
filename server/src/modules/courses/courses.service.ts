import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { sanitizeUserText } from '../../common/crypto.util';
import { AuditService } from '../../common/audit.service';

@Injectable()
export class CoursesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private serializeCourse(course: any, includePaidSlides = false) {
    return {
      id: course.course_id,
      code: course.code,
      categoryLabel: course.category_label,
      school: course.school,
      schoolFull: course.school_full,
      subtitleTag: course.subtitle_tag,
      bannerTheme: course.banner_theme,
      title: course.title,
      fullTitle: course.full_title,
      instructorId: course.instructor_id,
      instructor: course.instructor_name,
      instructorBio: course.instructor_bio,
      rating: course.rating,
      reviewCount: course.review_count,
      studentCount: course.student_count,
      lessonCount: course.lesson_count,
      chapterCount: course.chapter_count,
      totalHours: course.total_hours,
      semester: course.semester,
      individualPrice: course.individual_price,
      groupPrice: course.group_price,
      groupSize: course.group_size,
      discountPercent: course.group3_discount,
      group5Discount: course.group5_discount,
      shareSlots: 5,
      shareDurationMinutes: 60,
      supportsPass: course.supports_pass,
      trailerDuration: course.trailer_duration,
      trailerTagline: course.trailer_tagline,
      status: course.status,
      overview: JSON.parse(course.overview_json || '[]'),
      materials: JSON.parse(course.materials_json || '[]'),
      chapters: (course.chapters || []).map((ch: any) => ({
        id: ch.chapter_id,
        number: ch.number,
        title: ch.title,
        meta: ch.meta,
        previewable: ch.previewable,
        lessons: (ch.lessons || []).map((l: any) => ({
          id: l.lesson_id,
          number: l.number,
          title: l.title,
          duration: l.duration,
          chapterLabel: l.chapter_label,
          // Chỉ trả slides bài học thử công khai; bài trả phí yêu cầu Signed URL!
          slides: ch.previewable || includePaidSlides ? JSON.parse(l.slides_json || '[]') : [],
        })),
      })),
      reviews: (course.reviews || []).map((r: any) => ({
        id: r.id,
        author: r.user?.full_name || 'Sinh viên EduShare',
        school: r.user?.university_code || 'HCMUT',
        rating: r.rating,
        content: r.content,
        badge: r.reviewer_badge === 'PASSED_OWNER' ? 'Học viên nhận chuyển nhượng' : 'Học viên đã mua',
        date: r.created_at,
      })),
    };
  }

  async listCourses(filters: {
    uni?: string;
    subject?: string;
    q?: string;
    price?: string;
    sharePass?: string;
  }) {
    const where: any = { status: 'PUBLISHED' };

    if (filters.uni && filters.uni !== 'Tất cả') {
      where.school = filters.uni.trim().toUpperCase();
    }
    if (filters.subject && filters.subject !== 'Tất cả') {
      where.code = filters.subject.trim().toUpperCase();
    }
    if (filters.sharePass === 'true') {
      where.supports_pass = true;
    }
    if (filters.price === 'under-300') {
      where.group_price = { lte: 300000 };
    } else if (filters.price === '200-500') {
      where.individual_price = { gte: 200000, lte: 500000 };
    }

    // Truy vấn tham số hóa hoàn toàn bởi Prisma (chống SQL Injection A03)
    const rows = await this.prisma.course.findMany({
      where,
      include: {
        chapters: {
          orderBy: { sort_order: 'asc' },
          include: { lessons: { orderBy: { sort_order: 'asc' } } },
        },
        reviews: {
          include: { user: { select: { full_name: true, university_code: true } } },
          orderBy: { created_at: 'desc' },
        },
      },
      orderBy: { created_at: 'asc' },
    });

    const q = (filters.q || '').trim().toLowerCase();
    const filtered = q
      ? rows.filter((c) => {
          const hay = `${c.code} ${c.title} ${c.school} ${c.instructor_name} ${c.category_label}`.toLowerCase();
          return hay.includes(q);
        })
      : rows;

    const plans = await this.prisma.subscriptionPlan.findMany({ orderBy: { price: 'asc' } });

    return {
      courses: filtered.map((c) => this.serializeCourse(c, false)),
      plans,
    };
  }

  async getCourseById(courseId: string) {
    const course = await this.prisma.course.findUnique({
      where: { course_id: courseId },
      include: {
        chapters: {
          orderBy: { sort_order: 'asc' },
          include: { lessons: { orderBy: { sort_order: 'asc' } } },
        },
        reviews: {
          include: { user: { select: { full_name: true, university_code: true } } },
          orderBy: { created_at: 'desc' },
        },
      },
    });

    if (!course) throw new NotFoundException('Không tìm thấy khóa học.');
    return this.serializeCourse(course, false);
  }

  /**
   * Đánh giá khóa học công khai (Bảng 5.2b):
   * - Chỉ cho phép OWNER hoặc PASSED_OWNER (chặn SHARED_TEMP chống đánh giá ảo).
   * - Yêu cầu tiến độ học >= 30% khóa học.
   * - Sanitize nội dung chống XSS.
   */
  async createReview(
    userId: string,
    courseId: string,
    body: { rating: number; content: string },
    ipAddress?: string,
  ) {
    const rating = Number(body.rating);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      throw new BadRequestException('Điểm đánh giá phải từ 1 đến 5 sao.');
    }

    const cleanContent = sanitizeUserText(body.content);
    if (cleanContent.length < 5) {
      throw new BadRequestException('Nội dung đánh giá hợp lệ tối thiểu 5 ký tự.');
    }

    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        user_id: userId,
        course_id: courseId,
        is_active: true,
        access_type: { in: ['OWNER', 'PASSED_OWNER'] },
      },
      include: {
        lesson_progress: true,
        course: true,
      },
    });

    if (!enrollment) {
      throw new ForbiddenException(
        'Chỉ học viên đã mua (OWNER) hoặc nhận chuyển nhượng (PASSED_OWNER) mới được viết đánh giá công khai.',
      );
    }

    const totalLessons = Math.max(1, enrollment.course.lesson_count);
    const progressPct = (enrollment.lesson_progress.length / totalLessons) * 100;
    if (progressPct < 30) {
      throw new ForbiddenException(
        `Bạn cần hoàn thành tối thiểu 30% khóa học để viết đánh giá (hiện tại: ${Math.round(progressPct)}%).`,
      );
    }

    const review = await this.prisma.review.upsert({
      where: { course_id_user_id: { course_id: courseId, user_id: userId } },
      update: { rating, content: cleanContent },
      create: {
        course_id: courseId,
        user_id: userId,
        rating,
        content: cleanContent,
        reviewer_badge: enrollment.access_type,
      },
    });

    // Cập nhật điểm trung bình
    const agg = await this.prisma.review.aggregate({
      where: { course_id: courseId },
      _avg: { rating: true },
      _count: { id: true },
    });
    await this.prisma.course.update({
      where: { course_id: courseId },
      data: {
        rating: Number((agg._avg.rating || 5).toFixed(1)),
        review_count: agg._count.id,
      },
    });

    await this.audit.log({
      actorId: userId,
      actorRole: 'STUDENT',
      action: 'COURSE_REVIEW_CREATED',
      targetType: 'COURSE',
      targetId: courseId,
      metadata: { rating, badge: enrollment.access_type },
      ipAddress,
    });

    return review;
  }
}
