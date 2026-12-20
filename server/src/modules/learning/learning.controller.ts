import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { LearningService } from './learning.service';
import { JwtAuthGuard } from '../../common/auth.guard';

@Controller('api/v1')
export class LearningController {
  constructor(private readonly learningService: LearningService) {}

  @Get('enrollments/me')
  @UseGuards(JwtAuthGuard)
  getMyEnrollments(@Req() req: any) {
    return this.learningService.getMyEnrollments(req.user.userId);
  }

  @Post('enrollments/:id/progress')
  @UseGuards(JwtAuthGuard)
  toggleProgress(
    @Req() req: any,
    @Param('id') enrollmentId: string,
    @Body() body: { lessonId: string },
  ) {
    return this.learningService.toggleLessonProgress(req.user.userId, enrollmentId, body.lessonId);
  }

  @Get('learning/courses/:courseId/lessons/:lessonId/stream-url')
  @UseGuards(JwtAuthGuard)
  issueSignedUrl(
    @Req() req: any,
    @Param('courseId') courseId: string,
    @Param('lessonId') lessonId: string,
  ) {
    return this.learningService.issueSignedStreamUrl(req.user.userId, courseId, lessonId);
  }

  /** Endpoint phát nội dung bài giảng xác thực bằng Signed URL (HMAC-SHA256 + kiểm tra Revoke) */
  @Get('media/stream')
  serveProtectedMedia(
    @Query('lessonId') lessonId: string,
    @Query('userId') userId: string,
    @Query('enrollmentId') enrollmentId: string,
    @Query('exp') exp: string,
    @Query('sig') sig: string,
  ) {
    return this.learningService.verifyAndServeMedia({
      lessonId,
      userId,
      enrollmentId,
      exp,
      sig,
    });
  }
}
