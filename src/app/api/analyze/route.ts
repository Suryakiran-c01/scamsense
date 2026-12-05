import { NextRequest, NextResponse } from "next/server";
import { analyzeHybrid } from "@/lib/hybridAnalyzer";
import { checkRateLimit } from "@/lib/rateLimit";
import { AnalyzeRequestSchema } from "@/lib/schemas";

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(ip);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Too many checks in a short time. Please wait ${limit.retryAfterSeconds} seconds and try again.`,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(limit.retryAfterSeconds),
          },
        }
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request data. Please refresh and try again." },
        { status: 400 }
      );
    }

    const parsed = AnalyzeRequestSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue =
        parsed.error.issues[0]?.message ||
        "Please check your input and try again.";
      return NextResponse.json({ error: firstIssue }, { status: 400 });
    }

    const result = await analyzeHybrid({
      inputType: parsed.data.inputType,
      text: parsed.data.text ?? "",
      imageBase64: parsed.data.imageBase64,
      imageMimeType: parsed.data.imageMimeType,
    });

    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      {
        error:
          "Something went wrong while checking safely. Please try again in a moment.",
      },
      { status: 500 }
    );
  }
}
