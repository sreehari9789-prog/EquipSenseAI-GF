import rateLimit from 'express-rate-limit';

export const chatRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many Copilot requests from this client. Please wait a moment before sending another query.',
    code: 'RATE_LIMITED',
  },
});

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 240,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many API requests. Please slow down.',
    code: 'RATE_LIMITED',
  },
});
