import rateLimit from 'express-rate-limit';

export const chatRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many Copilot requests from this client. Please wait a moment before sending another query.',
    code: 'RATE_LIMITED',
  },
});

export const authLoginRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 40,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many failed sign-in attempts. Please wait a few minutes and try again.',
    code: 'RATE_LIMITED',
  },
});

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 1200,
  standardHeaders: true,
  legacyHeaders: false,
  skip: req =>
    req.path === '/health' ||
    req.path === '/telemetry/stream' ||
    req.path.startsWith('/auth/'),
  message: {
    error: 'Too many API requests. Please slow down.',
    code: 'RATE_LIMITED',
  },
});
