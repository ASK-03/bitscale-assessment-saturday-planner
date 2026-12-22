"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import type { TraceStep } from "@/lib/types";

interface TraceCardProps {
  steps: TraceStep[];
  engine: string;
  isStreaming: boolean;
}

function formatKeyLabel(key: string): string {
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (c) => c.toUpperCase())
    .trim();
}

function renderHumanValue(val: unknown): string {
  if (val === null || val === undefined) return "none";
  if (typeof val === "boolean") return val ? "Yes" : "No";
  if (typeof val === "string" || typeof val === "number") return String(val);
  if (Array.isArray(val)) {
    return val
      .map((item) =>
        typeof item === "string" ? item : JSON.stringify(item)
      )
      .join(", ");
  }
  return JSON.stringify(val);
}

export function TraceCard({ steps, engine, isStreaming }: TraceCardProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [devMode, setDevMode] = useState(false);
  const reduce = useReducedMotion();

  const totalMs = steps.reduce((sum, s) => sum + (s.durationMs || 0), 0);

  return (
    <div className="rounded-2xl border border-[#E5DFD5] bg-white p-6 shadow-xs">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#18181B]">
            {devMode ? "Agent Thinking Trace" : "How We Planned Your Day"}
          </h2>
          <p className="mt-0.5 text-xs text-[#52525B]">
            {devMode
              ? engine || "Initializing agent pipeline..."
              : isStreaming
              ? "Checking weather, local spots, and routes..."
              : steps.length > 0
              ? `Completed ${steps.length} checks in ${(totalMs / 1000).toFixed(1)}s`
              : "Starting your Saturday search..."}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isStreaming && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF5F2] px-2.5 py-1 text-[11px] font-medium text-[#2F6F5E]">
              <Loader2 className="h-3 w-3 animate-spin" />
              Live
            </span>
          )}
          <button
            type="button"
            onClick={() => setDevMode((v) => !v)}
            aria-pressed={devMode}
            title="Toggle technical tool names and JSON payloads"
            className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              devMode
                ? "border-[#18181B] bg-[#18181B] text-white"
                : "border-[#E5DFD5] bg-[#FAF7F2] text-[#52525B] hover:border-[#18181B] hover:text-[#18181B]"
            }`}
          >
            <Code2 className="h-3 w-3" />
            Dev Trace
          </button>
        </div>
      </div>

      <div className="relative space-y-3">
        {steps.length === 0 && (
          <div className="flex items-center gap-2 py-4 text-sm text-[#52525B]">
            <Loader2 className="h-4 w-4 animate-spin text-[#E85D3F]" />
            Getting started...
          </div>
        )}

        {steps.map((step, idx) => {
          const isExpanded = expandedId === step.id;
          const isLast = idx === steps.length - 1;
          const detailsObj = step.details ?? {
            status: step.status,
            source: step.sourceBadge,
            durationMs: step.durationMs,
            summary: step.summary,
          };

          return (
            <div key={step.id} className="relative flex gap-3">
              {/* Vertical connector line */}
              {!isLast && (
                <div className="absolute left-[11px] top-6 bottom-[-12px] w-px bg-[#E5DFD5]" />
              )}

              {/* Status Icon */}
              <div className="relative z-10 mt-1 shrink-0">
                {step.status === "running" && (
                  <Loader2 className="h-5 w-5 animate-spin text-[#E85D3F]" />
                )}
                {step.status === "done" && (
                  <CheckCircle2 className="h-5 w-5 text-[#2F6F5E]" />
                )}
                {step.status === "warning" && (
                  <AlertTriangle className="h-5 w-5 text-amber-600" />
                )}
                {step.status === "fallback" && (
                  <ShieldAlert className="h-5 w-5 text-[#E85D3F]" />
                )}
              </div>

              {/* Step Content */}
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => setExpandedId(isExpanded ? null : step.id)}
                  className="-mx-2 flex w-[calc(100%+16px)] cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1 text-left transition-colors hover:bg-[#FAF7F2]"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <span
                      className={
                        devMode
                          ? "truncate font-mono text-[13px] font-medium text-[#18181B]"
                          : "truncate text-[13.5px] font-semibold text-[#18181B]"
                      }
                    >
                      {devMode ? `${step.stepNumber}. ${step.tool}` : step.label}
                    </span>
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        step.status === "done"
                          ? "bg-[#EEF5F2] text-[#2F6F5E]"
                          : step.status === "running"
                          ? "bg-[#FAF0EC] text-[#E85D3F]"
                          : step.status === "fallback"
                          ? "bg-[#FDF2EE] text-[#C24125]"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {step.sourceBadge}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1 text-[11px] text-[#71717A]">
                    {devMode ? (
                      <span className="font-mono">
                        {step.durationMs > 0 ? `${step.durationMs}ms` : "..."}
                      </span>
                    ) : (
                      <span>{isExpanded ? "Hide" : "Details"}</span>
                    )}
                    {isExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5 text-[#18181B]" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </div>
                </button>

                <p className="mt-0.5 text-xs leading-relaxed text-[#52525B]">
                  {step.summary}
                </p>

                <AnimatePresence initial={false}>
                  {isExpanded &&
                    (devMode ? (
                      <motion.pre
                        initial={{ opacity: 0, y: reduce ? 0 : -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: reduce ? 0 : -4 }}
                        transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                        className="mt-2 max-h-56 overflow-auto rounded-lg border border-[#E5DFD5] bg-[#FAF7F2] p-2.5 font-mono text-[11px] leading-relaxed text-[#3F3F46]"
                      >
                        {JSON.stringify(detailsObj, null, 2)}
                      </motion.pre>
                    ) : (
                      <motion.div
                        initial={{ opacity: 0, y: reduce ? 0 : -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: reduce ? 0 : -4 }}
                        transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                        className="mt-2 space-y-1.5 rounded-xl border border-[#EFEAE0] bg-[#FAF7F2]/80 p-3 text-xs"
                      >
                        {Object.entries(detailsObj).map(([k, v]) => {
                          if (k === "searchQuery") return null;
                          return (
                            <div key={k} className="grid grid-cols-1 gap-0.5">
                              <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#71717A]">
                                {formatKeyLabel(k)}
                              </span>
                              {Array.isArray(v) ? (
                                <ul className="space-y-0.5 pl-3 text-[#18181B]">
                                  {v.map((item, i) => (
                                    <li key={i} className="list-disc leading-snug">
                                      {renderHumanValue(item)}
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <span className="leading-snug text-[#18181B]">
                                  {renderHumanValue(v)}
                                </span>
                              )}
                            </div>
                          );
                        })}
                        <p className="border-t border-[#E5DFD5] pt-1.5 font-mono text-[10px] text-[#71717A]">
                          Tool: {step.tool} · {step.durationMs}ms
                        </p>
                      </motion.div>
                    ))}
                </AnimatePresence>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
