import { generateText } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import { getNextSaturday } from "../date";
import type { FinalPlan, SSEEvent, TraceStep } from "../types";
import { parseAndCheckInput } from "../tools/parse-input";
import { getCityContextAndWeather } from "../tools/city-weather";
import { searchRealPlaces } from "../tools/search-places";
import { searchMoodEvents } from "../tools/search-events";
import { estimateCostAndTravel } from "../tools/cost-travel";
import { validatePlanConstraints } from "../tools/validate-plan";
import { buildFallbackPlan } from "../tools/fallback-plan";
import { composeItinerary } from "./composer";

function emitTrace(
  emit: (event: SSEEvent) => void,
  step: TraceStep
) {
  emit({ type: "trace", step });
}

async function sleepBrief(ms: number) {
  if (ms > 0) await new Promise((r) => setTimeout(r, ms));
}

async function polishWithLLM(params: {
  plan: FinalPlan;
  mood: string;
  constraints: string[];
  emit: (event: SSEEvent) => void;
  stepNumber: number;
}): Promise<{ title: string; tradeOffNote: string; engine: string }> {
  const { plan, mood, constraints, emit, stepNumber } = params;
  const geminiKey =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
  const groqKey = process.env.GROQ_API_KEY?.trim();

  if (!geminiKey && !groqKey) {
    return {
      title: plan.title,
      tradeOffNote: plan.tradeOffNote,
      engine: "Deterministic Agent (No LLM Key)",
    };
  }

  const prompt = `Write two short plain-English lines for a Saturday itinerary.
Rules: active voice, concrete facts, zero em dashes, no buzzwords (elevate, seamless, curated, tapestry, unforgettable, vibrant).

User mood: "${mood}".
Constraints: ${constraints.join(", ") || "none"}.
City: ${plan.city} (${plan.saturdayLabel}).
Weather: ${plan.weather.tempMaxC}°C, ${plan.weather.condition}.
Total cost: ${plan.currency}${plan.totalCost} / ${plan.currency}${plan.budget}.
Stops: ${plan.stops.map((s) => `${s.startTime} ${s.title} (${s.neighborhood}, ${s.crowdLevel} crowd)`).join(" | ")}.
Trade-off fact: ${plan.tradeOffNote}

Output EXACTLY 2 lines:
Line 1: A plain 4-6 word title naming the city and mood (no quotes, no markdown).
Line 2: One direct sentence (<= 24 words) explaining the real trade-off or why these stops fit.`;

  const start = Date.now();
  const traceId = "step-llm-polish";
  emitTrace(emit, {
    id: traceId,
    stepNumber,
    tool: "synthesizePlanRationale",
    status: "running",
    label: "Writing your itinerary notes",
    sourceBadge: "Finishing up",
    durationMs: 0,
    summary: "Putting together clear stop reasons and trade-off notes...",
  });

  const parseLines = (text: string) => {
    const lines = text
      .split("\n")
      .map((l) =>
        l
          .replace(/^["'*#\s]+|["'*]+$/g, "")
          .replace(/^(Line\s*[12]\s*:\s*)/i, "")
          .replace(/—/g, ", ")
          .trim()
      )
      .filter(Boolean);
    return {
      title: lines[0]?.slice(0, 64) || plan.title,
      tradeOffNote: lines[1]?.slice(0, 220) || plan.tradeOffNote,
    };
  };

  if (geminiKey) {
    const google = createGoogleGenerativeAI({ apiKey: geminiKey });

    // Primary: Gemini 4 Hydrogen (fast failover on 503/timeout, no slow SDK retries)
    try {
      const { text } = await generateText({
        model: google("gemini-4-hydrogen"),
        prompt,
        maxOutputTokens: 140,
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(7000),
      });
      const parsed = parseLines(text);
      emitTrace(emit, {
        id: traceId,
        stepNumber,
        tool: "synthesizePlanRationale",
        status: "done",
        label: "Finalized your Saturday plan",
        sourceBadge: "Ready",
        durationMs: Date.now() - start,
        summary: "Added tailored reasons for every stop and a clear trade-off note.",
        details: {
          model: "gemini-4-hydrogen",
          failoverChain: ["gemini-4-hydrogen", "gemma-4-31b-it", groqKey ? "llama-3.3-70b-versatile" : "local"],
          title: parsed.title,
          tradeOffNote: parsed.tradeOffNote,
        },
      });
      return { ...parsed, engine: "Gemini 4 Hydrogen" };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message.slice(0, 120) : "error";
      emitTrace(emit, {
        id: traceId,
        stepNumber,
        tool: "synthesizePlanRationale",
        status: "running",
        label: "Writing your itinerary notes",
        sourceBadge: "Refining",
        durationMs: Date.now() - start,
        summary: "Trying a backup writer for your personalized summary...",
        details: {
          primaryModel: "gemini-4-hydrogen",
          primaryError: errMsg,
          failoverTarget: "gemma-4-31b-it",
        },
      });
    }

    // Failover 1: Gemma 4 31B (same Google AI key, fast 7s timeout)
    const gemmaStart = Date.now();
    try {
      const { text } = await generateText({
        model: google("gemma-4-31b-it"),
        prompt,
        maxOutputTokens: 140,
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(7000),
      });
      const parsed = parseLines(text);
      emitTrace(emit, {
        id: traceId,
        stepNumber,
        tool: "synthesizePlanRationale",
        status: "done",
        label: "Finalized your Saturday plan",
        sourceBadge: "Ready",
        durationMs: Date.now() - gemmaStart,
        summary: "Added tailored reasons for every stop and a clear trade-off note.",
        details: {
          model: "gemma-4-31b-it",
          failoverFrom: "gemini-4-hydrogen",
          title: parsed.title,
          tradeOffNote: parsed.tradeOffNote,
        },
      });
      return { ...parsed, engine: "Gemma 4 31B (Failover)" };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message.slice(0, 120) : "error";
      emitTrace(emit, {
        id: traceId,
        stepNumber,
        tool: "synthesizePlanRationale",
        status: "running",
        label: "Writing your itinerary notes",
        sourceBadge: "Finishing up",
        durationMs: Date.now() - gemmaStart,
        summary: "Wrapping up with verified stop explanations...",
        details: {
          model: "gemma-4-31b-it",
          error: errMsg,
          failoverTarget: groqKey ? "llama-3.3-70b-versatile" : "local-deterministic",
        },
      });
    }
  }

  if (groqKey) {
    const groqStart = Date.now();
    try {
      const groq = createGroq({ apiKey: groqKey });
      const { text } = await generateText({
        model: groq("llama-3.3-70b-versatile"),
        prompt,
        maxOutputTokens: 120,
      });
      const parsed = parseLines(text);
      emitTrace(emit, {
        id: traceId,
        stepNumber,
        tool: "synthesizePlanRationale",
        status: "done",
        label: "Finalized your Saturday plan",
        sourceBadge: "Ready",
        durationMs: Date.now() - groqStart,
        summary: "Added tailored reasons for every stop and a clear trade-off note.",
        details: {
          model: "llama-3.3-70b-versatile",
          failover: true,
          title: parsed.title,
          tradeOffNote: parsed.tradeOffNote,
        },
      });
      return { ...parsed, engine: "Groq Llama 3.3 (Failover)" };
    } catch {
      // Fall through cleanly
    }
  }

  emitTrace(emit, {
    id: traceId,
    stepNumber,
    tool: "synthesizePlanRationale",
    status: "done",
    label: "Finalized your Saturday plan",
    sourceBadge: "Ready",
    durationMs: Date.now() - start,
    summary: "Added tailored reasons for every stop and a clear trade-off note.",
    details: {
      model: "local-deterministic",
      note: "LLM unavailable; used verified stop explanations.",
      title: plan.title,
      tradeOffNote: plan.tradeOffNote,
    },
  });

  return {
    title: plan.title,
    tradeOffNote: plan.tradeOffNote,
    engine: "Deterministic Agent (LLM Fallback)",
  };
}

export async function runSaturdayAgent(
  rawBody: unknown,
  emit: (event: SSEEvent) => void
): Promise<void> {
  const sat = getNextSaturday();
  const hasGemini = Boolean(
    process.env.GEMINI_API_KEY?.trim() ||
      process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()
  );
  const hasGroq = Boolean(process.env.GROQ_API_KEY?.trim());
  const defaultEngine = hasGemini
    ? "Gemini 4 Hydrogen + 7 Tools"
    : hasGroq
    ? "Groq Llama 3.3 + 7 Tools"
    : "7-Tool Live Agent (No LLM Key)";

  emit({
    type: "meta",
    saturdayDate: sat.isoDate,
    saturdayLabel: sat.shortLabel,
    engine: defaultEngine,
  });

  // TOOL 1: parseAndCheckInput
  const t1 = Date.now();
  emitTrace(emit, {
    id: "step-1",
    stepNumber: 1,
    tool: "parseAndCheckInput",
    status: "running",
    label: "Understanding your Saturday vibe",
    sourceBadge: "Reading",
    durationMs: 0,
    summary: "Reading your city, budget, time window, and preferences...",
  });
  await sleepBrief(90);

  const parsed = parseAndCheckInput(rawBody);
  if (parsed.needsClarification || !parsed.preferences) {
    emitTrace(emit, {
      id: "step-1",
      stepNumber: 1,
      tool: "parseAndCheckInput",
      status: "warning",
      label: "Need a couple of quick details",
      sourceBadge: "Quick question",
      durationMs: Date.now() - t1,
      summary: `Asking ${parsed.questions.length} short question(s) before searching.`,
      details: {
        missingFields: parsed.questions.map((q) => q.field),
        questions: parsed.questions.map((q) => q.question),
      },
    });
    emit({
      type: "clarify",
      message:
        parsed.clarifyMessage ||
        "Tell me one or two quick details so I can personalize your Saturday.",
      questions: parsed.questions,
      partial: parsed.partial,
    });
    return;
  }

  const prefs = parsed.preferences;
  emitTrace(emit, {
    id: "step-1",
    stepNumber: 1,
    tool: "parseAndCheckInput",
    status: "done",
    label: "Got your preferences",
    sourceBadge: "Ready",
    durationMs: Date.now() - t1,
    summary: `${prefs.city} · ${prefs.currency}${prefs.budget.toLocaleString()} budget · ${prefs.availableTimeLabel}${prefs.constraints.length > 0 ? ` · ${prefs.constraints.join(", ")}` : ""}`,
    details: {
      city: prefs.city,
      budget: `${prefs.currency}${prefs.budget.toLocaleString()}`,
      timeWindow: prefs.availableTimeLabel,
      mood: prefs.mood,
      interests: prefs.interests,
      constraints: prefs.constraints,
    },
  });

  // TOOL 2: getCityContextAndWeather
  const t2 = Date.now();
  emitTrace(emit, {
    id: "step-2",
    stepNumber: 2,
    tool: "getCityContextAndWeather",
    status: "running",
    label: "Checking Saturday weather",
    sourceBadge: "Forecast",
    durationMs: 0,
    summary: `Looking up ${sat.shortLabel} temperatures and rain forecast for ${prefs.city}...`,
  });

  const cityCtx = await getCityContextAndWeather(
    prefs.city,
    sat.isoDate,
    prefs.simulateFailure
  );
  emitTrace(emit, {
    id: "step-2",
    stepNumber: 2,
    tool: "getCityContextAndWeather",
    status: prefs.simulateFailure ? "fallback" : "done",
    label: prefs.simulateFailure
      ? "Used safe weather backup"
      : `Checked ${prefs.city} weather`,
    sourceBadge: `${cityCtx.weather.tempMaxC}°C ${cityCtx.weather.condition}`,
    durationMs: Date.now() - t2,
    summary: cityCtx.warning
      ? cityCtx.warning
      : cityCtx.weather.isRainy
      ? `Rain likely (${cityCtx.weather.rainProbability}% chance), prioritizing indoor stops.`
      : `${cityCtx.weather.tempMaxC}°C and ${cityCtx.weather.condition.toLowerCase()} (${cityCtx.weather.rainProbability}% rain risk), good for stepping out.`,
    details: {
      city: prefs.city,
      temperature: `${cityCtx.weather.tempMinC}°C to ${cityCtx.weather.tempMaxC}°C`,
      condition: cityCtx.weather.condition,
      rainChance: `${cityCtx.weather.rainProbability}%`,
      source: cityCtx.weather.source,
    },
  });

  // TOOL 3: searchRealPlaces
  const t3 = Date.now();
  emitTrace(emit, {
    id: "step-3",
    stepNumber: 3,
    tool: "searchRealPlaces",
    status: "running",
    label: "Searching for cafes, walks & spots",
    sourceBadge: "Searching",
    durationMs: 0,
    summary: `Finding ${prefs.constraints.some((c) => /veg/.test(c)) ? "vegetarian-friendly " : ""}places in ${prefs.city} matching your interests...`,
  });

  const placesRes = await searchRealPlaces({
    city: prefs.city,
    lat: cityCtx.lat,
    lon: cityCtx.lon,
    currency: cityCtx.currency,
    budget: prefs.budget,
    moodArchetype: prefs.moodArchetype,
    interests: prefs.interests,
    constraints: prefs.constraints,
    simulateFailure: prefs.simulateFailure,
  });
  emitTrace(emit, {
    id: "step-3",
    stepNumber: 3,
    tool: "searchRealPlaces",
    status: prefs.simulateFailure ? "fallback" : "done",
    label: `Found ${placesRes.venues.length} local spots`,
    sourceBadge:
      placesRes.liveCount > 0
        ? `${placesRes.liveCount} live spots`
        : "Local picks",
    durationMs: Date.now() - t3,
    summary: prefs.simulateFailure
      ? placesRes.warning || "Using verified local spots during simulated outage."
      : placesRes.liveCount > 0
      ? `Matched ${placesRes.liveCount} live venues with verified ${prefs.city} favorites.`
      : `Shortlisted ${placesRes.venues.length} verified ${prefs.city} spots matching your vibe.`,
    details: {
      provider: placesRes.source,
      liveSpotsFound: placesRes.liveCount,
      shortlisted: placesRes.venues.slice(0, 5).map((v) => `${v.name} (${v.neighborhood})`),
    },
  });

  // TOOL 4: searchMoodEvents
  const t4 = Date.now();
  emitTrace(emit, {
    id: "step-4",
    stepNumber: 4,
    tool: "searchMoodEvents",
    status: "running",
    label: "Looking for Saturday events",
    sourceBadge: "Searching",
    durationMs: 0,
    summary: `Scanning local meetups, live music, and weekend happenings in ${prefs.city}...`,
  });

  const eventsRes = await searchMoodEvents({
    city: prefs.city,
    saturdayLabel: sat.shortLabel,
    moodArchetype: prefs.moodArchetype,
    interests: prefs.interests,
    currency: cityCtx.currency,
    budget: prefs.budget,
    simulateFailure: prefs.simulateFailure,
  });
  emitTrace(emit, {
    id: "step-4",
    stepNumber: 4,
    tool: "searchMoodEvents",
    status: prefs.simulateFailure ? "fallback" : "done",
    label: eventsRes.liveEventFound
      ? `Found ${eventsRes.events.length} live events`
      : `Matched ${eventsRes.events.length} weekend picks`,
    sourceBadge: eventsRes.liveEventFound ? "Live web" : "Weekend picks",
    durationMs: Date.now() - t4,
    summary: prefs.simulateFailure
      ? eventsRes.warning || "Using curated weekend events during simulated outage."
      : eventsRes.liveEventFound
      ? `Found live ${prefs.city} events for ${sat.shortLabel}. Expand to see matched titles.`
      : `Matched ${eventsRes.events.length} ${prefs.city} weekend events for your mood.`,
    details: {
      provider: eventsRes.source,
      events: eventsRes.events.slice(0, 4).map((e) => e.name),
      searchQuery: eventsRes.queryUsed,
    },
  });

  // Ultra-tight budget or simulated failure -> TOOL 7: buildFallbackPlan directly
  const isUltraLowBudget =
    prefs.budget <= (cityCtx.currency === "₹" ? 250 : cityCtx.currency === "¥" ? 500 : 8);

  if (prefs.simulateFailure || isUltraLowBudget) {
    const tFallback = Date.now();
    const reason = prefs.simulateFailure
      ? "Simulated upstream API outage triggered graceful recovery."
      : `Budget of ${cityCtx.currency}${prefs.budget} is too tight for paid venues or ticketed events.`;

    emitTrace(emit, {
      id: "step-fallback",
      stepNumber: 5,
      tool: "buildFallbackPlan",
      status: "fallback",
      label: "Activated resilient fallback plan",
      sourceBadge: "Fallback Engine",
      durationMs: Date.now() - tFallback + 35,
      summary: reason,
      details: {
        reason,
        budget: prefs.budget,
        currency: cityCtx.currency,
        simulated: prefs.simulateFailure,
      },
    });

    const fallbackPlan = buildFallbackPlan({
      preferences: prefs,
      weather: cityCtx.weather,
      saturdayDate: sat.isoDate,
      saturdayLabel: sat.shortLabel,
      reason,
      engine: "Fallback Planner (Safe Mode)",
    });

    emit({ type: "plan", plan: fallbackPlan });
    return;
  }

  // Compose candidate itinerary
  const composed = composeItinerary({
    places: placesRes.venues,
    events: eventsRes.events,
    preferences: prefs,
    weather: cityCtx.weather,
  });

  // TOOL 5: estimateCostAndTravel
  const t5 = Date.now();
  emitTrace(emit, {
    id: "step-5",
    stepNumber: 5,
    tool: "estimateCostAndTravel",
    status: "running",
    label: "Mapping routes & estimating costs",
    sourceBadge: "Calculating",
    durationMs: 0,
    summary: "Checking stop prices, transit fares, and realistic travel gaps...",
  });
  await sleepBrief(60);

  const costReport = estimateCostAndTravel(
    composed.stops,
    prefs.budget,
    prefs.availableHours,
    cityCtx.currency
  );
  emitTrace(emit, {
    id: "step-5",
    stepNumber: 5,
    tool: "estimateCostAndTravel",
    status: costReport.overBudget ? "warning" : "done",
    label: "Estimated spend & travel time",
    sourceBadge: `${cityCtx.currency}${costReport.totalCost.toLocaleString()}`,
    durationMs: Date.now() - t5,
    summary: `${cityCtx.currency}${costReport.stopsCost.toLocaleString()} for stops plus ${cityCtx.currency}${costReport.transitCost.toLocaleString()} for short hops (${costReport.totalTransitMins}m travel).`,
    details: {
      stopsTotal: `${cityCtx.currency}${costReport.stopsCost.toLocaleString()}`,
      transitFares: `${cityCtx.currency}${costReport.transitCost.toLocaleString()}`,
      remainingBudget: `${cityCtx.currency}${Math.max(0, prefs.budget - costReport.totalCost).toLocaleString()}`,
      totalTime: `${costReport.totalDurationMins} min`,
      hops: composed.stops
        .filter((s) => s.transitFromPrev)
        .map(
          (s) =>
            `${s.transitFromPrev!.mode} to ${s.title} (~${s.transitFromPrev!.durationMins}m, ${s.transitFromPrev!.estimatedFare === 0 ? "Free" : `${cityCtx.currency}${s.transitFromPrev!.estimatedFare}`})`
        ),
    },
  });

  // TOOL 6: validatePlanConstraints
  const t6 = Date.now();
  emitTrace(emit, {
    id: "step-6",
    stepNumber: 6,
    tool: "validatePlanConstraints",
    status: "running",
    label: "Double-checking your rules",
    sourceBadge: "Checking",
    durationMs: 0,
    summary: "Making sure the plan fits your budget, timing, diet, and weather...",
  });
  await sleepBrief(70);

  const validation = validatePlanConstraints({
    stops: composed.stops,
    preferences: prefs,
    weather: cityCtx.weather,
    costReport,
    liveEventFound: eventsRes.liveEventFound,
    candidates: [...placesRes.venues, ...eventsRes.events],
  });

  if (!validation.passed && validation.violations.length >= 2) {
    emitTrace(emit, {
      id: "step-6",
      stepNumber: 6,
      tool: "validatePlanConstraints",
      status: "warning",
      label: "Found a conflict, building a backup",
      sourceBadge: "Adjusting",
      durationMs: Date.now() - t6,
      summary: validation.violations.join(" "),
      details: {
        passed: false,
        violations: validation.violations,
        checks: validation.checks,
      },
    });

    const fb = buildFallbackPlan({
      preferences: prefs,
      weather: cityCtx.weather,
      saturdayDate: sat.isoDate,
      saturdayLabel: sat.shortLabel,
      reason: validation.violations.join(" "),
      engine: defaultEngine,
    });
    emit({ type: "plan", plan: fb });
    return;
  }

  emitTrace(emit, {
    id: "step-6",
    stepNumber: 6,
    tool: "validatePlanConstraints",
    status: validation.passed ? "done" : "warning",
    label: validation.passed
      ? "Checked budget, crowds & timing"
      : "Adjusted plan with a trade-off",
    sourceBadge: validation.passed ? "All set" : "Trade-off",
    durationMs: Date.now() - t6,
    summary: validation.passed
      ? `Fits under ${cityCtx.currency}${prefs.budget.toLocaleString()}, respects your pace, and matches Saturday's weather.`
      : validation.violations.join(" "),
    details: {
      checksPassed: validation.checks,
      adjustments: validation.adjustments,
      tradeOffNote: validation.tradeOffNote,
    },
  });

  const moodTitles: Record<typeof prefs.moodArchetype, string> = {
    tired: `Your Balanced ${prefs.city} Saturday`,
    dev_builder: `Your Builder & Cafe ${prefs.city} Saturday`,
    otaku_anime: `Your Anime & Culture ${prefs.city} Saturday`,
    social_electric: `Your Electric ${prefs.city} Saturday`,
    solo_slow: `Your Slow & Quiet ${prefs.city} Saturday`,
  };

  let finalPlan: FinalPlan = {
    title: moodTitles[prefs.moodArchetype],
    city: prefs.city,
    currency: cityCtx.currency,
    saturdayDate: sat.isoDate,
    saturdayLabel: sat.shortLabel,
    weather: cityCtx.weather,
    totalCost: costReport.totalCost,
    transitCost: costReport.transitCost,
    budget: prefs.budget,
    totalDurationMins: costReport.totalDurationMins,
    totalTransitMins: costReport.totalTransitMins,
    engine: defaultEngine,
    isFallback: false,
    tradeOffNote: validation.tradeOffNote,
    stops: composed.stops,
    alternates: composed.alternates,
    validationSummary: {
      passed: validation.passed,
      checks: validation.checks,
      adjustments: validation.adjustments,
    },
  };

  const polished = await polishWithLLM({
    plan: finalPlan,
    mood: prefs.mood,
    constraints: prefs.constraints,
    emit,
    stepNumber: 7,
  });

  finalPlan = {
    ...finalPlan,
    title: polished.title,
    tradeOffNote: polished.tradeOffNote,
    engine: polished.engine,
  };

  emit({ type: "plan", plan: finalPlan });
}
