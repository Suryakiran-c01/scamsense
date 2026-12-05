/**
 * Masks sensitive Indian personal identifiers (phone numbers, Aadhaar-like
 * 12-digit numbers, and payment card numbers) before sending text to external AI.
 */
export function maskSensitiveData(input: string): string {
  if (!input) return "";

  let masked = input;

  // Mask 13-19 digit card-like numbers (with optional spaces or hyphens)
  masked = masked.replace(
    /\b(?:\d[ -]?){13,19}\b/g,
    (match) => {
      const digitsOnly = match.replace(/\D/g, "");
      if (digitsOnly.length >= 13 && digitsOnly.length <= 19) {
        return "[CARD_MASKED]";
      }
      return match;
    }
  );

  // Mask 12-digit Aadhaar-like numbers (e.g. 1234 5678 9012 or 1234-5678-9012 or 123456789012)
  masked = masked.replace(
    /\b\d{4}[ -]?\d{4}[ -]?\d{4}\b/g,
    "[AADHAAR_MASKED]"
  );

  // Mask Indian phone numbers: +91XXXXXXXXXX, 91XXXXXXXXXX, 0XXXXXXXXXX, or 10-digit starting 6-9
  masked = masked.replace(
    /(?:\+91[\s-]?|0?91[\s-]?|0)?(?=[6-9]\d{4}[\s-]?\d{5}\b)\d{5}[\s-]?\d{5}\b/g,
    "[PHONE_MASKED]"
  );

  return masked;
}

/**
 * Strips any control characters or angle brackets from output strings for defense-in-depth.
 */
export function sanitizeOutputText(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[<>]/g, "")
    .trim();
}
