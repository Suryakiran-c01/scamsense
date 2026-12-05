"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertOctagon,
  CheckCircle2,
  ExternalLink,
  PhoneCall,
  X,
} from "lucide-react";

type IncidentKind = "paid" | "otp" | "app" | "id" | "live_call";
type TimingKind = "now" | "within_hour" | "later";

interface EmergencyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const INCIDENT_OPTIONS: Array<{ id: IncidentKind; label: string }> = [
  { id: "paid", label: "I paid money (UPI, card, or bank transfer)" },
  { id: "otp", label: "I shared an OTP, PIN, CVV, or bank password" },
  { id: "app", label: "I installed an app (like AnyDesk) or clicked a link" },
  { id: "id", label: "I shared Aadhaar, PAN, or bank account details" },
  { id: "live_call", label: "I am on a 'Digital Arrest' or threatening call right now" },
];

const TIMING_OPTIONS: Array<{ id: TimingKind; label: string }> = [
  { id: "now", label: "Happening right now" },
  { id: "within_hour", label: "Within the last 1 hour" },
  { id: "later", label: "More than 1 hour ago" },
];

function getChecklist(incident: IncidentKind, timing: TimingKind): string[] {
  const steps: string[] = [];

  if (incident === "live_call") {
    steps.push(
      "Hang up or end the video call IMMEDIATELY. 'Digital arrest' does not exist in India — real police never hold people on video calls."
    );
    steps.push(
      "Tell a trusted family member right next to you or call them immediately so you are not alone."
    );
  }

  if (incident === "app") {
    steps.push(
      "Turn OFF Mobile Data and Wi-Fi right now (or switch on Airplane Mode) so the scammer cannot control your phone."
    );
    steps.push(
      "Uninstall AnyDesk, TeamViewer, QuickSupport, or any unknown .apk app you just downloaded."
    );
  }

  if (incident === "paid" || incident === "otp" || incident === "app") {
    if (timing === "now" || timing === "within_hour") {
      steps.push(
        "GOLDEN HOUR — Call 1930 RIGHT NOW (National Cyber Crime Helpline) so authorities can try to freeze the money before it is withdrawn."
      );
    } else {
      steps.push(
        "Call 1930 and file a complaint immediately at cybercrime.gov.in with your transaction ID and screenshots."
      );
    }
    steps.push(
      "Call your bank's official helpline (the number printed on the back of your debit/credit card) to BLOCK your card, UPI, and netbanking."
    );
  }

  if (incident === "otp") {
    steps.push(
      "Change your UPI PIN, netbanking password, and email password right away from a safe device."
    );
  }

  if (incident === "id") {
    steps.push(
      "Log in to myaadhaar.uidai.gov.in to lock your Aadhaar biometrics, and alert your bank if you shared account numbers."
    );
    steps.push(
      "Watch your bank SMS alerts closely for the next few days and report any suspicious call on Sanchar Saathi Chakshu."
    );
  }

  steps.push(
    "Keep screenshots of the chat, caller phone number, UPI ID, and bank SMS — you will need them for cybercrime.gov.in."
  );

  return steps;
}

export function EmergencyModal({ isOpen, onClose }: EmergencyModalProps) {
  const [incident, setIncident] = useState<IncidentKind>("paid");
  const [timing, setTiming] = useState<TimingKind>("within_hour");
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("keydown", handleKey);
      previousFocusRef.current?.focus();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const checklist = getChecklist(incident, timing);

  return (
    <div
      className="modal-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="emergency-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-panel modal-panel-enter my-auto w-full max-w-2xl border-2 border-red-500/75 overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 bg-gradient-to-r from-red-700 to-red-600 px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <AlertOctagon className="h-7 w-7 shrink-0" aria-hidden="true" />
            <div>
              <h2 id="emergency-modal-title" className="text-xl sm:text-2xl font-extrabold">
                Emergency Action Mode
              </h2>
              <p className="text-sm sm:text-base text-red-100">
                Stay calm. Quick action in the first hour helps protect your money.
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close emergency mode"
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full bg-red-900/60 hover:bg-red-950 text-white cursor-pointer"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* Question 1 */}
          <fieldset className="space-y-2.5">
            <legend className="text-lg font-extrabold text-slate-900 dark:text-white">
              1. What did you share or do?
            </legend>
            <div className="grid gap-2.5">
              {INCIDENT_OPTIONS.map((opt) => {
                const selected = incident === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setIncident(opt.id)}
                    aria-pressed={selected}
                    className={`min-h-[48px] w-full rounded-2xl border-2 px-4 py-3 text-left text-base font-bold transition-colors cursor-pointer ${
                      selected
                        ? "border-red-600 bg-red-50/95 dark:bg-red-950/75 text-red-950 dark:text-red-100"
                        : "glass-secondary-btn"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Question 2 */}
          <fieldset className="space-y-2.5">
            <legend className="text-lg font-extrabold text-slate-900 dark:text-white">
              2. When did this happen?
            </legend>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {TIMING_OPTIONS.map((opt) => {
                const selected = timing === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTiming(opt.id)}
                    aria-pressed={selected}
                    className={`min-h-[48px] rounded-2xl border-2 px-3 py-2.5 text-center text-base font-bold transition-colors cursor-pointer ${
                      selected
                        ? "border-amber-500 bg-amber-50/95 dark:bg-amber-950/70 text-amber-950 dark:text-amber-100"
                        : "glass-secondary-btn"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Tailored Checklist */}
          <div className="glass-readable border-emerald-500/50 p-4 sm:p-5 space-y-3">
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
              Your Immediate Steps
            </h3>
            <ol className="space-y-2.5">
              {checklist.map((step, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 rounded-2xl border border-emerald-500/25 bg-white/85 dark:bg-slate-900/80 px-3.5 py-2.5 text-base text-slate-900 dark:text-slate-100"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-sm font-extrabold text-white">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* Direct Emergency Buttons */}
          <div className="grid gap-3 sm:grid-cols-2">
            <a
              href="tel:1930"
              className="btn-helpline-green inline-flex min-h-[54px] items-center justify-center gap-2 rounded-full px-5 py-3 text-lg font-extrabold"
            >
              <PhoneCall className="h-5 w-5" aria-hidden="true" />
              Call 1930 Now
            </a>
            <a
              href="https://cybercrime.gov.in"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary-dark inline-flex min-h-[54px] items-center justify-center gap-2 rounded-full px-5 py-3 text-lg font-bold"
            >
              <ExternalLink className="h-5 w-5" aria-hidden="true" />
              Open cybercrime.gov.in
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
