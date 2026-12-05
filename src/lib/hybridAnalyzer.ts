import { analyzeWithGemini } from "./gemini";
import { sanitizeOutputText } from "./privacy";
import { runRuleEngine } from "./ruleEngine";
import type { AnalysisResult, InputType, RedFlag, Verdict } from "./types";

function verdictFromScore(score: number): Verdict {
  if (score >= 60) return "SCAM";
  if (score >= 25) return "SUSPICIOUS";
  return "LIKELY SAFE";
}

function deduplicateRedFlags(flags: RedFlag[]): RedFlag[] {
  const seen = new Set<string>();
  const out: RedFlag[] = [];
  for (const flag of flags) {
    const key = flag.quote.toLowerCase().slice(0, 40);
    if (!seen.has(key)) {
      seen.add(key);
      out.push(flag);
    }
  }
  return out.slice(0, 5);
}

/**
 * Runs both the instant offline rule engine and Gemini AI (when available),
 * then merges them safely so the app never crashes or under-reports known scams.
 */
export async function analyzeHybrid(params: {
  inputType: InputType;
  text: string;
  imageBase64?: string;
  imageMimeType?: string;
}): Promise<AnalysisResult> {
  const ruleResult = runRuleEngine(params.inputType, params.text);
  const aiAttempt = await analyzeWithGemini({
    inputType: params.inputType,
    text: params.text,
    imageBase64: params.imageBase64,
    imageMimeType: params.imageMimeType,
    urlFindings: ruleResult.urlFindings ?? [],
  });

  if (!aiAttempt.ok) {
    if (ruleResult.screenshotUnreadableOffline) {
      return ruleResult;
    }
    return {
      ...ruleResult,
      mode: "offline",
      offlineNotice: aiAttempt.reason,
    };
  }

  const ai = aiAttempt.data;
  const ruleScore = ruleResult.riskScore ?? 0;

  // For screenshots with little/no user text, AI vision carries the analysis
  if (params.inputType === "screenshot" && params.text.trim().length < 5) {
    const finalScore = Math.max(
      ai.riskScore,
      ruleResult.urlFindings?.length ? ruleScore : 0
    );
    const verdict =
      ai.verdict === "SCAM" || finalScore >= 60
        ? "SCAM"
        : verdictFromScore(finalScore);
    return {
      verdict,
      riskScore: finalScore,
      scamType: ai.scamType,
      redFlags: ai.redFlags.slice(0, 5),
      doNow: ai.doNow.slice(0, 3),
      doNot: ai.doNot.slice(0, 4),
      confidence: ai.confidence,
      uncertaintyNote:
        verdict === "LIKELY SAFE"
          ? "No scam signs were seen in this screenshot, but always confirm using your bank or service's official app."
          : "We cannot be 100% sure from one screenshot alone — verify directly through the official app or helpline before paying or replying.",
      reasoningSummary: ai.reasoningSummary,
      mode: "hybrid",
      urlFindings: ruleResult.urlFindings,
      checkedAt: new Date().toISOString(),
    };
  }

  // Merge rule layer + AI layer for text / URL / caller inputs:
  // If deterministic Indian scam rules triggered a high score (>= 60), never let AI downgrade below SCAM.
  let mergedScore = Math.round(ai.riskScore * 0.6 + ruleScore * 0.4);
  if (ruleScore >= 60) {
    mergedScore = Math.max(mergedScore, ruleScore);
  } else if (ai.riskScore >= 65) {
    mergedScore = Math.max(mergedScore, ai.riskScore);
  }

  // Preserve safe transactional OTP messages when rules explicitly see a safe OTP and AI agrees
  if (ruleScore <= 10 && ai.verdict === "LIKELY SAFE") {
    mergedScore = Math.min(mergedScore, 15);
  }

  const finalScore = Math.max(0, Math.min(100, mergedScore));
  const finalVerdict = verdictFromScore(finalScore);

  const mergedFlags = deduplicateRedFlags([
    ...ruleResult.redFlags,
    ...ai.redFlags,
  ]);

  const scamType =
    finalVerdict === "LIKELY SAFE"
      ? "Legitimate / Safe"
      : ruleScore >= 60
        ? ruleResult.scamType
        : ai.scamType;

  const doNow = (ai.doNow.length >= 3 ? ai.doNow : ruleResult.doNow).slice(0, 3);
  const doNot = (ai.doNot.length >= 3 ? ai.doNot : ruleResult.doNot).slice(0, 4);

  return {
    verdict: finalVerdict,
    riskScore: finalScore,
    scamType: sanitizeOutputText(scamType),
    redFlags: mergedFlags,
    doNow,
    doNot,
    confidence: ai.confidence,
    uncertaintyNote:
      finalVerdict === "SCAM"
        ? "Strong scam warning signs were found. Always double-check via the official app or the customer-care number on your bank card."
        : finalVerdict === "SUSPICIOUS"
          ? "We cannot be 100% sure from this alone, so pause and verify directly with the official organization."
          : "This looks safe based on our checks, though scammers constantly change tactics — never share OTPs or PINs.",
    reasoningSummary: ai.reasoningSummary,
    mode: "hybrid",
    urlFindings: ruleResult.urlFindings,
    checkedAt: new Date().toISOString(),
  };
}
