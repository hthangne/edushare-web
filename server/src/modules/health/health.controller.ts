import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { PrismaService } from '../../prisma/prisma.service';

@Controller('api/v1/health')
@SkipThrottle()
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  /** Liveness probe */
  @Get()
  liveness() {
    return {
      status: 'ok',
      service: 'edushare-nestjs-api',
      timestamp: new Date().toISOString(),
    };
  }

  /** Readiness probe — truy vấn thực tế tới cơ sở dữ liệu */
  @Get('ready')
  async readiness() {
    const start = Date.now();
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return {
        status: 'ok',
        checks: {
          database: 'ok',
          provider: this.prisma.isPostgres() ? 'postgresql' : 'sqlite-local',
        },
        tookMs: Date.now() - start,
      };
    } catch {
      throw new ServiceUnavailableException({
        status: 'degraded',
        checks: { database: 'down' },
      });
    }
  }
}
