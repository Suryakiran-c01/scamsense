export type InputType = "message" | "screenshot" | "url" | "caller";

export type Verdict = "SCAM" | "SUSPICIOUS" | "LIKELY SAFE";

export type Confidence = "HIGH" | "MEDIUM" | "LOW";

export interface RedFlag {
  quote: string;
  explanation: string;
}

export interface UrlFinding {
  url: string;
  hostname: string;
  isOfficialMatch: boolean;
  matchedBrand?: string;
  riskPoints: number;
  reasons: string[];
}

export interface AnalysisResult {
  verdict: Verdict;
  riskScore: number | null;
  scamType: string;
  redFlags: RedFlag[];
  doNow: string[];
  doNot: string[];
  confidence: Confidence;
  uncertaintyNote: string;
  reasoningSummary: string;
  mode: "hybrid" | "offline";
  offlineNotice?: string;
  screenshotUnreadableOffline?: boolean;
  urlFindings?: UrlFinding[];
  checkedAt: string;
}

export interface HistoryItem {
  id: string;
  inputType: InputType;
  snippet: string;
  verdict: Verdict;
  riskScore: number;
  scamType: string;
  checkedAt: string;
}

export interface DemoSample {
  id: string;
  label: string;
  inputType: InputType;
  text: string;
  badge: string;
  isSafeExample?: boolean;
}
