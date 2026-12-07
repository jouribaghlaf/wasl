import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { DomainError } from '../../src/services/domain';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: { code: 'not_found', message: 'المسار غير موجود' } });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  void _next;
  if (err instanceof ZodError) {
    res.status(400).json({ error: { code: 'validation_error', message: 'بيانات غير صالحة', issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) } });
    return;
  }
  if (err instanceof DomainError) {
    const status = err.code === 'forbidden' ? 403 : err.code === 'not_found' ? 404 : 409;
    res.status(status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: 'http_error', message: err.message } });
    return;
  }
  if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.parse.failed') {
    res.status(400).json({ error: { code: 'invalid_json', message: 'صيغة JSON غير صالحة' } });
    return;
  }
  console.error('[wasl] unexpected error', err);
  res.status(500).json({ error: { code: 'internal', message: 'خطأ غير متوقع' } });
};
