"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Award,
  BookOpenCheck,
  CheckCircle2,
  RotateCcw,
  X,
  XCircle,
} from "lucide-react";
import { QUIZ_QUESTIONS } from "@/lib/samples";

interface ScamQuizProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ScamQuiz({ isOpen, onClose }: ScamQuizProps) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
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

  const q = QUIZ_QUESTIONS[currentIdx];

  const handleSelect = (idx: number) => {
    if (selectedOption !== null) return;
    setSelectedOption(idx);
    if (idx === q.correctIndex) {
      setScore((prev) => prev + 1);
    }
  };

  const handleNext = () => {
    if (currentIdx + 1 >= QUIZ_QUESTIONS.length) {
      setFinished(true);
    } else {
      setCurrentIdx((prev) => prev + 1);
      setSelectedOption(null);
    }
  };

  const handleReset = () => {
    setCurrentIdx(0);
    setSelectedOption(null);
    setScore(0);
    setFinished(false);
  };

  const isCorrect = selectedOption === q.correctIndex;

  return (
    <div
      className="modal-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quiz-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-panel modal-panel-enter my-auto w-full max-w-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 bg-[#0f172a] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <BookOpenCheck className="h-6 w-6 text-cyan-300 shrink-0" aria-hidden="true" />
            <div>
              <h2 id="quiz-modal-title" className="text-xl sm:text-2xl font-extrabold">
                Scam-Spotting Quiz
              </h2>
              <p className="text-[13px] sm:text-sm text-slate-300">
                5 quick questions to stay ahead of Indian scammers
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close scam quiz"
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="p-5 sm:p-6 max-h-[80vh] overflow-y-auto">
          {finished ? (
            <div className="text-center space-y-5 py-3">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-500/20 border border-amber-500/50 text-amber-700 dark:text-amber-300">
                <Award className="h-9 w-9" aria-hidden="true" />
              </div>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                You scored {score} out of {QUIZ_QUESTIONS.length}!
              </h3>
              <p className="glass-readable px-5 py-4 text-lg text-slate-800 dark:text-slate-200 max-w-xl mx-auto">
                {score >= 4
                  ? "Great job! You know the golden rules: no real 'digital arrest', never share OTP/PIN, and always verify before paying."
                  : "Good practice! Keep these simple rules handy and share them with parents and elders at home."}
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={handleReset}
                  className="btn-primary-dark inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full px-6 py-3 text-base font-extrabold cursor-pointer"
                >
                  <RotateCcw className="h-5 w-5" aria-hidden="true" />
                  Try Quiz Again
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="glass-secondary-btn inline-flex min-h-[52px] items-center justify-center rounded-full px-6 py-3 text-base font-bold cursor-pointer"
                >
                  Back to Checker
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-[#0f172a] px-3.5 py-1.5 text-[13px] font-bold text-white">
                  Question {currentIdx + 1} of {QUIZ_QUESTIONS.length}
                </span>
                <span className="glass-readable px-3.5 py-1 text-[13px] font-bold text-slate-900 dark:text-slate-100">
                  Score: {score}
                </span>
              </div>

              <div key={q.id} className="quiz-step-enter space-y-4">
                <p className="glass-readable px-4 py-2.5 text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-200">
                  Situation: {q.scenario}
                </p>

                <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                  {q.question}
                </h3>

                <div className="space-y-3">
                  {q.options.map((opt, idx) => {
                    const answered = selectedOption !== null;
                    const isThisCorrect = idx === q.correctIndex;
                    const isThisSelected = idx === selectedOption;

                    let styleClass = "glass-secondary-btn";
                    if (answered) {
                      if (isThisCorrect) {
                        styleClass =
                          "border-2 border-emerald-600 bg-emerald-50/95 dark:bg-emerald-950/75 text-emerald-950 dark:text-emerald-100";
                      } else if (isThisSelected) {
                        styleClass =
                          "border-2 border-red-600 bg-red-50/95 dark:bg-red-950/75 text-red-950 dark:text-red-100";
                      } else {
                        styleClass = "glass-readable opacity-70";
                      }
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSelect(idx)}
                        disabled={answered}
                        className={`min-h-[54px] w-full rounded-2xl px-4 py-3 text-left text-base font-bold transition-colors flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${styleClass}`}
                      >
                        <span>{opt}</span>
                        {answered && isThisCorrect && (
                          <CheckCircle2
                            className="h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400"
                            aria-hidden="true"
                          />
                        )}
                        {answered && isThisSelected && !isThisCorrect && (
                          <XCircle
                            className="h-6 w-6 shrink-0 text-red-600 dark:text-red-400"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedOption !== null && (
                <div
                  role="status"
                  className={`glass-readable border-2 p-4 sm:p-5 space-y-3 ${
                    isCorrect ? "border-emerald-500/80" : "border-amber-500/80"
                  }`}
                >
                  <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {isCorrect ? "Spot on!" : "Good to know:"}
                  </p>
                  <p className="text-base text-slate-800 dark:text-slate-200">
                    {q.explanation}
                  </p>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="btn-primary-dark inline-flex min-h-[48px] items-center justify-center rounded-full px-6 py-2.5 text-base font-extrabold cursor-pointer"
                  >
                    {currentIdx + 1 >= QUIZ_QUESTIONS.length
                      ? "See My Score"
                      : "Next Question"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
