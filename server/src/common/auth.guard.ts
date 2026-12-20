import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

export interface AuthenticatedUser {
  userId: string;
  email: string;
  role: string;
  universityCode: string;
  jti: string;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const authHeader: string | undefined = req.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Thiếu thẻ xác thực Bearer JWT.');
    }

    const token = authHeader.slice(7).trim();
    if (!token || token.length > 2048) {
      throw new UnauthorizedException('Token không hợp lệ.');
    }

    let payload: any;
    try {
      payload = await this.jwtService.verifyAsync(token, {
        secret: process.env.JWT_SECRET || 'edushare-dev-jwt-secret-change-in-production-32chars',
        algorithms: ['HS256'], // Chặn tuyệt đối alg: none
      });
    } catch {
      throw new UnauthorizedException('Phiên đăng nhập không hợp lệ hoặc đã hết hạn.');
    }

    if (!payload?.sub || !payload?.jti) {
      throw new UnauthorizedException('Token thiếu thông tin định danh.');
    }

    // Kiểm tra JTI Blacklist (thu hồi phiên tức thì sau logout / đổi mật khẩu)
    const revoked = await this.prisma.revokedToken.findUnique({
      where: { jti: payload.jti },
    });
    if (revoked) {
      throw new UnauthorizedException('Phiên đăng nhập đã bị thu hồi.');
    }

    const user = await this.prisma.user.findUnique({
      where: { user_id: payload.sub },
      select: {
        user_id: true,
        edu_email: true,
        role: true,
        university_code: true,
        is_active: true,
        is_verified: true,
      },
    });

    if (!user || !user.is_active) {
      throw new ForbiddenException('Tài khoản đã bị vô hiệu hóa hoặc không tồn tại.');
    }

    req.user = {
      userId: user.user_id,
      email: user.edu_email,
      role: user.role,
      universityCode: user.university_code,
      jti: payload.jti,
    } as AuthenticatedUser;

    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) return true;

    const req = context.switchToHttp().getRequest();
    const user: AuthenticatedUser | undefined = req.user;
    if (!user) {
      throw new UnauthorizedException('Chưa xác thực người dùng.');
    }
    if (!requiredRoles.includes(user.role)) {
      throw new ForbiddenException('Bạn không có quyền thực hiện thao tác này.');
    }
    return true;
  }
}
