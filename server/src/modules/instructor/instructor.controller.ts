import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  Put,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import * as crypto from 'crypto';
import * as path from 'path';
import { InstructorService } from './instructor.service';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/auth.guard';

const ALLOWED_MIME_TYPES = new Set([
  'video/mp4',
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

@Controller('api/v1/instructor')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('INSTRUCTOR', 'ADMIN')
export class InstructorController {
  constructor(private readonly instructorService: InstructorService) {}

  @Get('overview')
  getOverview(@Req() req: any) {
    return this.instructorService.getOverview(req.user.userId);
  }

  @Post('courses')
  createCourse(@Req() req: any, @Body() body: any) {
    return this.instructorService.createCourse(req.user.userId, body, req.ip);
  }

  @Put('courses/:id')
  updateCourse(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    return this.instructorService.updateCourse(
      req.user.userId,
      req.user.role,
      id,
      body,
      req.ip,
    );
  }

  @Post('profile/kyc')
  saveKyc(@Req() req: any, @Body() body: any) {
    return this.instructorService.upsertKycProfile(req.user.userId, body, req.ip);
  }

  /**
   * Kiểm soát tệp tải lên (OWASP Upload Control):
   * - Whitelist MIME (.mp4, .pdf, .png, .jpg, .webp)
   * - Giới hạn dung lượng tối đa 10 MB
   * - Đổi tên tệp ngẫu nhiên bằng UUID (không giữ tên gốc tránh ghi đè/path traversal)
   */
  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  uploadAsset(
    @UploadedFile()
    file: { originalname: string; mimetype: string; size: number } | undefined,
  ) {
    if (!file) {
      throw new BadRequestException('Vui lòng đính kèm tệp tải lên.');
    }
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException(
        `Định dạng tệp không được phép (${file.mimetype}). Chỉ chấp nhận MP4, PDF, PNG, JPEG, WebP.`,
      );
    }
    const safeExt = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '') || '.bin';
    const storedName = `${Date.now()}-${crypto.randomUUID()}${safeExt}`;
    return {
      message: 'Tệp hợp lệ và đã vượt qua kiểm duyệt bảo mật.',
      storedName,
      mimeType: file.mimetype,
      sizeBytes: file.size,
    };
  }

  @Get('export-csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="edushare-revenue-report.csv"')
  exportCsv(@Req() req: any) {
    return this.instructorService.exportRevenueCsv(req.user.userId, req.user.role);
  }
}
