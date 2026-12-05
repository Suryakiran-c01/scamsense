import { analyzeUrlsInInput } from "./urlAnalyzer";
import type {
  AnalysisResult,
  Confidence,
  InputType,
  RedFlag,
  UrlFinding,
  Verdict,
} from "./types";

interface RulePattern {
  id: string;
  category: string;
  points: number;
  regex: RegExp;
  explanation: string;
}

const RULE_PATTERNS: RulePattern[] = [
  // 1. Digital Arrest / Fake Police / CBI / ED / Customs
  {
    id: "digital-arrest",
    category: "Digital Arrest / Fake Police",
    points: 60,
    regex: /\bdigital\s*arrest\b/i,
    explanation:
      '"Digital arrest" does not exist in Indian law. Real police or courts never arrest people on video calls.',
  },
  {
    id: "fake-agency-threat",
    category: "Digital Arrest / Fake Police",
    points: 45,
    regex:
      /\b(?:cbi|enforcement\s*directorate|ed\b|ncb|narcotics|cyber\s*cell|supreme\s*court|mumbai\s*police|delhi\s*police|customs\s*officer|trai)\b[^.!\n]{0,90}\b(?:warrant|arrest|case|money\s*laundering|seized|drugs|illegal\s*parcel|frozen|disconnected|summon|fir)\b/i,
    explanation:
      "Claims a government agency or police has filed a case or seized a parcel to scare you into paying.",
  },
  {
    id: "agency-video-call",
    category: "Digital Arrest / Fake Police",
    points: 50,
    regex:
      /\b(?:skype|whatsapp\s*video|video\s*call|zoom\s*call)\b[^.!\n]{0,80}\b(?:police|cbi|officer|statement|interrogation|clearance|court|verify)\b/i,
    explanation:
      "Real Indian police and courts never conduct official questioning or demand money over WhatsApp or Skype video calls.",
  },
  {
    id: "supervision-transfer",
    category: "Digital Arrest / Fake Police",
    points: 55,
    regex:
      /\b(?:transfer|deposit|send)\b[^.!\n]{0,70}\b(?:rbi\s*account|supervision\s*account|secret\s*account|verification\s*fund|refundable\s*security|court\s*deposit)\b/i,
    explanation:
      "Real investigators and the RBI never ask you to transfer money into a 'verification' or 'supervision' account.",
  },

  // 2. KYC / Bank / PAN / SIM Block Scams
  {
    id: "kyc-expiry-threat",
    category: "KYC / Bank Account Fraud",
    points: 45,
    regex:
      /\b(?:kyc|e-?kyc|re-?kyc|pan\s*card|aadhaar)\b[^.!\n]{0,70}\b(?:expir(?:ed|ing)|suspend(?:ed)?|block(?:ed)?|deactivat(?:ed|e)|update\s*(?:now|immediately|today)|pending)\b/i,
    explanation:
      "Banks and telecom companies never ask you to update KYC by clicking a random SMS or WhatsApp link.",
  },
  {
    id: "account-block-urgency",
    category: "KYC / Bank Account Fraud",
    points: 35,
    regex:
      /\b(?:bank\s*account|netbanking|yono|debit\s*card|credit\s*card|sim\s*card|electricity)\b[^.!\n]{0,70}\b(?:will\s*be\s*(?:blocked|suspended|closed|disconnected)|stopped\s*today)\b/i,
    explanation:
      "Uses fear of sudden account or service disconnection to force you to click quickly without checking.",
  },

  // 3. OTP / PIN / CVV Request & Remote Access / APK
  {
    id: "otp-pin-request",
    category: "OTP / PIN / Banking Fraud",
    points: 65,
    regex:
      /(?<!\b(?:do\s+not|never|don'?t)\s+)\b(?:share|send|tell|give|forward|provide|enter|confirm)\b[^.!?\n]{0,45}\b(?:otp|pin|cvv|mpin|atm\s*pin|upi\s*pin|password)\b/i,
    explanation:
      "Asks you to share or enter an OTP, PIN, or CVV. Real banks and officials never ask for your OTP or PIN.",
  },
  {
    id: "apk-remote-app",
    category: "Malicious App / Remote Access",
    points: 60,
    regex:
      /(?:\.apk\b|\b(?:anydesk|teamviewer|quicksupport|rustdesk|airdroid|screen\s*share)\b|\bdownload\s+(?:this|the)\s+app\b[^.!\n]{0,40}\b(?:link|whatsapp|telegram)\b)/i,
    explanation:
      "Asks you to install an APK file or screen-sharing app (like AnyDesk), which lets scammers control your phone and empty your bank account.",
  },

  // 4. Courier / Parcel Fee Scams
  {
    id: "courier-parcel-scam",
    category: "Courier / Parcel Scam",
    points: 45,
    regex:
      /\b(?:fedex|dhl|india\s*post|bluedart|blue\s*dart|dtdc|delhivery|parcel|package|consignment)\b[^.!\n]{0,90}\b(?:customs\s*(?:duty|fee|clearance)|address\s*(?:incomplete|missing|incorrect)|redelivery\s*fee|held\s*at|pay\s*(?:rs|inr|₹)|seized)\b/i,
    explanation:
      "Fake parcel alerts claim a small redelivery or customs fee is needed to steal your card details or scare you.",
  },

  // 5. Work From Home / Task / Like-and-Earn / Job Fee Scams (split so flags stack)
  {
    id: "job-daily-earnings",
    category: "Job / Task Scam",
    points: 35,
    regex:
      /\b(?:earn\s*(?:rs|inr|₹)\.?\s*[\d,]+\s*(?:daily|per\s*day|weekly)|daily\s*income\s*(?:of\s*)?(?:rs|inr|₹)\.?\s*[\d,]+)\b/i,
    explanation:
      "Promises unusually high daily earnings for easy part-time work — a classic lure used in task scams.",
  },
  {
    id: "like-subscribe-tasks",
    category: "Job / Task Scam",
    points: 35,
    regex:
      /\b(?:like\s*and\s*earn|subscribe\s*and\s*earn|youtube\s*subscribe(?:\s+and\s+like\s+and\s+earn)?(?:\s+telegram\s+tasks?)?|telegram\s*tasks?|prepaid\s*tasks?|review\s*and\s*earn)\b/i,
    explanation:
      "Offers money for liking, subscribing, or completing Telegram tasks — scammers pay once to build trust, then trap you in prepaid deposits.",
  },
  {
    id: "job-registration-fee",
    category: "Job / Task Scam",
    points: 60,
    regex:
      /\b(?:pay\s+(?:a\s+)?(?:small\s+)?(?:rs|inr|₹)?\.?\s*[\d,]*\s*)?(?:registration\s*fee|joining\s*fee|activation\s*fee|security\s*deposit|processing\s*fee|laptop\s*deposit|training\s*fee)(?:\s+to\s+(?:activate|unlock|start|get|receive)[\s\S]{0,30})?/i,
    explanation:
      "Asks you to pay a registration, activation, or security fee to earn or receive a payout. Real employers never charge candidates to work.",
  },

  // 6. Investment / Trading / Guaranteed Returns (split so flags stack)
  {
    id: "investment-guaranteed",
    category: "Investment / Trading Scam",
    points: 55,
    regex:
      /\b(?:guaranteed\s*(?:returns?|profit)|100%\s*profit|double\s*(?:your\s*)?money|risk[\s-]*free\s*(?:returns?|profit|trading)|daily\s*(?:profit|payout)|200%\s*return)\b/i,
    explanation:
      "Promises guaranteed or risk-free high returns. Under SEBI rules, no real investment can guarantee fixed huge profits.",
  },
  {
    id: "investment-vip-group",
    category: "Investment / Trading Scam",
    points: 30,
    regex:
      /\b(?:vip\s*(?:trading|stock|crypto)\s*group|sebi[\s-]*expert|stock\s*tips\s*(?:group|channel))\b/i,
    explanation:
      "Pushes you into a private 'VIP trading' chat group, a common way fake stock/crypto apps steal deposits.",
  },

  // 7. UPI Collect-Request / QR Code Trick
  {
    id: "upi-collect-trick",
    category: "UPI / Payment Trap",
    points: 65,
    regex:
      /\b(?:enter\s*(?:your\s*)?(?:upi\s*)?pin\s*to\s*receive|scan\s*(?:the\s*)?qr\s*(?:code\s*)?to\s*receive|accept\s*(?:the\s*)?(?:collect|payment)\s*request\s*to\s*(?:get|receive)|approve\s*request\s*(?:to|for)\s*(?:refund|cashback|prize|money))\b/i,
    explanation:
      "You NEVER need to enter your UPI PIN or scan a QR code to RECEIVE money. Doing so sends money out of your account.",
  },

  // 8. Fake Relative / Voice Clone / Emergency Impersonation
  {
    id: "fake-relative-emergency",
    category: "Fake Relative / Impersonation",
    points: 60,
    regex:
      /\b(?:lost\s*my\s*phone|new\s*(?:whatsapp\s*)?number|phone\s*broken|stuck\s*at\s*(?:the\s*)?airport|met\s*with\s*an\s*accident|in\s*(?:the\s*)?hospital|police\s*caught\s*me)\b[\s\S]{0,160}\b(?:send\s*(?:money|cash|rs|inr|₹)|transfer|gpay|phonepe|paytm|upi|urgently)\b/i,
    explanation:
      "Pretends to be a relative or friend in sudden trouble from a new number, asking for urgent money without letting you verify.",
  },

  // 9. Secrecy & Extreme Urgency Pressure
  {
    id: "secrecy-pressure",
    category: "Secrecy & Pressure Tactic",
    points: 35,
    regex:
      /\b(?:don'?t\s*tell\s*(?:anyone|mom|dad|mother|father|parents|family)|do\s*not\s*tell\s*(?:anyone|mom|dad|mother|father|parents|family|your\s*(?:son|daughter|wife|husband))|keep\s*(?:this|it)\s*(?:secret|confidential)|stay\s*on\s*(?:the\s*)?(?:call|line)|do\s*not\s*(?:cut|disconnect)\s*(?:the\s*)?call)\b/i,
    explanation:
      "Tries to isolate you from family and keep you on the phone so nobody can warn you it is a scam.",
  },
  {
    id: "extreme-urgency",
    category: "Urgency Pressure",
    points: 20,
    regex:
      /\b(?:within\s*(?:1|2|24)\s*hours?|act\s*now|immediately\s*or|last\s*(?:warning|chance)|final\s*notice|urgent\s*action\s*required)\b/i,
    explanation:
      "Creates artificial panic and time pressure so you act fast before verifying.",
  },
];

const LEGIT_OTP_WARNING_REGEX =
  /\b(?:is\s+your\s+otp|one\s+time\s+password|otp\s+for)\b[\s\S]{0,220}\b(?:do\s+not\s+share|never\s+share|don'?t\s+share)\b/i;

const LEGIT_TXN_ALERT_REGEX =
  /\b(?:a\/c|account)\s*(?:no\.?|xx+\d+)\b[\s\S]{0,160}\b(?:debited|credited)\b/i;

function buildGuidance(scamType: string, verdict: Verdict): {
  doNow: string[];
  doNot: string[];
} {
  if (verdict === "LIKELY SAFE") {
    return {
      doNow: [
        "Read the message calmly — if this is an OTP or transaction you triggered yourself, you can use it.",
        "If you did NOT request this OTP or transaction, ignore it and contact your bank via the official number on the back of your card.",
        "Always check the website address carefully before entering any password or PIN.",
      ],
      doNot: [
        "Do NOT share this OTP, PIN, or password with anyone — not even someone claiming to be bank staff.",
        "Do NOT click unknown links if you were not expecting this message.",
        "Do NOT forward sensitive banking messages to strangers.",
      ],
    };
  }

  if (scamType.includes("Digital Arrest")) {
    return {
      doNow: [
        "Hang up the call or close the video chat immediately — 'digital arrest' does not exist.",
        "Block the caller's number and take a screenshot for evidence.",
        "Report this call at cybercrime.gov.in or on Sanchar Saathi Chakshu, or call 1930 if worried.",
      ],
      doNot: [
        "Do NOT transfer any money to any 'RBI', 'court', or 'verification' account.",
        "Do NOT stay on the call or follow instructions to hide this from your family.",
        "Do NOT share your Aadhaar, PAN, bank balance, or video of your ID.",
      ],
    };
  }

  if (scamType.includes("Fake Relative")) {
    return {
      doNow: [
        "Stop and call your relative directly on their OLD saved phone number before sending a single rupee.",
        "If they don't pick up, call another close family member to confirm where they actually are.",
        "Ask a personal question only the real person would know.",
      ],
      doNot: [
        "Do NOT send money to a new phone number or stranger's UPI ID in a panic.",
        "Do NOT trust a voice clip alone — AI can clone voices from short social media videos.",
        "Do NOT keep it a secret if someone asks you not to tell other relatives.",
      ],
    };
  }

  if (scamType.includes("Malicious App")) {
    return {
      doNow: [
        "Delete the message immediately and do NOT tap the file or app link.",
        "If you already installed an unknown app or AnyDesk, turn off Mobile Data / Wi-Fi right now and uninstall it.",
        "Call 1930 and your bank immediately if you granted screen-share permissions.",
      ],
      doNot: [
        "Do NOT install any '.apk' file sent on WhatsApp, SMS, or Telegram.",
        "Do NOT share screen-mirroring codes (like AnyDesk or TeamViewer numbers).",
        "Do NOT open your banking or UPI apps while a stranger is on screen-share.",
      ],
    };
  }

  return {
    doNow: [
      "Stop and do not reply, click the link, or send any money.",
      "Verify independently by opening your official bank/courier app or calling the number on the back of your card.",
      "Report the suspicious message or number on Sanchar Saathi Chakshu or call 1930.",
    ],
    doNot: [
      "Do NOT share your OTP, UPI PIN, ATM PIN, CVV, or bank password.",
      "Do NOT enter your UPI PIN or scan a QR code to 'receive' money.",
      "Do NOT install unknown apps or pay any small 'verification' or 'customs' fee.",
    ],
  };
}

/**
 * Deterministic, offline-capable rule engine for Indian scams.
 */
export function runRuleEngine(inputType: InputType, rawText: string): AnalysisResult {
  const text = (rawText ?? "").trim();
  const redFlags: RedFlag[] = [];
  let score = 0;
  const categoryScores = new Map<string, number>();

  // 1. Check URLs statically (never fetched)
  const urlFindings: UrlFinding[] = analyzeUrlsInInput(text, inputType === "url");
  for (const uf of urlFindings) {
    if (uf.riskPoints > 0) {
      score += uf.riskPoints;
      categoryScores.set(
        "Phishing / Fake Link",
        (categoryScores.get("Phishing / Fake Link") ?? 0) + uf.riskPoints
      );
      redFlags.push({
        quote: uf.url,
        explanation: uf.reasons[0] ?? "This link has suspicious signs.",
      });
    }
  }

  // 2. Check text scam patterns
  for (const rule of RULE_PATTERNS) {
    const match = text.match(rule.regex);
    if (match && match[0]) {
      // Avoid double-counting OTP rule when message explicitly warns user NOT to share OTP
      if (
        rule.id === "otp-pin-request" &&
        LEGIT_OTP_WARNING_REGEX.test(text) &&
        !/\bsend\s+otp\s+to\b|\bshare\s+(?:your\s+)?otp\s+with\s+me\b/i.test(text)
      ) {
        continue;
      }
      score += rule.points;
      categoryScores.set(
        rule.category,
        (categoryScores.get(rule.category) ?? 0) + rule.points
      );
      redFlags.push({
        quote: match[0].trim().slice(0, 140),
        explanation: rule.explanation,
      });
    }
  }

  // Special handling if screenshot has no text in quick-check offline mode
  if (inputType === "screenshot" && text.length === 0) {
    return {
      verdict: "SUSPICIOUS",
      riskScore: null,
      scamType: "Screenshot Needs Text or AI",
      redFlags: [],
      ...buildGuidance("Suspicious", "SUSPICIOUS"),
      confidence: "LOW",
      uncertaintyNote:
        "We could not read your screenshot in quick check mode. Please type or paste the message text below, or verify directly through your official app.",
      reasoningSummary:
        "We could not read your screenshot in quick check mode. Please type or paste the message text below.",
      mode: "offline",
      offlineNotice:
        "We could not read your screenshot in quick check mode. Please type or paste the message text below.",
      screenshotUnreadableOffline: true,
      checkedAt: new Date().toISOString(),
    };
  }

  // Stack bonus when multiple red flags or multiple scam categories appear together
  if (redFlags.length >= 2) {
    score += (redFlags.length - 1) * 10;
  }
  if (categoryScores.size >= 2) {
    score += 15;
  }

  // 3. Recognize legitimate bank OTP / transaction alerts (when no scam cues or bad links exist)
  const hasBadLinks = urlFindings.some((u) => u.riskPoints > 0);
  const isLegitOtpSms =
    LEGIT_OTP_WARNING_REGEX.test(text) && !hasBadLinks && score < 30;
  const isLegitTxnSms =
    LEGIT_TXN_ALERT_REGEX.test(text) && !hasBadLinks && score < 30;

  if (isLegitOtpSms || isLegitTxnSms) {
    score = Math.min(score, 10);
  }

  // Clamp score 0-100
  const riskScore = Math.max(0, Math.min(100, Math.round(score)));

  // Pick top scamType
  let scamType = "Legitimate / Safe";
  if (categoryScores.size > 0) {
    const sorted = Array.from(categoryScores.entries()).sort((a, b) => b[1] - a[1]);
    scamType = sorted[0][0];
  } else if (riskScore >= 25) {
    scamType = "Suspicious Pattern";
  }

  // Determine verdict
  let verdict: Verdict = "LIKELY SAFE";
  if (riskScore >= 60) {
    verdict = "SCAM";
  } else if (riskScore >= 25) {
    verdict = "SUSPICIOUS";
  }

  // Official domain positive note
  const officialUrl = urlFindings.find((u) => u.isOfficialMatch && u.riskPoints === 0);
  if (verdict === "LIKELY SAFE" && redFlags.length === 0 && officialUrl) {
    redFlags.push({
      quote: officialUrl.url,
      explanation: `Matches an official ${officialUrl.matchedBrand ?? "trusted"} web address.`,
    });
  } else if (verdict === "LIKELY SAFE" && redFlags.length === 0 && isLegitOtpSms) {
    redFlags.push({
      quote: "Do not share OTP",
      explanation:
        "This looks like a standard bank alert that explicitly reminds you NOT to share your OTP.",
    });
  }

  let confidence: Confidence = "MEDIUM";
  if (riskScore >= 70 || (verdict === "LIKELY SAFE" && (isLegitOtpSms || Boolean(officialUrl)))) {
    confidence = "HIGH";
  } else if (riskScore >= 25 && riskScore < 50) {
    confidence = "LOW";
  }

  const guidance = buildGuidance(scamType, verdict);

  const uncertaintyNote =
    verdict === "SCAM"
      ? "Strong scam warning signs were found. Still, if you want to be 100% certain, call the official number printed on the back of your bank card or government portal."
      : verdict === "SUSPICIOUS"
        ? "We cannot be 100% sure from this alone, so treat it carefully and verify directly through the official app or helpline."
        : "No common scam tricks were detected here, but scammers invent new messages every day. Always verify before paying or sharing personal info.";

  const reasoningSummary =
    verdict === "SCAM"
      ? `Detected clear warning signs of ${scamType} (${redFlags.length} red flag${redFlags.length === 1 ? "" : "s"} found).`
      : verdict === "SUSPICIOUS"
        ? `Found ${redFlags.length} warning sign${redFlags.length === 1 ? "" : "s"} that need careful verification before you act.`
        : "No common Indian scam patterns or risky links were detected in this check.";

  return {
    verdict,
    riskScore,
    scamType,
    redFlags: redFlags.slice(0, 5),
    doNow: guidance.doNow,
    doNot: guidance.doNot,
    confidence,
    uncertaintyNote,
    reasoningSummary,
    mode: "offline",
    urlFindings: urlFindings.length > 0 ? urlFindings : undefined,
    checkedAt: new Date().toISOString(),
  };
}
