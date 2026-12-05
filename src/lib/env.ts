/**
 * Reads and normalizes environment variables, stripping accidental whitespace
 * and surrounding single/double quotes.
 */
export function cleanEnvVar(value: string | undefined): string {
  if (!value) return "";
  return value.trim().replace(/^["']+|["']+$/g, "").trim();
}

export function getGeminiConfig(): { apiKey: string; model: string } {
  const apiKey = cleanEnvVar(process.env.GEMINI_API_KEY);
  const model = cleanEnvVar(process.env.GEMINI_MODEL) || "gemini-2.5-flash";
  return { apiKey, model };
}
