"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CameraOff,
  Check,
  Copy,
  ExternalLink,
  Info,
  PhoneCall,
  Share2,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type { AnalysisResult, InputType } from "@/lib/types";

interface ResultCardProps {
  result: AnalysisResult;
  inputType: InputType;
  submittedSnippet: string;
}

function RiskRingGauge({
  score,
  strokeClass,
  confidence,
}: {
  score: number | null;
  strokeClass: string;
  confidence: string;
}) {
  const [animatedScore, setAnimatedScore] = useState(0);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    if (score === null) return;
    const raf = requestAnimationFrame(() => {
      setAnimatedScore(score);
    });
    return () => cancelAnimationFrame(raf);
  }, [score]);

  if (score === null) {
    return (
      <div className="glass-readable flex flex-col items-center justify-center px-5 py-4 min-w-[165px] text-center">
        <CameraOff
          className="h-8 w-8 text-amber-600 dark:text-amber-300 mb-1.5"
          aria-hidden="true"
        />
        <span className="text-base font-extrabold text-slate-900 dark:text-white">
          Needs Text
        </span>
        <span className="text-[13px] font-medium text-slate-600 dark:text-slate-300 mt-0.5">
          Image not scored offline
        </span>
      </div>
    );
  }

  const clamped = Math.max(0, Math.min(100, animatedScore));
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="glass-readable flex flex-col items-center justify-center px-4 py-3.5 min-w-[165px]"
      role="progressbar"
      aria-valuenow={score}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`Risk score ${score} out of 100`}
    >
      <div className="relative flex h-28 w-28 items-center justify-center">
        <svg className="h-28 w-28 -rotate-90" viewBox="0 0 108 108" aria-hidden="true">
          <circle
            cx="54"
            cy="54"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="10"
            className="text-slate-300/65 dark:text-slate-700/80"
          />
          <circle
            cx="54"
            cy="54"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className={`${strokeClass} transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-extrabold leading-none text-slate-900 dark:text-white">
            {score}
          </span>
          <span className="text-[13px] font-bold text-slate-600 dark:text-slate-300 mt-0.5">
            / 100
          </span>
        </div>
      </div>
      <p className="mt-1 text-[13px] font-semibold text-slate-700 dark:text-slate-300">
        Confidence: <strong className="uppercase">{confidence}</strong>
      </p>
    </div>
  );
}

export function ResultCard({
  result,
  inputType,
  submittedSnippet,
}: ResultCardProps) {
  const [copied, setCopied] = useState(false);

  const verdictConfig = {
    SCAM: {
      label: "LIKELY A SCAM — STOP!",
      shortLabel: "SCAM",
      glowClass:
        "border-red-500/75 shadow-[0_0_38px_-8px_rgba(239,68,68,0.45)]",
      badgeBg: "bg-red-700 text-white",
      text: "text-red-900 dark:text-red-100",
      ringColor: "text-red-600 dark:text-red-400",
      Icon: ShieldAlert,
    },
    SUSPICIOUS: {
      label: "SUSPICIOUS — BE CAREFUL",
      shortLabel: "SUSPICIOUS",
      glowClass:
        "border-amber-500/80 shadow-[0_0_38px_-8px_rgba(245,158,11,0.45)]",
      badgeBg: "bg-amber-600 text-white",
      text: "text-amber-950 dark:text-amber-100",
      ringColor: "text-amber-500 dark:text-amber-400",
      Icon: AlertTriangle,
    },
    "LIKELY SAFE": {
      label: "LIKELY SAFE — STILL STAY ALERT",
      shortLabel: "LIKELY SAFE",
      glowClass:
        "border-emerald-500/75 shadow-[0_0_38px_-8px_rgba(16,185,129,0.4)]",
      badgeBg: "bg-emerald-700 text-white",
      text: "text-emerald-950 dark:text-emerald-100",
      ringColor: "text-emerald-600 dark:text-emerald-400",
      Icon: ShieldCheck,
    },
  }[result.verdict];

  const VerdictIcon = verdictConfig.Icon;

  const buildReportText = () => {
    const flags =
      result.redFlags.length > 0
        ? result.redFlags.map((f) => `- "${f.quote}": ${f.explanation}`).join("\n")
        : "- No specific red flags recorded.";
    const scoreText =
      result.riskScore !== null ? `${result.riskScore}/100` : "Not scored (image offline)";
    return [
      "ScamSense Suspected Fraud Summary",
      `Verdict: ${result.verdict} (Risk Score: ${scoreText})`,
      `Category: ${result.scamType}`,
      `Channel: ${inputType}`,
      `Sample checked: "${submittedSnippet.slice(0, 240)}"`,
      "",
      "Warning Signs:",
      flags,
      "",
      "Checked via ScamSense. Report cyber fraud in India at 1930 or https://cybercrime.gov.in",
    ].join("\n");
  };

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(buildReportText());
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      setCopied(false);
    }
  };

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `⚠️ Family Safety Alert (checked on ScamSense):\nBe careful! I just checked a ${result.scamType} message/call and it was flagged as ${result.verdict}${
      result.riskScore !== null ? ` (${result.riskScore}/100 risk)` : ""
    }.\n\nReminder: Never share OTP/PIN, never pay for 'digital arrest', and never click unknown KYC/parcel links.\nIf anything happens, call 1930 or visit cybercrime.gov.in.`
  )}`;

  return (
    <section
      aria-live="assertive"
      aria-label="Scam check result"
      className={`glass-subcard glass-subcard-hover result-card-enter border-2 ${verdictConfig.glowClass} p-5 sm:p-6 space-y-5`}
    >
      {/* Calm Info Note for Quick Check / Offline Mode */}
      {result.mode === "offline" && (
        <div
          role="status"
          className="glass-readable flex items-start gap-3 px-4 py-3 text-sm sm:text-base text-slate-800 dark:text-slate-200"
        >
          <Info
            className="h-5 w-5 shrink-0 mt-0.5 text-teal-700 dark:text-cyan-300"
            aria-hidden="true"
          />
          <p>
            {result.offlineNotice ||
              "Quick check mode: our deep AI check is unavailable right now, so this result comes from our built-in scam checks. It is still a useful warning. When in doubt, verify with your bank's official app."}
          </p>
        </div>
      )}

      {/* Top Verdict Banner */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div
            className={`rounded-2xl p-3.5 ${verdictConfig.badgeBg} shrink-0 shadow-md`}
            aria-hidden="true"
          >
            <VerdictIcon className="h-8 w-8" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[13px] font-extrabold tracking-wide ${verdictConfig.badgeBg}`}
              >
                <VerdictIcon className="h-4 w-4" aria-hidden="true" />
                {verdictConfig.shortLabel}
              </span>
              <span className="glass-readable inline-flex items-center rounded-full px-3.5 py-1 text-[13px] font-bold text-slate-900 dark:text-slate-100">
                {result.scamType}
              </span>
            </div>
            <h2
              className={`mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight ${verdictConfig.text}`}
            >
              {verdictConfig.label}
            </h2>
          </div>
        </div>

        <RiskRingGauge
          score={result.riskScore}
          strokeClass={verdictConfig.ringColor}
          confidence={result.confidence}
        />
      </div>

      {/* Plain-English Summary */}
      <div className="glass-readable px-4 py-3.5">
        <p className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          {result.reasoningSummary}
        </p>
      </div>

      {/* Why we think so */}
      {result.redFlags.length > 0 && (
        <div className="glass-readable p-4 sm:p-5 space-y-3">
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
            Why we think so
          </h3>
          <ul className="space-y-3">
            {result.redFlags.map((flag, idx) => (
              <li
                key={`${flag.quote}-${idx}`}
                style={{ animationDelay: `${idx * 80}ms` }}
                className="animate-flag-in rounded-2xl border border-amber-500/35 bg-white/90 dark:bg-slate-900/80 p-3.5 shadow-sm"
              >
                <span className="inline-block rounded-lg border border-amber-500/50 bg-amber-100 dark:bg-amber-500/20 px-2.5 py-1 font-mono text-sm sm:text-base font-bold text-amber-950 dark:text-amber-200 break-words">
                  &ldquo;{flag.quote}&rdquo;
                </span>
                <p className="mt-2 text-base text-slate-800 dark:text-slate-200">
                  {flag.explanation}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Do Now & Do Not Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="glass-readable p-4 sm:p-5">
          <h3 className="text-lg font-extrabold text-emerald-800 dark:text-emerald-300 mb-3">
            What to do RIGHT NOW
          </h3>
          <ol className="space-y-2.5">
            {result.doNow.slice(0, 3).map((step, i) => (
              <li
                key={i}
                className="flex items-start gap-3 rounded-2xl border border-emerald-500/25 bg-white/85 dark:bg-slate-900/75 px-3.5 py-3 text-base text-slate-900 dark:text-slate-100"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-sm font-extrabold text-white shadow-sm">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="glass-readable p-4 sm:p-5">
          <h3 className="text-lg font-extrabold text-red-800 dark:text-red-300 mb-3">
            What NOT to do
          </h3>
          <ul className="space-y-2.5">
            {result.doNot.map((item, i) => (
              <li
                key={i}
                className="flex items-start gap-2.5 rounded-2xl border border-red-500/25 bg-white/85 dark:bg-slate-900/75 px-3.5 py-3 text-base text-slate-900 dark:text-slate-100"
              >
                <XCircle
                  className="h-5 w-5 shrink-0 mt-1 text-red-600 dark:text-red-400"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Honest Uncertainty */}
      <div className="glass-readable flex items-start gap-3 px-4 py-3 text-base text-slate-800 dark:text-slate-200">
        <Info
          className="h-5 w-5 shrink-0 mt-1 text-slate-700 dark:text-slate-300"
          aria-hidden="true"
        />
        <p>{result.uncertaintyNote}</p>
      </div>

      {/* India-Specific Action Buttons */}
      <div className="pt-2 border-t border-slate-300/60 dark:border-white/15 space-y-3">
        <h3 className="text-[13px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
          Report or Protect Yourself (India Helplines)
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <a
            href="tel:1930"
            className="btn-helpline-green inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full px-5 py-3 text-base font-extrabold"
          >
            <PhoneCall className="h-5 w-5 shrink-0" aria-hidden="true" />
            Call 1930 (Helpline)
          </a>

          <a
            href="https://cybercrime.gov.in"
            target="_blank"
            rel="noopener noreferrer"
            className="glass-secondary-btn inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full px-5 py-3 text-base font-bold"
          >
            <ExternalLink className="h-5 w-5 shrink-0" aria-hidden="true" />
            cybercrime.gov.in
          </a>

          <a
            href="https://sancharsaathi.gov.in/sfc/"
            target="_blank"
            rel="noopener noreferrer"
            className="glass-secondary-btn inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full px-5 py-3 text-base font-bold"
          >
            <ExternalLink className="h-5 w-5 shrink-0" aria-hidden="true" />
            Report on Chakshu
          </a>

          <button
            type="button"
            onClick={handleCopyReport}
            className="glass-secondary-btn inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full px-5 py-3 text-base font-bold cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-5 w-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                Report Copied!
              </>
            ) : (
              <>
                <Copy className="h-5 w-5" aria-hidden="true" />
                Copy Report Text
              </>
            )}
          </button>

          <a
            href={whatsappShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="glass-secondary-btn inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full px-5 py-3 text-base font-bold sm:col-span-2 lg:col-span-2"
          >
            <Share2 className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
            Share Warning with Family (WhatsApp)
          </a>
        </div>
      </div>
    </section>
  );
}
