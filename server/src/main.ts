import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import morgan from 'morgan';
import { AppModule } from './app.module';
import { SecurityExceptionFilter } from './common/http-exception.filter';
import { OrdersService } from './modules/orders/orders.service';

export function configureSecurityApp(app: any) {
  // Tin cậy 1 lớp reverse proxy (Render / Cloudflare) để ghi nhận đúng IP thật của khách hàng
  const expressInstance = app.getHttpAdapter().getInstance();
  expressInstance.set('trust proxy', 1);
  expressInstance.disable('x-powered-by');

  // HTTP Security Headers chuẩn OWASP (Bảng 5.1)
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true,
      },
      frameguard: { action: 'deny' },
      noSniff: true,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );

  // Bổ sung Permissions-Policy khóa quyền phần cứng không cần thiết
  app.use((_req: any, res: any, next: any) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // CORS theo danh sách trắng tên miền tin cậy (chống truy cập trái phép khác nguồn)
  const allowedOrigins = (
    process.env.ALLOWED_ORIGINS ||
    process.env.FRONTEND_URL ||
    'http://localhost:5173,http://127.0.0.1:5173'
  )
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.enableCors({
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      // Cho phép server-to-server (VNPay IPN, curl, supertest không gửi Origin) hoặc origin trong whitelist
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false, // Dùng Bearer JWT Header -> không phụ thuộc third-party cookie, miễn nhiễm CSRF
  });

  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  }

  // ValidationPipe chặt: tự động loại bỏ trường lạ (whitelist) chống Mass Assignment
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: false,
      transform: true,
    }),
  );

  // Che giấu lỗi 5xx ở production & ghi log JSON có cấu trúc kèm errorId 8 ký tự
  app.useGlobalFilters(new SecurityExceptionFilter());
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureSecurityApp(app);

  // Tiến trình nền quét tự hủy đơn PENDING quá hạn 15 phút (chu kỳ 60 giây)
  const ordersService = app.get(OrdersService);
  setInterval(() => {
    ordersService.expireOverdueOrders().catch(() => {});
  }, 60 * 1000);

  const port = Number(process.env.PORT || 4000);
  await app.listen(port, '0.0.0.0');
  console.log(`[EduShare API] NestJS server running on http://localhost:${port}`);
}

if (require.main === module) {
  bootstrap();
}
