import type { ErrorRequestHandler, Request, RequestHandler } from 'express';
import type { ApiErrorBody, Money } from '../shared/types.js';

/** Every error the API returns goes through this class, so the shape never varies. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
  }

  toBody(): ApiErrorBody {
    return {
      error: {
        code: this.code,
        message: this.message,
        ...(this.details ? { details: this.details } : {}),
      },
    };
  }
}

export const badRequest = (message: string, details?: Record<string, unknown>) =>
  new ApiError(400, 'BAD_REQUEST', message, details);
export const unauthenticated = (message = 'Log in to continue.') =>
  new ApiError(401, 'UNAUTHENTICATED', message);
export const forbidden = (message = 'Your account is not allowed to do this.') =>
  new ApiError(403, 'FORBIDDEN', message);
export const notFound = (message = 'Not found.') => new ApiError(404, 'NOT_FOUND', message);

/** 422 with one message per field. */
export function validationError(fields: Record<string, string>): ApiError {
  return new ApiError(422, 'VALIDATION_FAILED', 'Some fields need attention.', { fields });
}

export const money = (amount: number): Money => ({ amount, currency: 'USD' });

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

type Body = Record<string, unknown>;

/** The parsed JSON body as an object, or a 400 if it is anything else. */
export function bodyOf(req: Request): Body {
  const body: unknown = req.body;
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw badRequest('The request body must be a JSON object.');
  }
  return body as Body;
}

export function optionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
}

export function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

export function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

export const apiNotFound: RequestHandler = (req) => {
  throw notFound(`No route for ${req.method} ${req.baseUrl}${req.path}.`);
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (res.headersSent) return;
  if (err instanceof ApiError) {
    res.status(err.status).json(err.toBody());
    return;
  }
  // express.json() rejects malformed JSON with a 400-class error of its own.
  const status = (err as { status?: number }).status;
  if (status === 400 || status === 413) {
    const apiError =
      status === 413
        ? new ApiError(400, 'BAD_REQUEST', 'The request body is too large.')
        : badRequest('The request body is not valid JSON.');
    res.status(apiError.status).json(apiError.toBody());
    return;
  }
  if (status === 404) {
    res.status(404).json(notFound().toBody());
    return;
  }
  console.error(err);
  res
    .status(500)
    .json(new ApiError(500, 'INTERNAL_ERROR', 'Something went wrong on our side.').toBody());
};
