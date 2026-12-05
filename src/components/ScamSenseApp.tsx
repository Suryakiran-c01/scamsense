"use client";

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  BarChart3,
  BookOpenCheck,
  Briefcase,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  HelpCircle,
  Image as ImageIcon,
  Landmark,
  Link2,
  Loader2,
  Lock,
  MessageSquareText,
  Mic,
  MicOff,
  Moon,
  Package,
  PhoneCall,
  PhoneIncoming,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  TrendingUp,
  Upload,
  UserCheck,
  Video,
  X,
} from "lucide-react";
import { maskSensitiveData } from "@/lib/privacy";
import { DEMO_SAMPLES } from "@/lib/samples";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_BYTES,
  MAX_TEXT_LENGTH,
} from "@/lib/schemas";
import type {
  AnalysisResult,
  DemoSample,
  HistoryItem,
  InputType,
  Verdict,
} from "@/lib/types";
import { EmergencyModal } from "./EmergencyModal";
import { ResultCard } from "./ResultCard";
import { ScamQuiz } from "./ScamQuiz";

const HISTORY_STORAGE_KEY = "scamsense_history_v1";
const THEME_STORAGE_KEY = "scamsense_theme_v1";
const EMPTY_HISTORY: HistoryItem[] = [];

let cachedHistoryRaw: string | null = null;
let cachedHistoryParsed: HistoryItem[] = EMPTY_HISTORY;
const historyListeners = new Set<() => void>();

function subscribeHistory(callback: () => void): () => void {
  historyListeners.add(callback);
  return () => historyListeners.delete(callback);
}

function getHistorySnapshot(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (raw === cachedHistoryRaw) return cachedHistoryParsed;
    cachedHistoryRaw = raw;
    if (!raw) {
      cachedHistoryParsed = EMPTY_HISTORY;
      return cachedHistoryParsed;
    }
    const parsed = JSON.parse(raw) as HistoryItem[];
    cachedHistoryParsed = Array.isArray(parsed) ? parsed.slice(0, 20) : EMPTY_HISTORY;
    return cachedHistoryParsed;
  } catch {
    return EMPTY_HISTORY;
  }
}

function getServerHistorySnapshot(): HistoryItem[] {
  return EMPTY_HISTORY;
}

function writeHistoryStorage(items: HistoryItem[]) {
  try {
    const next = items.slice(0, 20);
    const serialized = JSON.stringify(next);
    localStorage.setItem(HISTORY_STORAGE_KEY, serialized);
    cachedHistoryRaw = serialized;
    cachedHistoryParsed = next;
  } catch {
    // Ignore storage errors
  }
  historyListeners.forEach((fn) => fn());
}

const themeListeners = new Set<() => void>();

function subscribeTheme(callback: () => void): () => void {
  themeListeners.add(callback);
  return () => themeListeners.delete(callback);
}

function getThemeSnapshot(): boolean {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark") return true;
    if (saved === "light") return false;
    return Boolean(
      window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches
    );
  } catch {
    return false;
  }
}

function getServerThemeSnapshot(): boolean {
  return false;
}

const noopSubscribe = () => () => {};
function getTodayDateString(): string {
  return new Date().toDateString();
}
function getServerTodayDateString(): string {
  return "";
}

function createHistoryEntry(
  type: InputType,
  snippetText: string,
  res: AnalysisResult
): HistoryItem {
  const safeSnippet =
    type === "screenshot" && !snippetText
      ? "Screenshot image"
      : maskSensitiveData(snippetText).slice(0, 120);
  const score = res.riskScore ?? 0;
  return {
    id: `${res.checkedAt}-${safeSnippet.length}-${score}`,
    inputType: type,
    snippet: safeSnippet,
    verdict: res.verdict,
    riskScore: score,
    scamType: res.scamType,
    checkedAt: res.checkedAt,
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const INPUT_TABS: Array<{
  id: InputType;
  label: string;
  shortLabel: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "message", label: "Message / SMS", shortLabel: "Message", Icon: MessageSquareText },
  { id: "screenshot", label: "Screenshot", shortLabel: "Screenshot", Icon: ImageIcon },
  { id: "url", label: "Link / URL", shortLabel: "Link / URL", Icon: Link2 },
  { id: "caller", label: "Caller Said", shortLabel: "Caller Said", Icon: PhoneIncoming },
];

const SAMPLE_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  "digital-arrest": Video,
  "kyc-fraud": Landmark,
  "courier-scam": Package,
  "job-scam": Briefcase,
  "investment-scam": TrendingUp,
  "fake-relative": UserCheck,
  "safe-bank-otp": ShieldCheck,
};

type HistoryFilter = "ALL" | Verdict;

function StatusPill({ verdict }: { verdict: Verdict }) {
  if (verdict === "SCAM") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-700 px-3 py-1 text-[13px] font-extrabold text-white">
        <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        SCAM
      </span>
    );
  }
  if (verdict === "SUSPICIOUS") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-600 px-3 py-1 text-[13px] font-extrabold text-white">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        SUSPICIOUS
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-3 py-1 text-[13px] font-extrabold text-white">
      <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      SAFE
    </span>
  );
}

