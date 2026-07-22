"use client";

import { Check } from "lucide-react";

export default function WizardStepper({
  labels,
  currentIndex,
  maxReachedIndex,
  onStepClick,
}: {
  labels: string[];
  currentIndex: number;
  maxReachedIndex: number;
  onStepClick: (index: number) => void;
}) {
  return (
    <div className="flex items-center">
      {labels.map((label, i) => {
        const isCompleted = i < currentIndex;
        const isCurrent = i === currentIndex;
        const isReachable = i <= maxReachedIndex;
        return (
          <div key={label} className="flex flex-1 items-center last:flex-none">
            <button
              type="button"
              disabled={!isReachable}
              onClick={() => onStepClick(i)}
              className="flex flex-col items-center gap-1.5 disabled:cursor-not-allowed"
            >
              <div
                className={`font-data flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs transition-colors duration-150 ${
                  isCompleted
                    ? "border-accent bg-accent text-page"
                    : isCurrent
                    ? "border-accent text-accent"
                    : "border-border-strong bg-panel text-text-muted"
                }`}
              >
                {isCompleted ? <Check size={14} /> : i + 1}
              </div>
              <span className={`text-xs ${isCurrent ? "text-text" : "text-text-secondary"}`}>{label}</span>
            </button>
            {i < labels.length - 1 && (
              <div className={`mx-2 h-px flex-1 ${i < currentIndex ? "bg-accent" : "bg-border"}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}
