import { randomUUID } from 'node:crypto';
import { CallHandler, ExecutionContext, HttpException, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { REQUEST_ID_HEADER } from '../constants';
import { requestContext } from '../request-context';

@Injectable()
export class RequestContextInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<{
      headers: Record<string, string | string[] | undefined>;
      ip?: string;
      method?: string;
      originalUrl?: string;
    }>();
    const res = context.switchToHttp().getResponse<{
      setHeader: (k: string, v: string) => void;
      statusCode?: number;
    }>();
    const header = req.headers[REQUEST_ID_HEADER];
    const requestId = typeof header === 'string' && header ? header : randomUUID();
    res.setHeader(REQUEST_ID_HEADER, requestId);
    const started = Date.now();
    const userAgent = String(req.headers['user-agent'] ?? '');

    return new Observable((subscriber) => {
      requestContext.run(
        {
          requestId,
          ipAddress: req.ip,
          userAgent,
        },
        () => {
          next
            .handle()
            .pipe(
              tap({
                next: () => {
                  this.writeLog(requestId, req, Date.now() - started, res.statusCode ?? 200);
                },
                error: (err: unknown) => {
                  const status =
                    err instanceof HttpException
                      ? err.getStatus()
                      : typeof err === 'object' && err && 'status' in err
                        ? Number((err as { status?: number }).status ?? 500)
                        : 500;
                  this.writeLog(requestId, req, Date.now() - started, status);
                },
              }),
            )
            .subscribe(subscriber);
        },
      );
    });
  }

  private writeLog(
    requestId: string,
    req: { method?: string; originalUrl?: string },
    duration: number,
    status: number,
  ) {
    const store = requestContext.getStore();
    this.logger.log(
      JSON.stringify({
        request_id: requestId,
        user_id: store?.userId ?? null,
        tenant_id: store?.tenantId ?? null,
        route: req.originalUrl,
        method: req.method,
        status,
        duration,
      }),
    );
  }
}