export function ScamSenseApp() {
  const [activeNav, setActiveNav] = useState<"check" | "history" | "help">("check");
  const [inputType, setInputType] = useState<InputType>("message");
  const [textValue, setTextValue] = useState("");
  const [topSearchValue, setTopSearchValue] = useState("");
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string | null>(null);
  const [imageFileName, setImageFileName] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [lastSubmittedSnippet, setLastSubmittedSnippet] = useState("");

  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>("ALL");
  const [viewingHistoryItem, setViewingHistoryItem] = useState<HistoryItem | null>(null);

  const history = useSyncExternalStore(
    subscribeHistory,
    getHistorySnapshot,
    getServerHistorySnapshot
  );
  const isDark = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );
  const todayDateStr = useSyncExternalStore(
    noopSubscribe,
    getTodayDateString,
    getServerTodayDateString
  );

  const [isListening, setIsListening] = useState(false);
  const [speechNote, setSpeechNote] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const checkerAnchorRef = useRef<HTMLDivElement | null>(null);
  const resultAnchorRef = useRef<HTMLDivElement | null>(null);
  const historyAnchorRef = useRef<HTMLElement | null>(null);
  const helpAnchorRef = useRef<HTMLElement | null>(null);
  const viewCloseRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  useEffect(() => {
    if (!viewingHistoryItem) return;
    viewCloseRef.current?.focus();
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setViewingHistoryItem(null);
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [viewingHistoryItem]);

  const toggleTheme = () => {
    const next = !isDark;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next ? "dark" : "light");
    } catch {
      // Ignore storage errors
    }
    themeListeners.forEach((fn) => fn());
  };

  const saveHistoryItem = (
    type: InputType,
    snippetText: string,
    res: AnalysisResult
  ) => {
    if (res.screenshotUnreadableOffline) return;
    const entry = createHistoryEntry(type, snippetText, res);
    writeHistoryStorage([entry, ...history]);
  };

  const clearHistory = () => {
    try {
      localStorage.removeItem(HISTORY_STORAGE_KEY);
      cachedHistoryRaw = null;
      cachedHistoryParsed = EMPTY_HISTORY;
    } catch {
      // Ignore
    }
    historyListeners.forEach((fn) => fn());
  };

  const runAnalysis = async (params: {
    type: InputType;
    text: string;
    imgB64?: string | null;
    imgMime?: string | null;
  }) => {
    setErrorMsg(null);

    if (params.type === "screenshot") {
      if (!params.imgB64 || !params.imgMime) {
        setErrorMsg("Please upload a screenshot image (PNG, JPG, or WEBP) first.");
        return;
      }
    } else if (params.text.trim().length < 3) {
      setErrorMsg("Please paste a message, link, or what the caller said before checking.");
      return;
    }

    setIsLoading(true);
    setResult(null);

    const snippetForReport =
      params.type === "screenshot"
        ? params.text.trim() || imageFileName || "Uploaded screenshot"
        : params.text.trim();
    setLastSubmittedSnippet(snippetForReport);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inputType: params.type,
          text: params.text,
          imageBase64: params.type === "screenshot" ? params.imgB64 : undefined,
          imageMimeType: params.type === "screenshot" ? params.imgMime : undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setErrorMsg(
          data?.error ||
            "Could not complete the check right now. Please try again."
        );
        return;
      }

      const analysis = data as AnalysisResult;
      setResult(analysis);
      saveHistoryItem(params.type, snippetForReport, analysis);

      setTimeout(() => {
        resultAnchorRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
        });
      }, 100);
    } catch {
      setErrorMsg(
        "Unable to reach the server. Please check your internet connection and try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runAnalysis({
      type: inputType,
      text: textValue,
      imgB64: imageBase64,
      imgMime: imageMimeType,
    });
  };

  const handleTopSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = topSearchValue.trim();
    setActiveNav("check");
    if (!q) {
      checkerAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const looksLikeUrl = /^(https?:\/\/|www\.|[a-z0-9-]+\.(?:com|in|co\.in|xyz|top|click|ly|gov\.in))/i.test(q);
    const chosenType: InputType = looksLikeUrl ? "url" : "message";
    setInputType(chosenType);
    setTextValue(q);
    setTopSearchValue("");
    void runAnalysis({ type: chosenType, text: q });
  };

  const handleSampleClick = (sample: DemoSample) => {
    setActiveNav("check");
    setInputType(sample.inputType);
    setTextValue(sample.text);
    setErrorMsg(null);
    void runAnalysis({
      type: sample.inputType,
      text: sample.text,
    });
  };

  const handleImageFile = (file: File | null) => {
    setErrorMsg(null);
    if (!file) return;

    if (
      !ALLOWED_IMAGE_MIME_TYPES.includes(
        file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number]
      )
    ) {
      setErrorMsg("Please choose a PNG, JPG, or WEBP screenshot image.");
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setErrorMsg("That screenshot is larger than 4 MB. Please choose a smaller image.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : null;
      if (!dataUrl) {
        setErrorMsg("Could not read this image. Please try another file.");
        return;
      }
      setImageBase64(dataUrl);
      setImageMimeType(file.type);
      setImageFileName(file.name);
    };
    reader.onerror = () => {
      setErrorMsg("Could not read this image. Please try another file.");
    };
    reader.readAsDataURL(file);
  };

  const toggleSpeechInput = () => {
    setSpeechNote(null);
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setSpeechNote(
        "Voice typing is not supported in this browser. Please type what the caller said in the box."
      );
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = "en-IN";
      rec.interimResults = false;
      rec.continuous = false;
      rec.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map((res) => res[0]?.transcript ?? "")
          .join(" ")
          .trim();
        if (transcript) {
          setTextValue((prev) =>
            prev.trim() ? `${prev.trim()} ${transcript}` : transcript
          );
        }
      };
      rec.onerror = () => {
        setIsListening(false);
        setSpeechNote("Could not hear clearly. You can try again or type it below.");
      };
      rec.onend = () => {
        setIsListening(false);
      };
      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setSpeechNote("Could not start microphone. Please type what the caller said.");
    }
  };

  // Dashboard metrics derived from localStorage history
  const stats = useMemo(() => {
    const total = history.length;
    const scamCount = history.filter((h) => h.verdict === "SCAM").length;
    const suspiciousCount = history.filter((h) => h.verdict === "SUSPICIOUS").length;
    const safeCount = history.filter((h) => h.verdict === "LIKELY SAFE").length;
    const avgRisk =
      total > 0
        ? Math.round(history.reduce((acc, item) => acc + item.riskScore, 0) / total)
        : 0;
    const scamPct = total > 0 ? Math.round((scamCount / total) * 100) : 0;
    return { total, scamCount, suspiciousCount, safeCount, avgRisk, scamPct };
  }, [history]);

  const filteredHistory = useMemo(() => {
    if (historyFilter === "ALL") return history;
    return history.filter((item) => item.verdict === historyFilter);
  }, [history, historyFilter]);

  // Simple 7-day bar chart data computed from history timestamps (SSR-safe for Next 16 prerender)
  const weeklyBars = useMemo(() => {
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    if (!todayDateStr) {
      const placeholderSlots = ["6d", "5d", "4d", "3d", "2d", "1d", "Today"].map(
        (label, idx) => ({
          key: `ssr-${idx}`,
          label,
          total: 0,
          scams: 0,
        })
      );
      return { slots: placeholderSlots, maxCount: 1 };
    }

    const today = new Date(todayDateStr);
    const slots: Array<{ key: string; label: string; total: number; scams: number }> = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      slots.push({
        key,
        label: offset === 0 ? "Today" : dayNames[d.getDay()],
        total: 0,
        scams: 0,
      });
    }
    const slotMap = new Map(slots.map((s) => [s.key, s]));
    for (const item of history) {
      const d = new Date(item.checkedAt);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const slot = slotMap.get(key);
      if (slot) {
        slot.total += 1;
        if (item.verdict === "SCAM") slot.scams += 1;
      }
    }
    const maxCount = Math.max(1, ...slots.map((s) => s.total));
    return { slots, maxCount };
  }, [history, todayDateStr]);

  const activeTabIndex = Math.max(
    0,
    INPUT_TABS.findIndex((t) => t.id === inputType)
  );
  const mobileCol = activeTabIndex % 2;
  const mobileRow = Math.floor(activeTabIndex / 2);

  // Donut SVG math
  const donutRadius = 48;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const scamArc =
    stats.total > 0
      ? (stats.scamCount / stats.total) * donutCircumference
      : 0;
  const suspArc =
    stats.total > 0
      ? (stats.suspiciousCount / stats.total) * donutCircumference
      : 0;
  const safeArc =
    stats.total > 0
      ? (stats.safeCount / stats.total) * donutCircumference
      : 0;

  const scrollToSection = (section: "check" | "history" | "help") => {
    setActiveNav(section);
    const target =
      section === "check"
        ? checkerAnchorRef.current
        : section === "history"
          ? historyAnchorRef.current
          : helpAnchorRef.current;
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const tabPlaceholder: Record<InputType, string> = {
    message:
      "Paste the suspicious SMS, WhatsApp message, or email here...\n\nExample: 'Your SBI KYC is expiring today, click link to update...'",
    screenshot:
      "Optional (helpful in quick check mode): type or paste the text shown inside this screenshot.",
    url: "Paste the suspicious link here (e.g., sbi-kyc-update.xyz/login or bit.ly/...)",
    caller:
      "Type or speak what the caller told you...\n\nExample: 'They said they are from CBI/Mumbai Police and I am under digital arrest...'",
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      {/* Subtle Ambient Light Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div className="glow-orb-a absolute -top-28 left-1/4 h-96 w-96 rounded-full bg-cyan-300/30 dark:bg-cyan-400/15 blur-3xl" />
        <div className="glow-orb-b absolute bottom-0 right-1/5 h-96 w-96 rounded-full bg-teal-200/25 dark:bg-teal-400/15 blur-3xl" />
      </div>

      {/* Main Control-Center Shell */}
      <div className="mx-auto max-w-[1400px] px-3 sm:px-5 pt-4 pb-28 lg:pb-8 flex flex-col lg:flex-row gap-5 items-start">
        {/* Floating Left Sidebar (Desktop) */}
        <aside
          aria-label="Safety Center Navigation"
          className="hidden lg:flex w-64 shrink-0 glass-panel p-4 flex-col justify-between sticky top-5 min-h-[calc(100vh-2.5rem)]"
        >
          <div className="space-y-5">
            {/* Brand */}
            <div className="flex items-center gap-3 px-2 pt-1">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0f172a] text-cyan-300 shadow-md">
                <Shield className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
                  ScamSense
                </p>
                <p className="text-[13px] font-semibold text-slate-600 dark:text-slate-300">
                  Safety center
                </p>
              </div>
            </div>

            {/* CHECK Group */}
            <nav className="space-y-4">
              <div className="space-y-1.5">
                <p className="px-3 text-[13px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  CHECK
                </p>
                <button
                  type="button"
                  onClick={() => scrollToSection("check")}
                  className={`min-h-[48px] w-full flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-base font-bold transition-all cursor-pointer ${
                    activeNav === "check"
                      ? "bg-white/85 dark:bg-white/15 text-slate-900 dark:text-white shadow-sm border border-white/70 dark:border-white/25"
                      : "text-slate-800 dark:text-slate-200 hover:bg-white/45 dark:hover:bg-white/10"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="glass-chip-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-xl">
                      <Shield className="h-4 w-4 text-teal-800 dark:text-cyan-300" aria-hidden="true" />
                    </span>
                    <span className="truncate text-[15px]">Check a message</span>
                  </span>
                  <span className="rounded-full bg-[#0f172a] px-2.5 py-0.5 text-[13px] font-bold text-white">
                    {stats.total}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setEmergencyOpen(true)}
                  className="min-h-[48px] w-full flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-base font-bold text-red-900 dark:text-red-200 hover:bg-red-500/15 transition-all cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="glass-chip-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-xl">
                      <AlertOctagon className="h-4 w-4 text-red-700 dark:text-red-400" aria-hidden="true" />
                    </span>
                    <span className="truncate text-[15px]">Emergency help</span>
                  </span>
                </button>
              </div>

              {/* LEARN Group */}
              <div className="space-y-1.5">
                <p className="px-3 text-[13px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  LEARN
                </p>
                <button
                  type="button"
                  onClick={() => setQuizOpen(true)}
                  className="min-h-[48px] w-full flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-base font-bold text-slate-800 dark:text-slate-200 hover:bg-white/45 dark:hover:bg-white/10 transition-all cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="glass-chip-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-xl">
                      <BookOpenCheck className="h-4 w-4 text-teal-800 dark:text-cyan-300" aria-hidden="true" />
                    </span>
                    <span className="truncate text-[15px]">Scam quiz</span>
                  </span>
                  <span className="rounded-full bg-white/80 dark:bg-white/15 px-2.5 py-0.5 text-[13px] font-bold text-slate-900 dark:text-white">
                    5
                  </span>
                </button>
              </div>

              {/* ACCOUNT-FREE Group */}
              <div className="space-y-1.5">
                <p className="px-3 text-[13px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  ACCOUNT-FREE
                </p>
                <button
                  type="button"
                  onClick={() => scrollToSection("history")}
                  className={`min-h-[48px] w-full flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-base font-bold transition-all cursor-pointer ${
                    activeNav === "history"
                      ? "bg-white/85 dark:bg-white/15 text-slate-900 dark:text-white shadow-sm border border-white/70 dark:border-white/25"
                      : "text-slate-800 dark:text-slate-200 hover:bg-white/45 dark:hover:bg-white/10"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="glass-chip-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-xl">
                      <Clock className="h-4 w-4 text-teal-800 dark:text-cyan-300" aria-hidden="true" />
                    </span>
                    <span className="truncate text-[15px]">My recent checks</span>
                  </span>
                  <span className="rounded-full bg-white/80 dark:bg-white/15 px-2.5 py-0.5 text-[13px] font-bold text-slate-900 dark:text-white">
                    {stats.total}
                  </span>
                </button>

                <div className="pt-1 space-y-1">
                  <p className="px-3 text-[13px] font-bold text-slate-700 dark:text-slate-300">
                    Report a scam:
                  </p>
                  <a
                    href="tel:1930"
                    className="min-h-[48px] flex items-center gap-2.5 rounded-2xl px-3.5 py-2 text-[15px] font-bold text-emerald-900 dark:text-emerald-300 hover:bg-white/45 dark:hover:bg-white/10"
                  >
                    <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Call 1930
                  </a>
                  <a
                    href="https://cybercrime.gov.in"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[48px] flex items-center gap-2.5 rounded-2xl px-3.5 py-2 text-[15px] font-bold text-slate-800 dark:text-slate-200 hover:bg-white/45 dark:hover:bg-white/10"
                  >
                    <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                    cybercrime.gov.in
                  </a>
                  <a
                    href="https://sancharsaathi.gov.in/sfc/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[48px] flex items-center gap-2.5 rounded-2xl px-3.5 py-2 text-[15px] font-bold text-slate-800 dark:text-slate-200 hover:bg-white/45 dark:hover:bg-white/10"
                  >
                    <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Chakshu
                  </a>
                </div>
              </div>
            </nav>
          </div>

          {/* Bottom Privacy Note */}
          <div className="glass-readable p-3.5 mt-4 flex items-start gap-2.5">
            <Lock className="h-4 w-4 shrink-0 mt-1 text-teal-800 dark:text-cyan-300" aria-hidden="true" />
            <p className="text-[13px] font-bold text-slate-800 dark:text-slate-200 leading-snug">
              We don&apos;t store your messages.
            </p>
          </div>
        </aside>

        {/* Right Main Column */}
        <div className="flex-1 min-w-0 w-full space-y-5">
          {/* Top Bar */}
          <header className="glass-panel px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            {/* Mobile Brand Mark */}
            <div className="flex lg:hidden items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0f172a] text-cyan-300">
                <Shield className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="text-lg font-extrabold text-slate-900 dark:text-white">
                ScamSense
              </span>
            </div>

            {/* Quick Search / Paste Bar */}
            <form
              onSubmit={handleTopSearchSubmit}
              className="flex-1 min-w-[200px] flex items-center gap-2 glass-readable rounded-full px-3.5 py-1"
            >
              <Search className="h-4 w-4 shrink-0 text-slate-600 dark:text-slate-300" aria-hidden="true" />
              <label htmlFor="top-quick-check" className="sr-only">
                Paste a message or link to check
              </label>
              <input
                id="top-quick-check"
                type="text"
                value={topSearchValue}
                onChange={(e) => setTopSearchValue(e.target.value)}
                placeholder="Paste a message or link to check"
                className="min-h-[44px] w-full bg-transparent text-base text-slate-900 dark:text-white placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:outline-none"
              />
            </form>

            {/* Right Controls */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
                className="glass-secondary-btn inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full px-3 cursor-pointer"
              >
                {isDark ? (
                  <Sun className="h-5 w-5 text-amber-300" aria-hidden="true" />
                ) : (
                  <Moon className="h-5 w-5 text-slate-900" aria-hidden="true" />
                )}
              </button>

              <a
                href="tel:1930"
                className="btn-helpline-green inline-flex min-h-[48px] items-center gap-2 rounded-full px-4 py-2 text-base font-extrabold"
              >
                <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Call 1930</span>
              </a>
            </div>
          </header>

          {/* Main Frosted Glass Control Center Panel */}
          <main className="glass-panel p-4 sm:p-6 lg:p-7 space-y-6">
            {/* (a) Page Title & Action Pills */}
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  Check something suspicious
                </h1>
                <p className="mt-1 text-base sm:text-lg text-slate-700 dark:text-slate-200">
                  You did the right thing by checking. We don&apos;t store your messages.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setEmergencyOpen(true)}
                  className="btn-primary-dark inline-flex min-h-[48px] items-center gap-2 rounded-full px-5 py-2.5 text-base font-extrabold cursor-pointer"
                >
                  <AlertOctagon className="h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
                  Emergency help
                </button>
                <a
                  href="tel:1930"
                  className="glass-secondary-btn inline-flex min-h-[48px] items-center gap-2 rounded-full px-5 py-2.5 text-base font-bold"
                >
                  <PhoneCall className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                  Report to 1930
                </a>
              </div>
            </div>

            {/* (b) Row of 4 Glass Stat Cards */}
            <section aria-label="Your safety check statistics" className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
              <div className="glass-subcard glass-subcard-hover p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="glass-chip-icon flex h-10 w-10 items-center justify-center rounded-xl">
                    <Activity className="h-5 w-5 text-teal-800 dark:text-cyan-300" aria-hidden="true" />
                  </span>
                  <span className="text-[13px] font-bold text-slate-600 dark:text-slate-300">
                    Total
                  </span>
                </div>
                <p className="text-3xl font-extrabold text-slate-900 dark:text-white">
                  {stats.total}
                </p>
                <div>
                  <p className="text-base font-bold text-slate-900 dark:text-white">
                    Checks done
                  </p>
                  <p className="text-[13px] text-slate-600 dark:text-slate-300">
                    {stats.total === 0 ? "Ready for your first check" : "Saved only on this device"}
                  </p>
                </div>
              </div>

              <div className="glass-subcard glass-subcard-hover p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="glass-chip-icon flex h-10 w-10 items-center justify-center rounded-xl">
                    <ShieldAlert className="h-5 w-5 text-red-700 dark:text-red-400" aria-hidden="true" />
                  </span>
                  <span className="text-[13px] font-bold text-red-700 dark:text-red-300">
                    Alert
                  </span>
                </div>
                <p className="text-3xl font-extrabold text-slate-900 dark:text-white">
                  {stats.scamCount}
                </p>
                <div>
                  <p className="text-base font-bold text-slate-900 dark:text-white">
                    Scams caught
                  </p>
                  <p className="text-[13px] text-slate-600 dark:text-slate-300">
                    {stats.scamCount === 0 ? "No scams spotted yet" : "High-risk fraud blocked"}
                  </p>
                </div>
              </div>

              <div className="glass-subcard glass-subcard-hover p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="glass-chip-icon flex h-10 w-10 items-center justify-center rounded-xl">
                    <CheckCircle2 className="h-5 w-5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                  </span>
                  <span className="text-[13px] font-bold text-emerald-700 dark:text-emerald-300">
                    Clear
                  </span>
                </div>
                <p className="text-3xl font-extrabold text-slate-900 dark:text-white">
                  {stats.safeCount}
                </p>
                <div>
                  <p className="text-base font-bold text-slate-900 dark:text-white">
                    Looks safe
                  </p>
                  <p className="text-[13px] text-slate-600 dark:text-slate-300">
                    {stats.safeCount === 0 ? "Safe alerts appear here" : "Verified low-risk items"}
                  </p>
                </div>
              </div>

              <div className="glass-subcard glass-subcard-hover p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="glass-chip-icon flex h-10 w-10 items-center justify-center rounded-xl">
                    <BarChart3 className="h-5 w-5 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                  </span>
                  <span className="text-[13px] font-bold text-slate-600 dark:text-slate-300">
                    Score
                  </span>
                </div>
                <p className="text-3xl font-extrabold text-slate-900 dark:text-white">
                  {stats.avgRisk}
                </p>
                <div>
                  <p className="text-base font-bold text-slate-900 dark:text-white">
                    Average risk
                  </p>
                  <p className="text-[13px] text-slate-600 dark:text-slate-300">
                    {stats.total === 0 ? "Out of 100 points" : "Mean risk across checks"}
                  </p>
                </div>
              </div>
            </section>

            {/* (c) Two-Column Row: Input Card + Donut Card */}
            <div
              ref={checkerAnchorRef}
              className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
            >
              {/* LEFT: Input Card */}
              <section
                aria-label="Check suspicious message, screenshot, link, or call"
                className={`lg:col-span-7 glass-subcard glass-subcard-hover p-4 sm:p-5 space-y-4 transition-transform duration-200 ease-out ${
                  isLoading || result ? "motion-safe:-translate-y-1" : ""
                }`}
              >
                {/* Segmented Control */}
                <div
                  role="tablist"
                  aria-label="Choose what you want to check"
                  className="relative glass-readable p-1.5 rounded-2xl"
                >
                  <div
                    aria-hidden="true"
                    className="sm:hidden absolute top-1.5 left-1.5 w-[calc(50%-6px)] h-[calc(50%-6px)] rounded-xl bg-[#0f172a] shadow-md transition-transform duration-200 ease-out motion-reduce:transition-none"
                    style={{
                      transform: `translate(${mobileCol * 100}%, ${mobileRow * 100}%)`,
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="hidden sm:block absolute top-1.5 left-1.5 w-[calc(25%-3px)] h-[calc(100%-12px)] rounded-xl bg-[#0f172a] shadow-md transition-transform duration-200 ease-out motion-reduce:transition-none"
                    style={{
                      transform: `translateX(${activeTabIndex * 100}%)`,
                    }}
                  />

                  <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4">
                    {INPUT_TABS.map((tab) => {
                      const Icon = tab.Icon;
                      const active = inputType === tab.id;
                      return (
                        <button
                          key={tab.id}
                          role="tab"
                          type="button"
                          aria-selected={active}
                          onClick={() => {
                            setInputType(tab.id);
                            setErrorMsg(null);
                          }}
                          className={`min-h-[48px] flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-sm sm:text-[15px] font-bold transition-colors cursor-pointer ${
                            active
                              ? "text-white"
                              : "text-slate-900 dark:text-slate-200 hover:text-slate-950"
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">{tab.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div key={inputType} className="tab-panel-enter space-y-3">
                    {inputType === "screenshot" && (
                      <div className="space-y-2.5">
                        <label
                          htmlFor="screenshot-upload"
                          className="block text-base font-bold text-slate-900 dark:text-white"
                        >
                          Upload a screenshot (PNG, JPG, WEBP up to 4 MB)
                        </label>
                        <input
                          ref={fileInputRef}
                          id="screenshot-upload"
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) =>
                            handleImageFile(e.target.files?.[0] ?? null)
                          }
                          className="sr-only"
                        />

                        {!imageBase64 ? (
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="glass-readable flex min-h-[135px] w-full flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-400/80 dark:border-white/30 p-5 text-center hover:border-teal-700 transition-colors cursor-pointer"
                          >
                            <Upload className="h-8 w-8 text-teal-800 dark:text-cyan-300" aria-hidden="true" />
                            <span className="text-lg font-extrabold text-slate-900 dark:text-white">
                              Tap here to pick a screenshot
                            </span>
                            <span className="text-[14px] text-slate-600 dark:text-slate-300">
                              WhatsApp chat, SMS, payment request, or popup
                            </span>
                          </button>
                        ) : (
                          <div className="glass-readable p-3.5 space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[14px] font-bold truncate text-slate-900 dark:text-white">
                                Selected: {imageFileName}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setImageBase64(null);
                                  setImageMimeType(null);
                                  setImageFileName(null);
                                  if (fileInputRef.current) {
                                    fileInputRef.current.value = "";
                                  }
                                }}
                                className="inline-flex min-h-[48px] items-center gap-1.5 rounded-full border border-red-500/60 bg-red-50 dark:bg-red-950/60 px-3.5 py-2 text-[14px] font-bold text-red-700 dark:text-red-200 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                                Remove
                              </button>
                            </div>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={imageBase64}
                              alt="Uploaded screenshot preview to check for scams"
                              className="max-h-60 w-auto mx-auto rounded-xl border border-slate-300 dark:border-white/20 object-contain"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {inputType === "url" ? (
                      <div className="space-y-2">
                        <label
                          htmlFor="url-input"
                          className="block text-base font-bold text-slate-900 dark:text-white"
                        >
                          Paste the suspicious link or website address
                        </label>
                        <input
                          id="url-input"
                          type="text"
                          value={textValue}
                          maxLength={MAX_TEXT_LENGTH}
                          onChange={(e) => setTextValue(e.target.value)}
                          placeholder={tabPlaceholder.url}
                          className="min-h-[54px] w-full rounded-2xl border border-slate-300 dark:border-white/20 bg-white/95 dark:bg-slate-950/85 px-4 py-3 text-lg text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400"
                        />
                        <p className="text-[14px] text-slate-700 dark:text-slate-300">
                          Safe check: ScamSense inspects the web address text only and NEVER opens the link.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label
                            htmlFor="scam-text-input"
                            className="block text-base font-bold text-slate-900 dark:text-white"
                          >
                            {inputType === "message" && "Paste the message, SMS, or email"}
                            {inputType === "screenshot" && "Optional text inside this screenshot"}
                            {inputType === "caller" && "Tell us what the caller said"}
                          </label>

                          {inputType === "caller" && (
                            <button
                              type="button"
                              onClick={toggleSpeechInput}
                              className={`inline-flex min-h-[48px] items-center gap-2 rounded-full px-4 py-2 text-[14px] font-extrabold cursor-pointer ${
                                isListening
                                  ? "bg-red-600 text-white"
                                  : "glass-secondary-btn"
                              }`}
                            >
                              {isListening ? (
                                <>
                                  <MicOff className="h-4 w-4" aria-hidden="true" />
                                  Stop Listening
                                </>
                              ) : (
                                <>
                                  <Mic className="h-4 w-4 text-teal-800 dark:text-cyan-300" aria-hidden="true" />
                                  Speak Instead of Typing
                                </>
                              )}
                            </button>
                          )}
                        </div>

                        {speechNote && (
                          <p className="text-[14px] font-semibold text-amber-800 dark:text-amber-300">
                            {speechNote}
                          </p>
                        )}

                        <textarea
                          id="scam-text-input"
                          rows={inputType === "screenshot" ? 2 : 4}
                          maxLength={MAX_TEXT_LENGTH}
                          value={textValue}
                          onChange={(e) => setTextValue(e.target.value)}
                          placeholder={tabPlaceholder[inputType]}
                          className="w-full rounded-2xl border border-slate-300 dark:border-white/20 bg-white/95 dark:bg-slate-950/85 px-4 py-3 text-lg text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400"
                        />
                        <div className="flex items-center justify-between text-[13px] text-slate-600 dark:text-slate-300">
                          <span>
                            {textValue.length}/{MAX_TEXT_LENGTH} characters
                          </span>
                          {textValue.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setTextValue("");
                                setErrorMsg(null);
                              }}
                              className="min-h-[44px] px-2 font-bold underline cursor-pointer"
                            >
                              Clear text
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {errorMsg && (
                      <div
                        role="alert"
                        className="rounded-2xl border-2 border-red-500 bg-red-50 dark:bg-red-950/85 px-4 py-3 text-base font-bold text-red-900 dark:text-red-100"
                      >
                        {errorMsg}
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="btn-primary-dark inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-full px-6 py-3.5 text-lg font-extrabold disabled:opacity-75 cursor-pointer"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                        Checking this safely...
                      </>
                    ) : (
                      <>
                        <Shield className="h-5 w-5 text-cyan-300" aria-hidden="true" />
                        Check this safely
                      </>
                    )}
                  </button>
                </form>

                {/* Demo Sample Chips */}
                <div className="pt-2 border-t border-slate-300/60 dark:border-white/15 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-teal-800 dark:text-cyan-300" aria-hidden="true" />
                    <span className="text-[14px] font-extrabold text-slate-900 dark:text-white">
                      Try an example (1-click test):
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {DEMO_SAMPLES.map((sample) => {
                      const SampleIcon = SAMPLE_ICON_MAP[sample.id] ?? Shield;
                      return (
                        <button
                          key={sample.id}
                          type="button"
                          disabled={isLoading}
                          onClick={() => handleSampleClick(sample)}
                          className={`min-h-[48px] inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[14px] font-bold cursor-pointer disabled:opacity-60 ${
                            sample.isSafeExample
                              ? "border border-emerald-600/60 bg-emerald-50/90 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100 hover:bg-emerald-100"
                              : "glass-secondary-btn"
                          }`}
                        >
                          <span className="glass-chip-icon flex h-6 w-6 items-center justify-center rounded-full">
                            <SampleIcon
                              className={`h-3.5 w-3.5 ${
                                sample.isSafeExample
                                  ? "text-emerald-700 dark:text-emerald-300"
                                  : "text-teal-800 dark:text-cyan-300"
                              }`}
                              aria-hidden="true"
                            />
                          </span>
                          <span>{sample.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* RIGHT: Donut Card "Scam vs safe" */}
              <section
                aria-label="Scam vs safe breakdown"
                className="lg:col-span-5 glass-subcard glass-subcard-hover p-5 space-y-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                      Scam vs safe
                    </h2>
                    <p className="text-[14px] text-slate-600 dark:text-slate-300">
                      Breakdown of your device checks
                    </p>
                  </div>
                  <span className="glass-chip-icon flex h-10 w-10 items-center justify-center rounded-xl">
                    <ShieldCheck className="h-5 w-5 text-teal-800 dark:text-cyan-300" aria-hidden="true" />
                  </span>
                </div>

                {/* SVG Donut */}
                <div className="flex flex-col items-center justify-center py-2">
                  <div className="relative h-40 w-40 flex items-center justify-center">
                    <svg className="h-40 w-40 -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
                      <circle
                        cx="60"
                        cy="60"
                        r={donutRadius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="14"
                        className="text-slate-300/60 dark:text-slate-700/70"
                      />
                      {stats.total > 0 && (
                        <>
                          <circle
                            cx="60"
                            cy="60"
                            r={donutRadius}
                            fill="none"
                            stroke="#059669"
                            strokeWidth="14"
                            strokeDasharray={`${safeArc} ${donutCircumference}`}
                            strokeDashoffset={0}
                          />
                          <circle
                            cx="60"
                            cy="60"
                            r={donutRadius}
                            fill="none"
                            stroke="#d97706"
                            strokeWidth="14"
                            strokeDasharray={`${suspArc} ${donutCircumference}`}
                            strokeDashoffset={-safeArc}
                          />
                          <circle
                            cx="60"
                            cy="60"
                            r={donutRadius}
                            fill="none"
                            stroke="#dc2626"
                            strokeWidth="14"
                            strokeDasharray={`${scamArc} ${donutCircumference}`}
                            strokeDashoffset={-(safeArc + suspArc)}
                          />
                        </>
                      )}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-3xl font-extrabold text-slate-900 dark:text-white leading-none">
                        {stats.scamPct}%
                      </span>
                      <span className="text-[13px] font-bold text-slate-600 dark:text-slate-300 mt-1">
                        {stats.total === 0 ? "No checks yet" : "Scam rate"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 3 Mini Stat Tiles */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="glass-readable p-3 text-center">
                    <p className="text-xl font-extrabold text-red-700 dark:text-red-400">
                      {stats.scamCount}
                    </p>
                    <p className="text-[13px] font-bold text-slate-700 dark:text-slate-200">
                      Scam
                    </p>
                  </div>
                  <div className="glass-readable p-3 text-center">
                    <p className="text-xl font-extrabold text-amber-700 dark:text-amber-300">
                      {stats.suspiciousCount}
                    </p>
                    <p className="text-[13px] font-bold text-slate-700 dark:text-slate-200">
                      Suspicious
                    </p>
                  </div>
                  <div className="glass-readable p-3 text-center">
                    <p className="text-xl font-extrabold text-emerald-700 dark:text-emerald-400">
                      {stats.safeCount}
                    </p>
                    <p className="text-[13px] font-bold text-slate-700 dark:text-slate-200">
                      Safe
                    </p>
                  </div>
                </div>
              </section>
            </div>

            {/* Skeleton Shimmer Loading State */}
            {isLoading && (
              <div
                role="status"
                aria-live="polite"
                className="glass-subcard p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <p className="text-xl font-extrabold text-slate-900 dark:text-white">
                      Checking this safely... Take a deep breath.
                    </p>
                    <p className="text-base text-slate-700 dark:text-slate-300">
                      Scanning for Indian scam patterns without storing your message.
                    </p>
                  </div>
                  <div className="skeleton-shimmer h-20 w-20 rounded-full shrink-0" />
                </div>
                <div className="skeleton-shimmer h-12 w-full rounded-2xl" />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="skeleton-shimmer h-20 rounded-2xl" />
                  <div className="skeleton-shimmer h-20 rounded-2xl" />
                </div>
              </div>
            )}

            {/* (d) Result Card */}
            <div ref={resultAnchorRef}>
              {result && !isLoading && (
                <ResultCard
                  result={result}
                  inputType={inputType}
                  submittedSnippet={lastSubmittedSnippet}
                />
              )}
            </div>

            {/* (e) Recent Checks Table Card + (f) Checks This Week Chart */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* Recent Checks Table */}
              <section
                ref={historyAnchorRef}
                id="recent-checks"
                aria-label="Recent checks"
                className="xl:col-span-8 glass-subcard p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                      Recent checks
                    </h2>
                    <p className="text-[14px] text-slate-600 dark:text-slate-300">
                      Stored privately in your browser only
                    </p>
                  </div>

                  {history.length > 0 && (
                    <button
                      type="button"
                      onClick={clearHistory}
                      className="glass-secondary-btn inline-flex min-h-[48px] items-center gap-1.5 rounded-full px-4 py-2 text-[14px] font-bold cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Clear
                    </button>
                  )}
                </div>

                {/* Filter Pills */}
                <div className="flex flex-wrap gap-2" role="group" aria-label="Filter recent checks">
                  {(
                    [
                      { id: "ALL", label: "All" },
                      { id: "SCAM", label: "Scam" },
                      { id: "SUSPICIOUS", label: "Suspicious" },
                      { id: "LIKELY SAFE", label: "Safe" },
                    ] as const
                  ).map((pill) => {
                    const active = historyFilter === pill.id;
                    return (
                      <button
                        key={pill.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setHistoryFilter(pill.id)}
                        className={`min-h-[48px] rounded-full px-4 py-2 text-[14px] font-bold transition-colors cursor-pointer ${
                          active
                            ? "btn-primary-dark"
                            : "glass-secondary-btn"
                        }`}
                      >
                        {pill.label}
                      </button>
                    );
                  })}
                </div>

                {filteredHistory.length === 0 ? (
                  <div className="glass-readable p-6 text-center space-y-1">
                    <p className="text-base font-bold text-slate-900 dark:text-white">
                      {history.length === 0
                        ? "No checks saved yet"
                        : "No checks match this filter"}
                    </p>
                    <p className="text-[14px] text-slate-600 dark:text-slate-300">
                      Try any example above or paste a message to see your history here.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-300/70 dark:border-white/15 text-[13px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                            <th className="py-2.5 pr-3">Message preview</th>
                            <th className="py-2.5 px-3">Scam type</th>
                            <th className="py-2.5 px-3">Risk</th>
                            <th className="py-2.5 px-3">Status</th>
                            <th className="py-2.5 pl-3 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/80 dark:divide-white/10">
                          {filteredHistory.slice(0, 6).map((item) => (
                            <tr key={item.id} className="text-[15px]">
                              <td className="py-3 pr-3 max-w-[230px]">
                                <p className="font-bold text-slate-900 dark:text-white truncate">
                                  {item.snippet}
                                </p>
                              </td>
                              <td className="py-3 px-3 text-slate-700 dark:text-slate-200">
                                {item.scamType}
                              </td>
                              <td className="py-3 px-3 font-extrabold text-slate-900 dark:text-white">
                                {item.riskScore}/100
                              </td>
                              <td className="py-3 px-3">
                                <StatusPill verdict={item.verdict} />
                              </td>
                              <td className="py-3 pl-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => setViewingHistoryItem(item)}
                                  className="btn-primary-dark inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 py-1.5 text-[14px] font-bold cursor-pointer"
                                >
                                  <Eye className="h-4 w-4" aria-hidden="true" />
                                  View
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Stacked Cards */}
                    <div className="md:hidden space-y-3">
                      {filteredHistory.slice(0, 6).map((item) => (
                        <div
                          key={item.id}
                          className="glass-readable p-3.5 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <StatusPill verdict={item.verdict} />
                            <span className="text-[14px] font-extrabold text-slate-900 dark:text-white">
                              Risk {item.riskScore}/100
                            </span>
                          </div>
                          <p className="text-base font-bold text-slate-900 dark:text-white line-clamp-2">
                            {item.snippet}
                          </p>
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <span className="text-[13px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                              {item.scamType}
                            </span>
                            <button
                              type="button"
                              onClick={() => setViewingHistoryItem(item)}
                              className="btn-primary-dark inline-flex min-h-[48px] items-center gap-1.5 rounded-full px-4 py-2 text-[14px] font-bold shrink-0 cursor-pointer"
                            >
                              <Eye className="h-4 w-4" aria-hidden="true" />
                              View
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </section>

              {/* Checks This Week CSS Bar Chart */}
              <section
                aria-label="Checks this week"
                className="xl:col-span-4 glass-subcard glass-subcard-hover p-5 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                      Checks this week
                    </h2>
                    <p className="text-[14px] text-slate-600 dark:text-slate-300">
                      Last 7 days on this device
                    </p>
                  </div>
                  <span className="glass-chip-icon flex h-10 w-10 items-center justify-center rounded-xl">
                    <BarChart3 className="h-5 w-5 text-teal-800 dark:text-cyan-300" aria-hidden="true" />
                  </span>
                </div>

                <div className="glass-readable p-4">
                  <div className="grid grid-cols-7 gap-2 items-end h-36 pt-4">
                    {weeklyBars.slots.map((slot) => {
                      const heightPct =
                        slot.total > 0
                          ? Math.max(18, Math.round((slot.total / weeklyBars.maxCount) * 100))
                          : 8;
                      return (
                        <div
                          key={slot.key}
                          className="flex flex-col items-center justify-end h-full gap-1.5"
                        >
                          <span className="text-[13px] font-bold text-slate-700 dark:text-slate-200">
                            {slot.total > 0 ? slot.total : ""}
                          </span>
                          <div className="w-full flex-1 flex items-end justify-center">
                            <div
                              title={`${slot.label}: ${slot.total} checks (${slot.scams} scams)`}
                              style={{ height: `${heightPct}%` }}
                              className={`w-full max-w-[26px] rounded-t-lg transition-all duration-300 ${
                                slot.scams > 0
                                  ? "bg-gradient-to-t from-teal-700 to-cyan-400"
                                  : slot.total > 0
                                    ? "bg-emerald-600"
                                    : "bg-slate-300/70 dark:bg-slate-700/70"
                              }`}
                            />
                          </div>
                          <span className="text-[13px] font-semibold text-slate-600 dark:text-slate-300 truncate max-w-full">
                            {slot.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            </div>

            {/* India Helplines Strip (Help Target) */}
            <section
              ref={helpAnchorRef}
              aria-label="Official India Scam Reporting Helplines"
              className="glass-subcard p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            >
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Need to report a scam in India?
                </h2>
                <p className="text-[14px] text-slate-700 dark:text-slate-300">
                  Official Government of India portals — free and confidential.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <a
                  href="tel:1930"
                  className="btn-helpline-green inline-flex min-h-[48px] items-center gap-2 rounded-full px-4 py-2 text-[15px] font-extrabold"
                >
                  <PhoneCall className="h-4 w-4" aria-hidden="true" />
                  1930 Helpline
                </a>
                <a
                  href="https://cybercrime.gov.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="glass-secondary-btn inline-flex min-h-[48px] items-center gap-1.5 rounded-full px-4 py-2 text-[15px] font-bold"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  cybercrime.gov.in
                </a>
                <a
                  href="https://sancharsaathi.gov.in/sfc/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="glass-secondary-btn inline-flex min-h-[48px] items-center gap-1.5 rounded-full px-4 py-2 text-[15px] font-bold"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  Chakshu
                </a>
              </div>
            </section>
          </main>
        </div>
      </div>

      {/* Mobile Bottom Glass Tab Bar (390px) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-3 inset-x-3 z-40 glass-panel px-2 py-1.5"
      >
        <div className="grid grid-cols-5 gap-1">
          <button
            type="button"
            onClick={() => scrollToSection("check")}
            className={`min-h-[48px] flex flex-col items-center justify-center rounded-2xl px-1 py-1 text-[13px] font-bold cursor-pointer ${
              activeNav === "check"
                ? "bg-[#0f172a] text-white"
                : "text-slate-800 dark:text-slate-200"
            }`}
          >
            <Shield className="h-4 w-4" aria-hidden="true" />
            <span>Check</span>
          </button>

          <button
            type="button"
            onClick={() => setEmergencyOpen(true)}
            className="min-h-[48px] flex flex-col items-center justify-center rounded-2xl px-1 py-1 text-[13px] font-bold text-red-800 dark:text-red-300 cursor-pointer"
          >
            <AlertOctagon className="h-4 w-4" aria-hidden="true" />
            <span>Emergency</span>
          </button>

          <button
            type="button"
            onClick={() => setQuizOpen(true)}
            className="min-h-[48px] flex flex-col items-center justify-center rounded-2xl px-1 py-1 text-[13px] font-bold text-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
            <span>Quiz</span>
          </button>

          <button
            type="button"
            onClick={() => scrollToSection("history")}
            className={`min-h-[48px] flex flex-col items-center justify-center rounded-2xl px-1 py-1 text-[13px] font-bold cursor-pointer ${
              activeNav === "history"
                ? "bg-[#0f172a] text-white"
                : "text-slate-800 dark:text-slate-200"
            }`}
          >
            <Clock className="h-4 w-4" aria-hidden="true" />
            <span>History</span>
          </button>

          <button
            type="button"
            onClick={() => scrollToSection("help")}
            className={`min-h-[48px] flex flex-col items-center justify-center rounded-2xl px-1 py-1 text-[13px] font-bold cursor-pointer ${
              activeNav === "help"
                ? "bg-[#0f172a] text-white"
                : "text-slate-800 dark:text-slate-200"
            }`}
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            <span>Help</span>
          </button>
        </div>
      </nav>

      {/* History Quick-View Modal */}
      {viewingHistoryItem && (
        <div
          className="modal-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="history-view-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setViewingHistoryItem(null);
          }}
        >
          <div className="glass-panel modal-panel-enter my-auto w-full max-w-lg p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="history-view-title" className="text-xl font-extrabold text-slate-900 dark:text-white">
                  Saved check details
                </h2>
                <p className="text-[14px] text-slate-600 dark:text-slate-300">
                  {viewingHistoryItem.scamType} • Risk {viewingHistoryItem.riskScore}/100
                </p>
              </div>
              <button
                ref={viewCloseRef}
                type="button"
                onClick={() => setViewingHistoryItem(null)}
                aria-label="Close check details"
                className="glass-secondary-btn inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <StatusPill verdict={viewingHistoryItem.verdict} />
              <span className="text-[13px] font-semibold text-slate-600 dark:text-slate-300">
                Channel: {viewingHistoryItem.inputType}
              </span>
            </div>

            <div className="glass-readable p-4 text-base text-slate-900 dark:text-slate-100 break-words">
              &ldquo;{viewingHistoryItem.snippet}&rdquo;
            </div>

            <div className="flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setViewingHistoryItem(null)}
                className="glass-secondary-btn min-h-[48px] rounded-full px-5 py-2 text-base font-bold cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = viewingHistoryItem;
                  setViewingHistoryItem(null);
                  setActiveNav("check");
                  if (target.inputType !== "screenshot") {
                    setInputType(target.inputType);
                    setTextValue(target.snippet);
                    void runAnalysis({ type: target.inputType, text: target.snippet });
                  } else {
                    scrollToSection("check");
                  }
                }}
                className="btn-primary-dark min-h-[48px] rounded-full px-5 py-2 text-base font-extrabold cursor-pointer"
              >
                Re-check now
              </button>
            </div>
          </div>
        </div>
      )}

      <EmergencyModal
        isOpen={emergencyOpen}
        onClose={() => setEmergencyOpen(false)}
      />

      <ScamQuiz
        isOpen={quizOpen}
        onClose={() => setQuizOpen(false)}
      />
    </div>
  );
}
