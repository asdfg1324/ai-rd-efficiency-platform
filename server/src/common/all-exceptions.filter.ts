import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { MulterError } from 'multer';
import { BizException, ErrorCode } from './biz.exception';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<any>();
    if (response.headersSent) return;

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code: number = ErrorCode.INTERNAL;
    let message = '服务器内部错误';

    if (exception instanceof BizException) {
      status = exception.httpStatus;
      code = exception.code;
      message = exception.message;
    } else if (exception instanceof MulterError) {
      status = HttpStatus.BAD_REQUEST;
      code = ErrorCode.VALIDATION;
      message = exception.code === 'LIMIT_FILE_SIZE' ? '文件过大，单文件上限 2MB' : `文件上传失败：${exception.message}`;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse() as any;
      message =
        typeof body === 'string'
          ? body
          : Array.isArray(body?.message)
            ? body.message.join('；')
            : (body?.message ?? exception.message);
      code =
        status === HttpStatus.NOT_FOUND
          ? ErrorCode.NOT_FOUND
          : status === HttpStatus.GATEWAY_TIMEOUT
            ? ErrorCode.AI_TIMEOUT
            : status >= 500
              ? ErrorCode.INTERNAL
              : ErrorCode.VALIDATION;
    }

    if (status >= 500) {
      this.logger.error(`${status} ${message}`, exception instanceof Error ? exception.stack : String(exception));
    }

    response.status(status).json({ code, data: null, message });
  }
}
