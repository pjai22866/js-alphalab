"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

export interface ComboboxOption {
  value: string;
  label: string;
  group?: string;
}

export default function Combobox({
  value,
  onChange,
  options,
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  options: ComboboxOption[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value);
  const hasGroups = options.some((o) => o.group);

  const groups: { label: string | null; options: ComboboxOption[] }[] = hasGroups
    ? Array.from(new Set(options.map((o) => o.group ?? ""))).map((g) => ({
        label: g || null,
        options: options.filter((o) => (o.group ?? "") === g),
      }))
    : [{ label: null, options }];

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  function openAtCurrentValue() {
    setHighlighted(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  }

  function selectAt(index: number) {
    const opt = options[index];
    if (opt) onChange(opt.value);
    setOpen(false);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (!open) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        openAtCurrentValue();
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlighted((i) => Math.min(options.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlighted((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      selectAt(highlighted);
    }
  }

  return (
    <div ref={rootRef} className={`relative ${className}`} onKeyDown={handleKeyDown}>
      <button
        type="button"
        onClick={() => (open ? setOpen(false) : openAtCurrentValue())}
        className="flex w-full items-center justify-between gap-1 rounded border border-border bg-page px-2 py-1 text-xs transition-colors duration-150 hover:border-border-strong focus:border-border-strong focus:outline-none"
      >
        <span className="truncate">{selected?.label ?? value}</span>
        <ChevronDown size={12} className="shrink-0 text-text-muted" />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-20 mt-1 max-h-64 min-w-full overflow-y-auto rounded-md border border-border bg-card p-1 shadow-lg">
          {groups.map((group, gi) => (
            <div key={group.label ?? gi}>
              {group.label && (
                <div className="px-2 pb-1 pt-2 text-[10px] font-medium uppercase tracking-wide text-text-muted first:pt-1">
                  {group.label}
                </div>
              )}
              {group.options.map((opt) => {
                const flatIndex = options.indexOf(opt);
                const isSelected = opt.value === value;
                const isHighlighted = flatIndex === highlighted;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onMouseEnter={() => setHighlighted(flatIndex)}
                    onClick={() => selectAt(flatIndex)}
                    className={`block w-full whitespace-nowrap rounded px-2 py-1 text-left text-xs transition-colors duration-150 ${
                      isSelected
                        ? "bg-accent-pill-bg text-accent-pill-text"
                        : isHighlighted
                        ? "bg-hover text-text"
                        : "text-text-secondary"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
