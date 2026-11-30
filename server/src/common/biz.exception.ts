/** 统一错误码：4001 参数校验 / 5001 AI 超时 / 5002 AI 解析失败 / 5003 队列满 */
export const ErrorCode = {
  OK: 0,
  VALIDATION: 4001,
  NOT_FOUND: 4040,
  CONFLICT: 4009,
  INTERNAL: 5000,
  AI_TIMEOUT: 5001,
  AI_PARSE: 5002,
  QUEUE_FULL: 5003,
} as const;

function httpStatusFor(code: number): number {
  switch (code) {
    case ErrorCode.VALIDATION:
    case ErrorCode.CONFLICT:
      return 400;
    case ErrorCode.NOT_FOUND:
      return 404;
    case ErrorCode.AI_TIMEOUT:
      return 504;
    case ErrorCode.AI_PARSE:
      return 502;
    case ErrorCode.QUEUE_FULL:
      return 503;
    default:
      return 500;
  }
}

export class BizException extends Error {
  readonly code: number;
  readonly httpStatus: number;

  constructor(code: number, message: string, httpStatus?: number) {
    super(message);
    this.name = 'BizException';
    this.code = code;
    this.httpStatus = httpStatus ?? httpStatusFor(code);
  }
}

export const bizErrors = {
  validation: (message: string) => new BizException(ErrorCode.VALIDATION, message),
  notFound: (message = '资源不存在') => new BizException(ErrorCode.NOT_FOUND, message),
  conflict: (message: string) => new BizException(ErrorCode.CONFLICT, message),
  queueFull: (message = '队列已满，请稍后重试') => new BizException(ErrorCode.QUEUE_FULL, message),
  aiTimeout: (message = 'AI 调用超时（90s），任务已置为失败') => new BizException(ErrorCode.AI_TIMEOUT, message),
  internal: (message = '服务器内部错误') => new BizException(ErrorCode.INTERNAL, message),
};
