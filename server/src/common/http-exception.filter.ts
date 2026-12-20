import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import * as crypto from 'crypto';

/**
 * Bộ lọc ngoại lệ toàn cục (OWASP A05):
 * - Ghi nhật ký lỗi có cấu trúc JSON kèm mã tra cứu 8 ký tự (errorId).
 * - Ở môi trường production, ẩn hoàn toàn chi tiết kỹ thuật / stack trace của lỗi 5xx.
 */
@Catch()
export class SecurityExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();
    const request = ctx.getRequest();

    const isHttp = exception instanceof HttpException;
    const status = isHttp ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const errorId = crypto.randomBytes(4).toString('hex');

    if (status >= 500) {
      console.error(
        JSON.stringify({
          level: 'error',
          errorId,
          timestamp: new Date().toISOString(),
          statusCode: status,
          method: request.method,
          path: request.url,
          userId: request.user?.userId || null,
          message: exception instanceof Error ? exception.message : String(exception),
        }),
      );

      const isProd = process.env.NODE_ENV === 'production';
      return response.status(status).json({
        statusCode: status,
        errorId,
        message: isProd
          ? `Đã xảy ra lỗi hệ thống. Vui lòng liên hệ hỗ trợ kèm mã tra cứu: ${errorId}`
          : exception instanceof Error
          ? exception.message
          : 'Internal Server Error',
      });
    }

    const exceptionResponse = isHttp ? exception.getResponse() : 'Request error';
    if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
      return response.status(status).json({
        statusCode: status,
        ...(exceptionResponse as Record<string, unknown>),
      });
    }

    return response.status(status).json({
      statusCode: status,
      message: String(exceptionResponse),
    });
  }
}
