import type { UrlFinding } from "./types";

interface BrandDefinition {
  brand: string;
  keywords: string[];
  officialDomains: string[];
}

const INDIAN_BRANDS: BrandDefinition[] = [
  {
    brand: "SBI (State Bank of India)",
    keywords: ["sbi", "onlinesbi", "yono", "statebank"],
    officialDomains: ["sbi.co.in", "onlinesbi.sbi", "sbi.bank.in", "yonosbi.com"],
  },
  {
    brand: "HDFC Bank",
    keywords: ["hdfc", "hdfcbank"],
    officialDomains: ["hdfcbank.com", "hdfcbank.net.in"],
  },
  {
    brand: "ICICI Bank",
    keywords: ["icici", "icicibank"],
    officialDomains: ["icicibank.com"],
  },
  {
    brand: "Axis Bank",
    keywords: ["axisbank", "axis"],
    officialDomains: ["axisbank.com"],
  },
  {
    brand: "Kotak Mahindra Bank",
    keywords: ["kotak", "kotakbank"],
    officialDomains: ["kotak.com", "kotakbank.com"],
  },
  {
    brand: "Punjab National Bank (PNB)",
    keywords: ["pnb", "pnbindia"],
    officialDomains: ["pnbindia.in", "netpnb.com"],
  },
  {
    brand: "Paytm",
    keywords: ["paytm"],
    officialDomains: ["paytm.com", "paytmbank.com"],
  },
  {
    brand: "PhonePe",
    keywords: ["phonepe"],
    officialDomains: ["phonepe.com"],
  },
  {
    brand: "NPCI / BHIM UPI",
    keywords: ["npci", "bhimupi"],
    officialDomains: ["npci.org.in", "bhimupi.org.in"],
  },
  {
    brand: "India Post",
    keywords: ["indiapost"],
    officialDomains: ["indiapost.gov.in"],
  },
  {
    brand: "IRCTC",
    keywords: ["irctc"],
    officialDomains: ["irctc.co.in"],
  },
  {
    brand: "UIDAI / Aadhaar",
    keywords: ["uidai", "aadhaar", "aadhar"],
    officialDomains: ["uidai.gov.in"],
  },
  {
    brand: "Income Tax India",
    keywords: ["incometax"],
    officialDomains: ["incometax.gov.in", "incometaxindia.gov.in"],
  },
  {
    brand: "Parivahan / e-Challan",
    keywords: ["parivahan", "echallan"],
    officialDomains: ["parivahan.gov.in"],
  },
  {
    brand: "EPFO",
    keywords: ["epfindia", "epfo"],
    officialDomains: ["epfindia.gov.in"],
  },
  {
    brand: "Cybercrime Portal",
    keywords: ["cybercrime"],
    officialDomains: ["cybercrime.gov.in"],
  },
  {
    brand: "Sanchar Saathi",
    keywords: ["sancharsaathi"],
    officialDomains: ["sancharsaathi.gov.in"],
  },
  {
    brand: "Reserve Bank of India (RBI)",
    keywords: ["rbi"],
    officialDomains: ["rbi.org.in"],
  },
  {
    brand: "FedEx",
    keywords: ["fedex"],
    officialDomains: ["fedex.com"],
  },
  {
    brand: "DHL",
    keywords: ["dhl"],
    officialDomains: ["dhl.com", "dhl.co.in"],
  },
  {
    brand: "Blue Dart",
    keywords: ["bluedart"],
    officialDomains: ["bluedart.com"],
  },
  {
    brand: "Delhivery",
    keywords: ["delhivery"],
    officialDomains: ["delhivery.com"],
  },
  {
    brand: "Amazon India",
    keywords: ["amazon"],
    officialDomains: ["amazon.in", "amazon.com"],
  },
  {
    brand: "Flipkart",
    keywords: ["flipkart"],
    officialDomains: ["flipkart.com"],
  },
];

