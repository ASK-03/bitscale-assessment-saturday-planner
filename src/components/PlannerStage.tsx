"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Car,
  Check,
  Clock,
  CloudRain,
  ExternalLink,
  Footprints,
  MapPin,
  Navigation,
  Pencil,
  RefreshCw,
  Share2,
  ShieldAlert,
  Sun,
  TrainFront,
  Wallet,
} from "lucide-react";
import type { FinalPlan, ItineraryStop, TraceStep } from "@/lib/types";
import { TraceCard } from "./TraceCard";

interface PlannerStageProps {
  plan: FinalPlan | null;
  steps: TraceStep[];
  engine: string;
  isStreaming: boolean;
  errorMessage: string | null;
  saturdayLabel: string;
  onEditInputs: () => void;
  onSimulateFailure: () => void;
  onSwapStop: (stopId: string) => void;
  onBackToHero: () => void;
}

function formatDuration(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function crowdLabel(crowd: ItineraryStop["crowdLevel"]): string {
  if (crowd === "low") return "Low Crowd";
  if (crowd === "medium") return "Moderate";
  return "Lively";
}

function formatPlanForShare(plan: FinalPlan): string {
  const stopsCost = Math.max(0, plan.totalCost - plan.transitCost);
  const lines: string[] = [
    `*${plan.title}*`,
    `${plan.city} | ${plan.saturdayLabel} | ${plan.weather.tempMaxC}°C ${plan.weather.condition}`,
    `Budget: ${plan.currency}${plan.totalCost.toLocaleString()} / ${plan.currency}${plan.budget.toLocaleString()} (Stops ${plan.currency}${stopsCost.toLocaleString()} + Transit ${plan.currency}${plan.transitCost.toLocaleString()})`,
    `Duration: ${formatDuration(plan.totalDurationMins)} (${plan.totalTransitMins}m transit)`,
    "",
  ];

  plan.stops.forEach((stop, idx) => {
    if (idx > 0 && stop.transitFromPrev) {
      const leg = stop.transitFromPrev;
      const fareText =
        leg.estimatedFare === 0 ? "Free" : `${plan.currency}${leg.estimatedFare}`;
      lines.push(
        `  -> Travel: ${leg.mode}, ~${leg.durationMins}m, est. ${fareText}`,
        `     Directions: ${leg.directionsUrl}`
      );
    }
    const costText =
      stop.estimatedCost === 0
        ? "Free"
        : `${plan.currency}${stop.estimatedCost.toLocaleString()}`;
    lines.push(
      `*${idx + 1}. ${stop.startTime} - ${stop.title}* (${costText})`,
      `   Area: ${stop.neighborhood} | ${crowdLabel(stop.crowdLevel)}`,
      `   Why: ${stop.whyItFits}`,
      `   Maps: ${stop.eventUrl || stop.mapUrl}`,
      ""
    );
  });

  lines.push(`Note: ${plan.tradeOffNote}`);
  lines.push("Planned with Saturday. AI Planner");
  return lines.join("\n");
}

export function PlannerStage({
  plan,
  steps,
  engine,
  isStreaming,
  errorMessage,
  saturdayLabel,
  onEditInputs,
  onSimulateFailure,
  onSwapStop,
  onBackToHero,
}: PlannerStageProps) {
  const [copied, setCopied] = useState(false);
  const reduce = useReducedMotion();

  const handleSharePlan = async () => {
    if (!plan) return;
    const text = formatPlanForShare(plan);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  const stopsCost = plan ? Math.max(0, plan.totalCost - plan.transitCost) : 0;
  const remainingBudget = plan ? plan.budget - plan.totalCost : 0;
  const budgetPct =
    plan && plan.budget > 0
      ? Math.min(100, Math.round((plan.totalCost / plan.budget) * 100))
      : plan && plan.totalCost === 0
      ? 0
      : 100;
  const isOverBudget = plan ? plan.totalCost > plan.budget : false;

  return (
    <motion.div
      initial={{ opacity: 0, y: reduce ? 0 : 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
      className="flex min-h-[100dvh] flex-col"
    >
      {/* Top Summary Bar */}
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DFD5] bg-[#FAF7F2]/95 px-6 py-3.5 backdrop-blur-sm md:px-10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToHero}
            className="cursor-pointer font-serif text-3xl tracking-tight text-[#18181B]"
          >
            Saturday.
          </button>
          <span className="hidden text-sm text-[#52525B] sm:inline">
            | {plan ? `${plan.city} · ${plan.saturdayLabel}` : saturdayLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {plan && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5DFD5] bg-white px-3 py-1 text-xs font-medium text-[#18181B]">
              {plan.weather.isRainy ? (
                <CloudRain className="h-3.5 w-3.5 text-sky-600" />
              ) : (
                <Sun className="h-3.5 w-3.5 text-amber-500" />
              )}
              {plan.weather.tempMaxC}°C {plan.weather.condition}
            </span>
          )}

          {plan && (
            <button
              type="button"
              onClick={handleSharePlan}
              className="btn-tactile inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#D8D0C3] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#18181B] hover:border-[#18181B]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#2F6F5E]" />
                  Copied to clipboard
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" />
                  Share Plan
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onSimulateFailure}
            disabled={isStreaming}
            className="btn-tactile inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#18181B]/25 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#18181B] hover:border-[#E85D3F] hover:text-[#E85D3F] disabled:opacity-50"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Simulate Failure
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="mx-auto grid w-full max-w-7xl flex-1 gap-6 px-5 py-8 lg:grid-cols-12 md:px-10">
        {/* Left: Streaming Trace */}
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-24">
            <TraceCard
              steps={steps}
              engine={engine}
              isStreaming={isStreaming}
            />

            {plan && plan.validationSummary.checks.length > 0 && (
              <div className="mt-4 rounded-2xl border border-[#E5DFD5] bg-white p-4">
                <p className="mb-2 font-mono text-[11px] font-medium tracking-[0.12em] text-[#71717A] uppercase">
                  Validation Checks
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {plan.validationSummary.checks.map((chk) => (
                    <span
                      key={chk}
                      className="inline-flex items-center gap-1 rounded-full bg-[#EEF5F2] px-2.5 py-1 text-[11px] font-medium text-[#2F6F5E]"
                    >
                      <Check className="h-3 w-3 shrink-0" />
                      {chk}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Itinerary */}
        <div className="lg:col-span-7">
          {errorMessage && (
            <div className="mb-4 rounded-2xl border border-[#E85D3F]/40 bg-[#FDF2EE] p-4 text-sm text-[#9A2F18]">
              {errorMessage}
            </div>
          )}

          {!plan && isStreaming && (
            <div className="space-y-4">
              <div className="h-10 w-3/4 animate-pulse rounded-xl bg-[#EAE4D9]" />
              <div className="h-24 w-full animate-pulse rounded-2xl bg-white border border-[#E5DFD5]" />
              <div className="h-36 w-full animate-pulse rounded-2xl bg-white border border-[#E5DFD5]" />
              <div className="h-36 w-full animate-pulse rounded-2xl bg-white border border-[#E5DFD5]" />
            </div>
          )}

          {plan && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-serif text-4xl tracking-tight text-[#18181B] sm:text-5xl">
                  {plan.title}
                </h1>
                <button
                  type="button"
                  onClick={onEditInputs}
                  className="btn-tactile inline-flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border border-[#18181B] bg-[#18181B] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#27272A]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Plan
                </button>
              </div>

              {/* High-Visibility Budget & Pacing Card */}
              <div className="mt-5 rounded-2xl border border-[#18181B]/15 bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-[0.14em] text-[#52525B] uppercase">
                      <Wallet className="h-3.5 w-3.5 text-[#E85D3F]" />
                      Estimated Total Spend
                    </p>
                    <p className="mt-1 flex items-baseline gap-2">
                      <span className="font-mono text-3xl font-bold tracking-tight text-[#18181B]">
                        {plan.currency}
                        {plan.totalCost.toLocaleString()}
                      </span>
                      <span className="font-mono text-sm text-[#71717A]">
                        of {plan.currency}
                        {plan.budget.toLocaleString()} budget
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`rounded-full px-3 py-1 font-mono font-semibold ${
                        isOverBudget
                          ? "bg-[#FDF2EE] text-[#C24125]"
                          : "bg-[#EEF5F2] text-[#2F6F5E]"
                      }`}
                    >
                      {isOverBudget
                        ? `Over by ${plan.currency}${Math.abs(remainingBudget).toLocaleString()}`
                        : `${plan.currency}${remainingBudget.toLocaleString()} left`}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF7F2] px-3 py-1 font-mono font-medium text-[#3F3F46]">
                      <Clock className="h-3.5 w-3.5" />
                      {formatDuration(plan.totalDurationMins)} total
                    </span>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full bg-[#F0EBE3]">
                  <div
                    className={`h-full rounded-full transition-[width] duration-300 ${
                      isOverBudget ? "bg-[#E85D3F]" : "bg-[#2F6F5E]"
                    }`}
                    style={{ width: `${budgetPct}%` }}
                  />
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-[#52525B]">
                  <span>
                    Stops: <strong className="text-[#18181B]">{plan.currency}{stopsCost.toLocaleString()}</strong>
                    {" + "}
                    Transit: <strong className="text-[#18181B]">{plan.currency}{plan.transitCost.toLocaleString()}</strong>
                  </span>
                  <span>
                    {plan.totalTransitMins}m total travel time
                  </span>
                </div>
              </div>

              {/* Trade-off / Fallback Callout */}
              <div
                className={`mt-4 rounded-2xl border p-4 ${
                  plan.isFallback
                    ? "border-[#E85D3F]/35 bg-[#FDF2EE]"
                    : "border-[#C9DFD6] bg-[#EEF5F2]"
                }`}
              >
                <p
                  className={`font-mono text-[11px] font-semibold tracking-[0.14em] uppercase ${
                    plan.isFallback ? "text-[#C24125]" : "text-[#2F6F5E]"
                  }`}
                >
                  {plan.isFallback
                    ? "Fallback Plan Activated"
                    : "Trade-off Explained"}
                </p>
                <p className="mt-1 text-sm text-[#18181B]">
                  {plan.tradeOffNote}
                </p>
              </div>

              {/* Stop Cards with A-to-B Google Maps Transit & Fare Connectors */}
              <div className="mt-5 space-y-2">
                {plan.stops.map((stop, idx) => {
                  const altCount = plan.alternates[stop.id]?.length ?? 0;
                  const leg = idx > 0 ? stop.transitFromPrev : undefined;

                  return (
                    <div key={`${stop.id}-${idx}`}>
                      {/* Point-to-point Route & Fare Connector */}
                      {leg && (
                        <div className="relative flex flex-wrap items-center justify-between gap-2 py-2.5 pl-6 pr-2">
                          <div className="absolute left-[11px] top-0 bottom-0 w-px border-l border-dashed border-[#CFC6B8]" />
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#3F3F46]">
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#DFD5C5] bg-white text-[#18181B]">
                              {leg.travelModeParam === "walking" ? (
                                <Footprints className="h-3.5 w-3.5 text-[#2F6F5E]" />
                              ) : leg.travelModeParam === "driving" ? (
                                <Car className="h-3.5 w-3.5 text-[#E85D3F]" />
                              ) : (
                                <TrainFront className="h-3.5 w-3.5 text-[#18181B]" />
                              )}
                            </span>
                            <span className="font-semibold text-[#18181B]">
                              {leg.mode}
                            </span>
                            <span className="font-mono text-[#52525B]">
                              ~{leg.durationMins} min
                            </span>
                            <span className="rounded-full bg-[#FAF0EC] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#C24125]">
                              Fare:{" "}
                              {leg.estimatedFare === 0
                                ? "Free"
                                : `${plan.currency}${leg.estimatedFare}`}
                            </span>
                            <span className="hidden text-[#71717A] sm:inline">
                              {leg.tip}
                            </span>
                          </div>

                          <a
                            href={leg.directionsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border border-[#DFD5C5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#18181B] transition hover:border-[#E85D3F] hover:text-[#E85D3F]"
                          >
                            <Navigation className="h-3 w-3" />
                            Route in Maps
                          </a>
                        </div>
                      )}

                      <motion.div
                        layout
                        initial={{ opacity: 0, y: reduce ? 0 : 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="rounded-2xl border border-[#E5DFD5] bg-white p-5 shadow-xs transition-colors hover:border-[#CFC6B8]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="rounded-full bg-[#E85D3F] px-3 py-1 font-mono text-xs font-semibold text-white">
                              {stop.startTime}
                            </span>
                            <span className="font-mono text-[11px] text-[#71717A]">
                              to {stop.endTime}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <span
                              className={`rounded-full border px-3 py-1 font-mono text-xs font-bold ${
                                stop.estimatedCost === 0
                                  ? "border-[#C9DFD6] bg-[#EEF5F2] text-[#2F6F5E]"
                                  : "border-[#18181B] bg-[#18181B] text-white"
                              }`}
                            >
                              {stop.estimatedCost === 0
                                ? "Free"
                                : `Est. ${plan.currency}${stop.estimatedCost.toLocaleString()}`}
                            </span>
                            <span className="rounded-full border border-[#E5DFD5] bg-white px-2.5 py-1 text-xs text-[#52525B]">
                              {crowdLabel(stop.crowdLevel)}
                            </span>
                          </div>
                        </div>

                        {/* Clickable Google Maps Title */}
                        <h3 className="mt-3 text-lg font-semibold text-[#18181B]">
                          <a
                            href={stop.mapUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 transition hover:text-[#E85D3F] hover:underline hover:underline-offset-4"
                          >
                            {stop.title}
                            <ExternalLink className="h-3.5 w-3.5 text-[#A1A1AA]" />
                          </a>
                        </h3>

                        {/* Clickable Google Maps Location Pin */}
                        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#71717A]">
                          <a
                            href={stop.mapUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-[#2F6F5E] underline decoration-[#C9DFD6] underline-offset-2 transition hover:text-[#1E4D40]"
                          >
                            <MapPin className="h-3.5 w-3.5" />
                            {stop.neighborhood} (Open in Google Maps)
                          </a>
                          <span>· {stop.category} · source:</span>
                          <span className="font-mono">{stop.source}</span>
                        </p>

                        <p className="mt-2.5 text-sm leading-relaxed text-[#3F3F46]">
                          <span className="font-medium text-[#18181B]">
                            Why this stop:{" "}
                          </span>
                          {stop.whyItFits}
                        </p>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#F0EBE3] pt-3">
                          <div className="flex items-center gap-3">
                            <a
                              href={stop.mapUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#52525B] underline decoration-[#CFC6B8] underline-offset-4 transition hover:text-[#18181B]"
                            >
                              Maps
                              <ExternalLink className="h-3 w-3" />
                            </a>
                            {stop.eventUrl && (
                              <a
                                href={stop.eventUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#2F6F5E] underline decoration-[#C9DFD6] underline-offset-4 transition hover:text-[#1E4D40]"
                              >
                                Event Page
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>

                          {altCount > 0 && (
                            <button
                              type="button"
                              onClick={() => onSwapStop(stop.id)}
                              title="Replace this stop with another validated option and recalculate budget and Google Maps route"
                              className="btn-tactile inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#DFD5C5] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] hover:border-[#18181B]"
                            >
                              <RefreshCw className="h-3 w-3" />
                              Swap Stop ({altCount})
                            </button>
                          )}
                        </div>
                      </motion.div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>
    </motion.div>
  );
}
