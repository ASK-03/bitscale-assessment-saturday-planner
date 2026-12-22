"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { getNextSaturday, type NextSaturdayInfo } from "@/lib/date";
import { buildTransitLeg } from "@/lib/tools/cost-travel";
import type {
  ClarifyingQuestion,
  FinalPlan,
  MoodId,
  RawPlannerRequest,
  SSEEvent,
  TraceStep,
} from "@/lib/types";
import { HeroStage } from "./HeroStage";
import { IntakeStage, type IntakeTab } from "./IntakeStage";
import { PlannerStage } from "./PlannerStage";

const PLACEHOLDER_SATURDAY: NextSaturdayInfo = {
  isoDate: "",
  badgeLabel: "NEXT SATURDAY",
  shortLabel: "Next Saturday",
  isToday: false,
};

const emptySubscribe = () => () => {};

type Stage = "hero" | "intake" | "planner";

export function SaturdayPlannerApp() {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const saturday = isClient ? getNextSaturday() : PLACEHOLDER_SATURDAY;
  const [stage, setStage] = useState<Stage>("hero");
  const [intakeTab, setIntakeTab] = useState<IntakeTab>("guided");
  const [initialMood, setInitialMood] = useState<MoodId>("tired");
  const [initialInterests, setInitialInterests] = useState<string[]>([
    "food",
    "music",
    "walks",
  ]);
  const [saturdayLabel, setSaturdayLabel] = useState<string | null>(null);

  const [steps, setSteps] = useState<TraceStep[]>([]);
  const [plan, setPlan] = useState<FinalPlan | null>(null);
  const [engine, setEngine] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [clarifyState, setClarifyState] = useState<{
    message: string;
    questions: ClarifyingQuestion[];
  } | null>(null);

  const lastPayloadRef = useRef<RawPlannerRequest | null>(null);

  const runAgent = async (payload: RawPlannerRequest) => {
    const previousStage = stage;
    const previousPlan = plan;
    const previousSteps = steps;
    lastPayloadRef.current = payload;
    setSteps([]);
    setPlan(null);
    setErrorMessage(null);
    setClarifyState(null);
    setIsStreaming(true);

    try {
      const response = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok || !response.body) {
        let serverMsg = `Server returned HTTP ${response.status}`;
        try {
          const errJson = (await response.json()) as { error?: string };
          if (errJson?.error) serverMsg = errJson.error;
        } catch {
          // Ignore non-JSON error body
        }

        if (response.status === 429) {
          toast.error("Rate limit reached", { description: serverMsg });
          setPlan(previousPlan);
          setSteps(previousSteps);
          setStage(previousStage);
          return;
        }

        if (response.status === 413 || response.status === 400) {
          toast.error("Request rejected", { description: serverMsg });
          setPlan(previousPlan);
          setSteps(previousSteps);
          setStage(previousStage);
          return;
        }

        throw new Error(serverMsg);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let switchedToPlanner = false;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          const line = frame
            .split("\n")
            .find((l) => l.startsWith("data: "));
          if (!line) continue;
          const jsonStr = line.slice(6).trim();
          if (!jsonStr) continue;

          const event = JSON.parse(jsonStr) as SSEEvent;

          if (event.type === "meta") {
            setSaturdayLabel(event.saturdayLabel);
            setEngine(event.engine);
          } else if (event.type === "trace") {
            setSteps((prev) => {
              const idx = prev.findIndex((s) => s.id === event.step.id);
              if (idx === -1) return [...prev, event.step];
              const copy = [...prev];
              copy[idx] = event.step;
              return copy;
            });
          } else if (event.type === "clarify") {
            setClarifyState({
              message: event.message,
              questions: event.questions,
            });
            setStage("intake");
          } else if (event.type === "plan") {
            setPlan(event.plan);
            setEngine(event.plan.engine);
            if (!switchedToPlanner) {
              switchedToPlanner = true;
              setStage("planner");
            }
          } else if (event.type === "error") {
            setErrorMessage(event.message);
            setStage("planner");
          }
        }
      }

      if (!switchedToPlanner) {
        setStage((curr) => (curr === "intake" ? curr : "planner"));
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to connect to agent API."
      );
      setStage("planner");
    } finally {
      setIsStreaming(false);
    }
  };

  const handleSwapStop = (stopId: string) => {
    setPlan((prev) => {
      if (!prev) return prev;
      const alts = prev.alternates[stopId];
      if (!alts || alts.length === 0) return prev;

      const idx = prev.stops.findIndex((s) => s.id === stopId);
      if (idx === -1) return prev;

      const activeIds = new Set(prev.stops.map((s) => s.id));
      const nextStop = alts.find((a) => !activeIds.has(a.id));
      if (!nextStop) return prev;

      const currentStop = prev.stops[idx];
      const remainingAlts = [
        ...alts.filter((a) => a.id !== nextStop.id && !activeIds.has(a.id)),
        currentStop,
      ];

      const newStops = [...prev.stops];
      newStops[idx] = {
        ...nextStop,
        startTime: currentStop.startTime,
        endTime: currentStop.endTime,
      };

      // Recompute incoming and outgoing Google Maps directions + fares
      if (idx > 0) {
        const before = newStops[idx - 1];
        const mins =
          before.neighborhood.toLowerCase() ===
          newStops[idx].neighborhood.toLowerCase()
            ? 10
            : 15;
        newStops[idx] = {
          ...newStops[idx],
          travelFromPrevMins: mins,
          transitFromPrev: buildTransitLeg(
            { title: before.title, neighborhood: before.neighborhood },
            {
              title: newStops[idx].title,
              neighborhood: newStops[idx].neighborhood,
            },
            prev.city,
            prev.currency,
            mins
          ),
        };
      } else {
        newStops[idx] = {
          ...newStops[idx],
          travelFromPrevMins: 0,
          transitFromPrev: undefined,
        };
      }

      if (idx + 1 < newStops.length) {
        const after = newStops[idx + 1];
        const mins =
          newStops[idx].neighborhood.toLowerCase() ===
          after.neighborhood.toLowerCase()
            ? 10
            : 15;
        newStops[idx + 1] = {
          ...after,
          travelFromPrevMins: mins,
          transitFromPrev: buildTransitLeg(
            {
              title: newStops[idx].title,
              neighborhood: newStops[idx].neighborhood,
            },
            { title: after.title, neighborhood: after.neighborhood },
            prev.city,
            prev.currency,
            mins
          ),
        };
      }

      // Clean alternate queues so no active stop ID can ever leak into another queue
      const newAlternates: typeof prev.alternates = {};
      for (const [key, list] of Object.entries(prev.alternates)) {
        if (key === stopId) continue;
        newAlternates[key] = list.filter((a) => a.id !== nextStop.id);
      }
      newAlternates[nextStop.id] = remainingAlts;

      const stopsCost = newStops.reduce((sum, s) => sum + s.estimatedCost, 0);
      const transitCost = newStops.reduce(
        (sum, s) => sum + (s.transitFromPrev?.estimatedFare ?? 0),
        0
      );
      const totalTransitMins = newStops.reduce(
        (sum, s) => sum + (s.transitFromPrev?.durationMins ?? s.travelFromPrevMins),
        0
      );
      const totalDurationMins = newStops.reduce(
        (sum, s) =>
          sum +
          s.durationMinutes +
          (s.transitFromPrev?.durationMins ?? s.travelFromPrevMins),
        0
      );

      return {
        ...prev,
        stops: newStops,
        alternates: newAlternates,
        transitCost,
        totalCost: stopsCost + transitCost,
        totalTransitMins,
        totalDurationMins,
      };
    });
  };

  return (
    <AnimatePresence mode="wait">
      {stage === "hero" && (
        <HeroStage
          key="hero"
          saturday={saturday}
          onStartGuided={() => {
            setIntakeTab("guided");
            setStage("intake");
          }}
          onPasteJson={() => {
            setIntakeTab("json");
            setStage("intake");
          }}
          onSelectSticker={(mood, interest) => {
            setInitialMood(mood);
            setInitialInterests(Array.from(new Set([interest, "food"])));
            setIntakeTab("guided");
            setStage("intake");
          }}
        />
      )}

      {stage === "intake" && (
        <IntakeStage
          key="intake"
          saturday={saturday}
          tab={intakeTab}
          onTabChange={setIntakeTab}
          initialMood={initialMood}
          initialInterests={initialInterests}
          clarifyState={clarifyState}
          isSubmitting={isStreaming}
          onBackToHero={() => {
            setClarifyState(null);
            setStage("hero");
          }}
          onDismissClarify={() => setClarifyState(null)}
          onSubmit={(payload) => {
            setStage("planner");
            void runAgent(payload);
          }}
        />
      )}

      {stage === "planner" && (
        <PlannerStage
          key="planner"
          plan={plan}
          steps={steps}
          engine={engine}
          isStreaming={isStreaming}
          errorMessage={errorMessage}
          saturdayLabel={saturdayLabel ?? saturday.shortLabel}
          onEditInputs={() => setStage("intake")}
          onSimulateFailure={() => {
            const base = lastPayloadRef.current ?? {
              city: "Bangalore",
              budget: 2000,
              available_time: "4 hours",
              mood: "tired but wants to do something fun",
              interests: ["food", "music", "walks"],
              constraints: ["vegetarian", "avoid crowded places"],
            };
            void runAgent({ ...base, simulateFailure: true });
          }}
          onSwapStop={handleSwapStop}
          onBackToHero={() => {
            setClarifyState(null);
            setStage("hero");
          }}
        />
      )}
    </AnimatePresence>
  );
}