const SHORTENER_DOMAINS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "rb.gy",
  "cutt.ly",
  "is.gd",
  "ow.ly",
  "shorturl.at",
  "rebrand.ly",
  "goo.gl",
  "tiny.cc",
  "v.gd",
  "short.io",
  "t.ly",
  "bit.do",
]);

const SUSPICIOUS_TLDS = new Set([
  "xyz",
  "top",
  "click",
  "buzz",
  "club",
  "tk",
  "ml",
  "ga",
  "cf",
  "gq",
  "work",
  "icu",
  "vip",
  "cfd",
  "sbs",
  "loan",
  "win",
]);

const DECEPTIVE_PATH_WORDS = [
  "kyc",
  "verify",
  "update",
  "login",
  "signin",
  "reward",
  "claim",
  "refund",
  "prize",
  "block",
  "suspend",
  "pan",
  "aadhaar",
  "customs",
  "clearance",
  "parcel",
  "apk",
];

function normalizeLookalike(value: string): string {
  return value
    .toLowerCase()
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/3/g, "e")
    .replace(/5/g, "s")
    .replace(/vv/g, "w")
    .replace(/rn/g, "m");
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0)
  );
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

function isDomainOrSubdomain(hostname: string, official: string): boolean {
  return hostname === official || hostname.endsWith(`.${official}`);
}

function isIpv4Host(hostname: string): boolean {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname);
}

/**
 * Extracts URLs and domain-like links from free-form text without ever fetching them.
 */
