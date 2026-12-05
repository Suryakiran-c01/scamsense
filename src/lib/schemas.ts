import { z } from "zod";

export const MAX_TEXT_LENGTH = 5000;
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB
export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
] as const;

export const InputTypeSchema = z.enum(["message", "screenshot", "url", "caller"]);

export const AnalyzeRequestSchema = z
  .object({
    inputType: InputTypeSchema,
    text: z.string().max(MAX_TEXT_LENGTH, "Message cannot exceed 5,000 characters.").optional().default(""),
    imageBase64: z.string().optional(),
    imageMimeType: z
      .enum(["image/png", "image/jpeg", "image/jpg", "image/webp"])
      .optional(),
  })
  .superRefine((data, ctx) => {
    const trimmedText = (data.text ?? "").trim();
    if (data.inputType === "screenshot") {
      if (!data.imageBase64 || !data.imageMimeType) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Please upload a screenshot image (PNG, JPG, or WEBP).",
          path: ["imageBase64"],
        });
        return;
      }
      // Estimate decoded byte size from base64 length
      const cleanB64 = data.imageBase64.replace(/^data:[^;]+;base64,/, "");
      const estimatedBytes = Math.floor((cleanB64.length * 3) / 4);
      if (estimatedBytes > MAX_IMAGE_BYTES) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Screenshot must be 4 MB or smaller.",
          path: ["imageBase64"],
        });
      }
      if (cleanB64.length < 16) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "The uploaded image appears empty or invalid.",
          path: ["imageBase64"],
        });
      }
    } else if (trimmedText.length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Please enter at least a few words or a link to check.",
        path: ["text"],
      });
    }
  });

export const AiRedFlagSchema = z.object({
  quote: z.string().min(1).max(300),
  explanation: z.string().min(1).max(300),
});

export const AiOutputSchema = z.object({
  verdict: z.enum(["SCAM", "SUSPICIOUS", "LIKELY SAFE"]),
  riskScore: z.number().min(0).max(100),
  scamType: z.string().min(1).max(100),
  redFlags: z.array(AiRedFlagSchema).max(6),
  doNow: z.array(z.string().min(1).max(260)).min(1).max(5),
  doNot: z.array(z.string().min(1).max(260)).min(1).max(5),
  confidence: z.enum(["HIGH", "MEDIUM", "LOW"]),
  reasoningSummary: z.string().min(1).max(600),
});

export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;
export type AiOutput = z.infer<typeof AiOutputSchema>;
