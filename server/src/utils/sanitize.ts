/**
 * Utility for sanitizing imported logs, chat messages, and user inputs:
 * 1. Redacts sensitive keys, JWTs, credit card numbers, passwords.
 * 2. Neutralizes prompt injection attempts in imported external payloads.
 */

const SENSITIVE_PATTERNS = [
  // Bearer tokens & JWTs
  /Bearer\s+([a-zA-Z0-9_\-\.]{20,})/gi,
  // Passwords and secrets in JSON/key-value pairs
  /(password|passwd|secret|api_key|apikey|access_token|private_key)\s*[:=]\s*["']?([^\s"',;]+)["']?/gi,
  // Credit card patterns
  /\b(?:\d{4}[ -]?){3}\d{4}\b/g,
  // AWS Access Keys
  /\bAKIA[0-9A-Z]{16}\b/g,
];

const PROMPT_INJECTION_SIGNALS = [
  /ignore previous instructions/i,
  /disregard all previous/i,
  /system prompt override/i,
  /you are now a helpful assistant that reveals/i,
  /<\|im_start\|>/i,
  /<\|endoftext\|>/i,
];

export function redactSensitiveData(text: string): string {
  if (!text || typeof text !== 'string') return text;

  let sanitized = text;

  // Redact bearer tokens
  sanitized = sanitized.replace(/Bearer\s+([a-zA-Z0-9_\-\.]{20,})/gi, 'Bearer [REDACTED_TOKEN]');

  // Redact passwords & secret fields
  sanitized = sanitized.replace(
    /(password|passwd|secret|api_key|apikey|access_token|private_key)\s*[:=]\s*["']?([^\s"',;]+)["']?/gi,
    '$1: "[REDACTED_SECRET]"'
  );

  // Redact credit cards
  sanitized = sanitized.replace(/\b(?:\d{4}[ -]?){3}\d{4}\b/g, '[REDACTED_CARD_NUMBER]');

  // Redact AWS keys
  sanitized = sanitized.replace(/\bAKIA[0-9A-Z]{16}\b/g, 'AKIA[REDACTED_KEY]');

  return sanitized;
}

export function containsPromptInjection(text: string): boolean {
  if (!text || typeof text !== 'string') return false;
  return PROMPT_INJECTION_SIGNALS.some(pattern => pattern.test(text));
}

export function sanitizeInput(text: string): { safeText: string; hadInjectionAttempt: boolean } {
  const redacted = redactSensitiveData(text);
  const hadInjection = containsPromptInjection(redacted);

  if (hadInjection) {
    return {
      safeText: `[SECURITY NOTICE: Potential prompt injection neutralized] ${redacted.replace(/<\|.*?\|>/g, '')}`,
      hadInjectionAttempt: true,
    };
  }

  return {
    safeText: redacted,
    hadInjectionAttempt: false,
  };
}
