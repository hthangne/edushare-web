import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { CoursesService } from './courses.service';
import { JwtAuthGuard } from '../../common/auth.guard';

@Controller('api/v1/courses')
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Get()
  list(
    @Query('uni') uni?: string,
    @Query('subject') subject?: string,
    @Query('q') q?: string,
    @Query('price') price?: string,
    @Query('sharePass') sharePass?: string,
  ) {
    return this.coursesService.listCourses({ uni, subject, q, price, sharePass });
  }

  @Get(':id')
  getDetail(@Param('id') id: string) {
    return this.coursesService.getCourseById(id);
  }

  @Post(':id/reviews')
  @UseGuards(JwtAuthGuard)
  createReview(
    @Param('id') id: string,
    @Body() body: { rating: number; content: string },
    @Req() req: any,
  ) {
    return this.coursesService.createReview(req.user.userId, id, body, req.ip);
  }
}
