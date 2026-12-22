"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  CheckCircle2,
  Loader2,
  MapPin,
  Navigation,
  TrainFront,
} from "lucide-react";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

const TRACE_ROWS = [
  { id: "t1", label: "Open-Meteo", meta: "24°C Clear", delayMs: 0 },
  { id: "t2", label: "Tavily Events", meta: "2 live hits", delayMs: 850 },
  { id: "t3", label: "Budget Gate", meta: "₹1,150 / ₹2,000", delayMs: 1700 },
];

export function HeroStageShow() {
  const reduce = useReducedMotion();
  // Beat 0 -> 1 -> 2 -> 3 (settled poster frame showing full result)
  const [beat, setBeat] = useState(reduce ? 3 : 3);

  useEffect(() => {
    if (reduce) return;
    let active = true;
    const timers: number[] = [];

    const runCycle = () => {
      if (!active) return;
      setBeat(1);
      timers.push(window.setTimeout(() => active && setBeat(2), 1100));
      timers.push(window.setTimeout(() => active && setBeat(3), 2200));
      timers.push(window.setTimeout(() => active && runCycle(), 6400));
    };

    const startTimer = window.setTimeout(runCycle, 1600);
    return () => {
      active = false;
      window.clearTimeout(startTimer);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [reduce]);

  const effectiveBeat = reduce ? 3 : beat;

  return (
    <motion.div
      initial={{ opacity: 0, y: reduce ? 0 : 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.22, ease: EASE_OUT }}
      aria-label="Live preview of Saturday planner agent trace and itinerary"
      className="relative mx-auto mt-10 w-full max-w-3xl overflow-hidden rounded-t-2xl border-x border-t border-[#DFD5C5] bg-white/95 text-left shadow-[0_12px_40px_rgba(24,24,27,0.06)]"
      style={{
        WebkitMaskImage:
          "linear-gradient(to bottom, #000 72%, rgba(0,0,0,0.22) 92%, transparent 100%)",
        maskImage:
          "linear-gradient(to bottom, #000 72%, rgba(0,0,0,0.22) 92%, transparent 100%)",
      }}
    >
      {/* Window Chrome */}
      <div className="flex items-center justify-between border-b border-[#EFEAE0] bg-[#FAF7F2]/80 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="font-serif text-base text-[#18181B]">Saturday.</span>
          <span className="font-mono text-[10px] text-[#71717A]">
            Bangalore · Sat
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[#EEF5F2] px-2 py-0.5 font-mono text-[10px] font-medium text-[#2F6F5E]">
            {effectiveBeat < 3 ? "Running tools" : "₹1,150 / ₹2,000"}
          </span>
        </div>
      </div>

      {/* Two-Column Mini App */}
      <div className="grid grid-cols-1 gap-4 p-4 pb-8 sm:grid-cols-12">
        {/* Left: Mini Agent Trace */}
        <div className="space-y-2 sm:col-span-5">
          <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#71717A] uppercase">
            Live Trace
          </p>
          <div className="space-y-1.5">
            {TRACE_ROWS.map((row, i) => {
              const done = effectiveBeat > i;
              const running = effectiveBeat === i;
              return (
                <div
                  key={row.id}
                  className="flex items-center justify-between rounded-lg border border-[#EFEAE0] bg-[#FAF7F2]/60 px-2.5 py-2"
                >
                  <div className="flex items-center gap-2">
                    {done ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#2F6F5E]" />
                    ) : running ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E85D3F]" />
                    ) : (
                      <span className="h-3.5 w-3.5 rounded-full border border-[#D8D0C3]" />
                    )}
                    <span className="font-mono text-[11px] font-medium text-[#18181B]">
                      {row.label}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-[#52525B]">
                    {done ? row.meta : running ? "..." : ""}
                  </span>
                </div>
              );
            })}
          </div>
          {/* Quiet filler bars near fade edge */}
          <div className="pt-1 space-y-1.5 opacity-60">
            <div className="h-2 w-4/5 rounded-full bg-[#EFEAE0]" />
            <div className="h-2 w-3/5 rounded-full bg-[#EFEAE0]" />
          </div>
        </div>

        {/* Right: Mini Itinerary */}
        <div className="space-y-2 sm:col-span-7">
          <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#71717A] uppercase">
            Sample Output
          </p>

          <motion.div
            animate={{
              opacity: effectiveBeat >= 1 ? 1 : 0.35,
              y: reduce ? 0 : effectiveBeat >= 1 ? 0 : 4,
            }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
            className="flex items-center justify-between rounded-xl border border-[#E5DFD5] bg-white px-3 py-2.5"
          >
            <div>
              <div className="flex items-center gap-1.5">
                <span className="rounded-full bg-[#E85D3F] px-2 py-0.5 font-mono text-[9px] font-semibold text-white">
                  2:00 PM
                </span>
                <span className="text-xs font-semibold text-[#18181B]">
                  Cubbon Park Trail
                </span>
              </div>
              <p className="mt-0.5 flex items-center gap-1 text-[10px] text-[#52525B]">
                <MapPin className="h-2.5 w-2.5 text-[#2F6F5E]" />
                Ashok Nagar · Shaded low-crowd walk
              </p>
            </div>
            <span className="rounded-full bg-[#EEF5F2] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#2F6F5E]">
              Free
            </span>
          </motion.div>

          {/* Mini Transit Connector */}
          <div className="flex items-center justify-between px-3 font-mono text-[10px] text-[#52525B]">
            <span className="inline-flex items-center gap-1.5">
              <TrainFront className="h-3 w-3 text-[#18181B]" />
              Auto or Metro · 12m · Est. ₹90
            </span>
            <span className="inline-flex items-center gap-1 text-[#E85D3F]">
              <Navigation className="h-2.5 w-2.5" />
              Maps
            </span>
          </div>

          <motion.div
            animate={{
              opacity: effectiveBeat >= 2 ? 1 : 0.35,
              y: reduce ? 0 : effectiveBeat >= 2 ? 0 : 4,
            }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
            className="flex items-center justify-between rounded-xl border border-[#E5DFD5] bg-white px-3 py-2.5"
          >
            <div>
              <div className="flex items-center gap-1.5">
                <span className="rounded-full bg-[#E85D3F] px-2 py-0.5 font-mono text-[9px] font-semibold text-white">
                  3:15 PM
                </span>
                <span className="text-xs font-semibold text-[#18181B]">
                  Maverick & Farmer
                </span>
              </div>
              <p className="mt-0.5 flex items-center gap-1 text-[10px] text-[#52525B]">
                <MapPin className="h-2.5 w-2.5 text-[#2F6F5E]" />
                Ulsoor · Vegetarian coffee & sourdough
              </p>
            </div>
            <span className="rounded-full bg-[#18181B] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
              ₹420
            </span>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}
