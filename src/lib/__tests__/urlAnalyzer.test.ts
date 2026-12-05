import { describe, expect, it } from "vitest";
import { analyzeUrl, extractUrlsFromText } from "../urlAnalyzer";
import { maskSensitiveData } from "../privacy";

describe("urlAnalyzer", () => {
  it("flags SBI lookalike on .xyz TLD", () => {
    const res = analyzeUrl("https://sbi-kyc-update.xyz/login");
    expect(res.isOfficialMatch).toBe(false);
    expect(res.matchedBrand).toContain("SBI");
    expect(res.riskPoints).toBeGreaterThanOrEqual(70);
  });

  it("flags HDFC typosquatting domain", () => {
    const res = analyzeUrl("http://hdfcbnk-verify.com/kyc");
    expect(res.isOfficialMatch).toBe(false);
    expect(res.riskPoints).toBeGreaterThanOrEqual(50);
  });

  it("flags shortened URLs", () => {
    const res = analyzeUrl("https://bit.ly/3xY9zAb");
    expect(res.riskPoints).toBeGreaterThanOrEqual(30);
    expect(res.reasons.some((r) => r.toLowerCase().includes("shortener"))).toBe(true);
  });

  it("flags .apk download links", () => {
    const res = analyzeUrl("https://indiapost-track.top/download/IndiaPost_Update.apk");
    expect(res.riskPoints).toBeGreaterThanOrEqual(80);
    expect(res.reasons.some((r) => r.includes(".apk"))).toBe(true);
  });

  it("flags punycode homograph URLs", () => {
    const res = analyzeUrl("https://xn--sbi-9ta.com/login");
    expect(res.riskPoints).toBeGreaterThanOrEqual(45);
    expect(res.reasons.some((r) => r.toLowerCase().includes("punycode"))).toBe(true);
  });

  it("flags @ credential obfuscation trick", () => {
    const res = analyzeUrl("https://sbi.co.in@evil-phish.top/verify");
    expect(res.isOfficialMatch).toBe(false);
    expect(res.riskPoints).toBeGreaterThanOrEqual(50);
  });

  it("flags raw IPv4 address URLs", () => {
    const res = analyzeUrl("http://103.21.44.12/kyc");
    expect(res.riskPoints).toBeGreaterThanOrEqual(45);
  });

  it("recognizes official Indian bank and government domains as safe", () => {
    const sbi = analyzeUrl("https://www.sbi.co.in");
    expect(sbi.isOfficialMatch).toBe(true);
    expect(sbi.riskPoints).toBe(0);

    const cyber = analyzeUrl("https://cybercrime.gov.in");
    expect(cyber.isOfficialMatch).toBe(true);
    expect(cyber.riskPoints).toBe(0);

    const irctc = analyzeUrl("https://www.irctc.co.in/nget/train-search");
    expect(irctc.isOfficialMatch).toBe(true);
    expect(irctc.riskPoints).toBe(0);
  });

  it("extracts bare and full URLs from SMS text", () => {
    const urls = extractUrlsFromText(
      "Dear user update KYC at bit.ly/sbi-kyc or https://hdfc-alert.top/pan immediately."
    );
    expect(urls).toContain("bit.ly/sbi-kyc");
    expect(urls).toContain("https://hdfc-alert.top/pan");
  });
});

describe("maskSensitiveData", () => {
  it("masks Indian mobile numbers, Aadhaar-like numbers, and card numbers", () => {
    const raw =
      "Call +91 98765 43210 or 9811122233. My Aadhaar is 1234 5678 9012 and card is 4111 2222 3333 4444. Helpline 1930.";
    const masked = maskSensitiveData(raw);
    expect(masked).not.toContain("98765");
    expect(masked).not.toContain("9811122233");
    expect(masked).not.toContain("1234 5678 9012");
    expect(masked).not.toContain("4111 2222 3333 4444");
    expect(masked).toContain("[PHONE_MASKED]");
    expect(masked).toContain("[AADHAAR_MASKED]");
    expect(masked).toContain("[CARD_MASKED]");
    expect(masked).toContain("1930");
  });
});
