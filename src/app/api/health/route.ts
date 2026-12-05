import { NextResponse } from "next/server";
import { getGeminiConfig } from "@/lib/env";

export async function GET() {
  const { apiKey, model } = getGeminiConfig();

  return NextResponse.json(
    {
      ok: true,
      aiConfigured: Boolean(apiKey),
      model,
    },
    { status: 200 }
  );
}