export function extractUrlsFromText(text: string): string[] {
  if (!text) return [];
  const candidates = new Set<string>();

  // Explicit http(s) or www links
  const explicitRegex = /(?:https?:\/\/|www\.)[^\s<>"')\]\}]+/gi;
  for (const match of text.matchAll(explicitRegex)) {
    candidates.add(match[0].replace(/[.,!?;:]+$/, ""));
  }

  // Bare domain tokens like sbi-kyc.xyz/login or bit.ly/3xyz
  const bareDomainRegex =
    /\b([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:com|in|co\.in|org\.in|gov\.in|org|net|xyz|top|click|buzz|club|tk|ml|ga|cf|gq|work|icu|vip|cfd|sbs|online|site|ly|gy|gd|io|me|cc)(?:\/[^\s<>"')\]\}]*)?)\b/gi;
  for (const match of text.matchAll(bareDomainRegex)) {
    const cleaned = match[1].replace(/[.,!?;:]+$/, "");
    // Avoid duplicating something already captured inside an explicit URL
    const alreadyCaptured = Array.from(candidates).some((existing) =>
      existing.toLowerCase().includes(cleaned.toLowerCase())
    );
    if (!alreadyCaptured) {
      candidates.add(cleaned);
    }
  }

  return Array.from(candidates);
}

/**
 * Performs static, offline analysis of a single URL string. Never performs network I/O.
 */
export function analyzeUrl(rawUrl: string): UrlFinding {
  const trimmed = rawUrl.trim().replace(/[.,!?;:]+$/, "");
  const reasons: string[] = [];
  let riskPoints = 0;

  let parsed: URL | null = null;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `http://${trimmed}`;
    parsed = new URL(withProtocol);
  } catch {
    return {
      url: trimmed,
      hostname: trimmed,
      isOfficialMatch: false,
      riskPoints: 35,
      reasons: ["This link is formatted strangely and could not be parsed safely."],
    };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const fullLower = `${hostname}${parsed.pathname}${parsed.search}`.toLowerCase();

  // Check official Indian brand allowlist
  let isOfficialMatch = false;
  let matchedBrand: string | undefined;
  for (const brand of INDIAN_BRANDS) {
    if (brand.officialDomains.some((dom) => isDomainOrSubdomain(hostname, dom))) {
      isOfficialMatch = true;
      matchedBrand = brand.brand;
      break;
    }
  }

  // 1. Credential '@' trick (e.g. https://sbi.co.in@evil.xyz)
  if (parsed.username || parsed.password || trimmed.includes("@")) {
    riskPoints += 50;
    reasons.push(
      "Uses an '@' symbol inside the web address to hide the real destination website."
    );
    isOfficialMatch = false;
  }

  // 2. APK / executable app download
  if (/\.apk(\b|$|\?)/i.test(parsed.pathname + parsed.search)) {
    riskPoints += 55;
    reasons.push(
      "Points directly to an Android app file (.apk) outside the official Google Play Store."
    );
  }

  // 3. IP address instead of domain name
  if (isIpv4Host(hostname)) {
    riskPoints += 45;
    reasons.push(
      "Uses a raw numeric IP address instead of a real company website name."
    );
  }

  // 4. Punycode / IDN homograph attack
  if (hostname.includes("xn--") || /[^\x00-\x7F]/.test(trimmed)) {
    riskPoints += 45;
    reasons.push(
      "Uses special disguised characters (punycode) to mimic a trusted website name."
    );
  }

  // 5. URL shorteners
  if (SHORTENER_DOMAINS.has(hostname)) {
    riskPoints += 30;
    reasons.push(
      `Uses a link shortener (${hostname}) that hides where the link actually goes.`
    );
  }

  // 6. Suspicious TLDs (.xyz, .top, .click, etc.)
  const tld = hostname.split(".").pop() ?? "";
  if (SUSPICIOUS_TLDS.has(tld)) {
    riskPoints += 30;
    reasons.push(
      `Ends in ".${tld}", a cheap web ending commonly abused in scam links.`
    );
  }

  // 7. Brand lookalike / impersonation detection (when NOT an official match)
  if (!isOfficialMatch) {
    const normalizedHost = normalizeLookalike(hostname);
    const domainRoot = hostname.split(".")[0] ?? hostname;

    for (const brand of INDIAN_BRANDS) {
      const keywordHit = brand.keywords.some(
        (kw) =>
          kw.length >= 3 &&
          (hostname.includes(kw) || normalizedHost.includes(kw))
      );

      let typoHit = false;
      for (const official of brand.officialDomains) {
        const officialRoot = official.replace(/^www\./, "").split(".")[0] ?? "";
        if (officialRoot.length >= 4 && domainRoot.length >= 4) {
          const dist = levenshtein(domainRoot, officialRoot);
          if (dist > 0 && dist <= 2) {
            typoHit = true;
            break;
          }
        }
      }

      if (keywordHit || typoHit) {
        matchedBrand = brand.brand;
        riskPoints += 50;
        reasons.push(
          `Looks like a fake or lookalike website pretending to be ${brand.brand} (official sites are ${brand.officialDomains.join(", ")}).`
        );
        break;
      }
    }
  }

  // 8. Deceptive keywords in domain/path when NOT an official domain
  if (!isOfficialMatch) {
    const hitWords = DECEPTIVE_PATH_WORDS.filter((w) => fullLower.includes(w));
    if (hitWords.length > 0) {
      riskPoints += Math.min(25, hitWords.length * 10);
      reasons.push(
        `Contains high-risk action words in the link (${hitWords.slice(0, 3).join(", ")}).`
      );
    }

    // Many hyphens or subdomains in domain name
    const hyphenCount = (hostname.match(/-/g) ?? []).length;
    if (hyphenCount >= 2) {
      riskPoints += 15;
      reasons.push("Has multiple hyphens in the website name, a common phishing trick.");
    }
  }

  // 9. Explicit insecure HTTP with sensitive cues
  if (/^http:\/\//i.test(trimmed) && !isOfficialMatch) {
    riskPoints += 10;
    reasons.push("Uses an unencrypted 'http://' link rather than secure 'https://'.");
  }

  return {
    url: trimmed,
    hostname,
    isOfficialMatch,
    matchedBrand,
    riskPoints: Math.min(100, riskPoints),
    reasons,
  };
}

/**
 * Analyzes all URLs found inside a text block or single URL input.
 */
export function analyzeUrlsInInput(text: string, isDirectUrl: boolean): UrlFinding[] {
  const urls = isDirectUrl ? [text.trim()] : extractUrlsFromText(text);
  const unique = Array.from(new Set(urls.filter(Boolean)));
  return unique.map(analyzeUrl);
}
