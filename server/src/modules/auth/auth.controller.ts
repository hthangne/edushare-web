import { Body, Controller, Get, HttpCode, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import {
  ChangePasswordDto,
  ConfirmStudentVerifyDto,
  LoginDto,
  RegisterDto,
  RequestStudentVerifyDto,
  ResendOtpDto,
  VerifyOtpDto,
} from './auth.dto';
import { JwtAuthGuard } from '../../common/auth.guard';

@Controller('api/v1')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('auth/register')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  register(@Body() dto: RegisterDto, @Req() req: any) {
    return this.authService.register(dto, req.ip);
  }

  @Post('auth/verify-otp')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  verifyOtp(@Body() dto: VerifyOtpDto, @Req() req: any) {
    return this.authService.verifyOtp(dto, req.ip);
  }

  @Post('auth/resend-otp')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  resendOtp(@Body() dto: ResendOtpDto, @Req() req: any) {
    return this.authService.resendOtp(dto, req.ip);
  }

  @Post('auth/login')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  login(@Body() dto: LoginDto, @Req() req: any) {
    return this.authService.login(dto, req.ip);
  }

  @Post('auth/logout')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  logout(@Req() req: any) {
    return this.authService.logout(req.user, req.ip);
  }

  @Get('users/me')
  @UseGuards(JwtAuthGuard)
  getMe(@Req() req: any) {
    return this.authService.getMe(req.user.userId);
  }

  @Patch('users/me/password')
  @UseGuards(JwtAuthGuard)
  changePassword(@Req() req: any, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(req.user, dto, req.ip);
  }

  @Post('users/me/verify-student-email/request')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  requestStudentVerify(@Req() req: any, @Body() dto: RequestStudentVerifyDto) {
    return this.authService.requestStudentEmailVerification(req.user, dto, req.ip);
  }

  @Post('users/me/verify-student-email/confirm')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  confirmStudentVerify(@Req() req: any, @Body() dto: ConfirmStudentVerifyDto) {
    return this.authService.confirmStudentEmailVerification(req.user, dto, req.ip);
  }
}
