import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { GET as getHealth } from "../health/route";
import { POST as postAnalyze } from "../analyze/route";
import { cleanEnvVar } from "@/lib/env";
import { DEMO_SAMPLES } from "@/lib/samples";

function makeJsonRequest(body: unknown, ip = "127.0.0.1"): NextRequest {
  return new NextRequest("http://localhost:3000/api/analyze", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify(body),
  });
}

describe("API routes", () => {
  it("cleanEnvVar trims whitespace and strips accidental quotes", () => {
    expect(cleanEnvVar('  "gemini-2.5-flash"  ')).toBe("gemini-2.5-flash");
    expect(cleanEnvVar(" 'AIzaTestKey' ")).toBe("AIzaTestKey");
    expect(cleanEnvVar(undefined)).toBe("");
  });

  it("GET /api/health returns only ok, aiConfigured, and model without secrets", async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(typeof data.aiConfigured).toBe("boolean");
    expect(data.model).toBeTruthy();
    expect(Object.keys(data).sort()).toEqual(["aiConfigured", "model", "ok"]);
  });

  it("POST /api/analyze rejects empty text with 400", async () => {
    const req = makeJsonRequest({ inputType: "message", text: "  " });
    const res = await postAnalyze(req);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toBeTruthy();
  });

  it("POST /api/analyze rejects text over 5000 chars with 400", async () => {
    const req = makeJsonRequest({
      inputType: "message",
      text: "a".repeat(5001),
    });
    const res = await postAnalyze(req);
    expect(res.status).toBe(400);
  });

  it("POST /api/analyze handles all 7 demo samples accurately", async () => {
    for (const sample of DEMO_SAMPLES) {
      const req = makeJsonRequest(
        {
          inputType: sample.inputType,
          text: sample.text,
        },
        `10.0.0.${DEMO_SAMPLES.indexOf(sample) + 1}`
      );
      const res = await postAnalyze(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      if (sample.isSafeExample) {
        expect(data.verdict).toBe("LIKELY SAFE");
        expect(data.riskScore).toBeLessThan(25);
      } else {
        expect(data.verdict).toBe("SCAM");
        expect(data.riskScore).toBeGreaterThanOrEqual(60);
      }
      expect(Array.isArray(data.doNow)).toBe(true);
      expect(data.doNow.length).toBeGreaterThanOrEqual(3);
      expect(Array.isArray(data.doNot)).toBe(true);
      expect(data.doNot.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("POST /api/analyze handles screenshot offline fallback without developer wording or fake score", async () => {
    const tinyPngBase64 =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
    const req = makeJsonRequest({
      inputType: "screenshot",
      text: "",
      imageBase64: tinyPngBase64,
      imageMimeType: "image/png",
    });
    const res = await postAnalyze(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(["SCAM", "SUSPICIOUS", "LIKELY SAFE"]).toContain(data.verdict);
    expect(JSON.stringify(data)).not.toContain("Gemini API key is not configured");
    if (data.mode === "offline") {
      expect(data.riskScore).toBeNull();
      expect(data.screenshotUnreadableOffline).toBe(true);
      expect(data.offlineNotice).toContain(
        "We could not read your screenshot in quick check mode"
      );
    }
  });
});
