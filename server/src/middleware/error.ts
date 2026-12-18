import { NextFunction, Request, Response } from 'express';

export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction): void {
  const status = typeof err?.status === 'number'
    ? err.status
    : err?.name === 'MulterError'
      ? 400
      : 500;
  const code = err?.code || (status === 400 ? 'BAD_REQUEST' : status === 404 ? 'NOT_FOUND' : 'INTERNAL_ERROR');
  const message = err?.message || 'Internal Server Error';

  if (status >= 500) {
    console.error('[EquipSense API Error]', err);
  }

  res.status(status).json({
    error: message,
    code,
    ...(process.env.NODE_ENV === 'development' && status >= 500 ? { details: err?.stack } : {}),
  });
}
