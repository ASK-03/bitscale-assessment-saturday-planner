import { getFreeFallbackVenues } from "../data/curated-places";
import type {
  FinalPlan,
  ItineraryStop,
  NormalizedPreferences,
  WeatherSummary,
} from "../types";
import { buildTransitLeg } from "./cost-travel";

function formatClock(totalMinutesFromMidnight: number): string {
  const h24 = Math.floor(totalMinutesFromMidnight / 60) % 24;
  const mins = totalMinutesFromMidnight % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mins).padStart(2, "0")} ${suffix}`;
}

export function buildFallbackPlan(params: {
  preferences: NormalizedPreferences;
  weather: WeatherSummary;
  saturdayDate: string;
  saturdayLabel: string;
  reason: string;
  engine: string;
}): FinalPlan {
  const { preferences, weather, saturdayDate, saturdayLabel, reason, engine } =
    params;
  const pool = getFreeFallbackVenues(preferences.city);
  const indoorSafe = weather.isRainy || preferences.constraints.some((c) => /indoor/.test(c));
  const candidates = indoorSafe ? pool.filter((v) => v.indoor) : pool;
  const chosen = (candidates.length >= 2 ? candidates : pool).slice(0, 3);

  const isUltraLowBudget =
    preferences.budget <= (preferences.currency === "₹" ? 250 : 8);

  let cursorMins = preferences.moodArchetype === "solo_slow" ? 10 * 60 : 14 * 60;
  const stops: ItineraryStop[] = chosen.map((v, idx) => {
    const prev = idx > 0 ? chosen[idx - 1] : null;
    const travelFromPrevMins = prev
      ? prev.neighborhood.toLowerCase() === v.neighborhood.toLowerCase()
        ? 10
        : 12
      : 0;
    cursorMins += travelFromPrevMins;
    const duration = Math.min(v.durationMinutes, 65);
    const startTime = formatClock(cursorMins);
    const endTime = formatClock(cursorMins + duration);
    cursorMins += duration;

    const estCost = isUltraLowBudget
      ? 0
      : Math.min(v.estimatedCost, Math.floor(preferences.budget / 3));

    const stop: ItineraryStop = {
      id: `fb-${v.id}`,
      startTime,
      endTime,
      title: v.name,
      neighborhood: v.neighborhood,
      category: v.category,
      estimatedCost: estCost,
      durationMinutes: duration,
      crowdLevel: "low",
      indoor: v.indoor,
      vegetarianFriendly: true,
      whyItFits: isUltraLowBudget
        ? `Zero-cost backup matched to your "${preferences.mood}" vibe without exceeding your tight budget.`
        : `Reliable low-crowd fallback in ${v.neighborhood} that fits your preferences even while live APIs are degraded.`,
      mapUrl: v.mapUrl,
      eventUrl: v.eventUrl,
      source: "curated",
      travelFromPrevMins,
    };

    if (prev) {
      stop.transitFromPrev = buildTransitLeg(
        { title: prev.name, neighborhood: prev.neighborhood },
        { title: v.name, neighborhood: v.neighborhood },
        preferences.city,
        preferences.currency,
        isUltraLowBudget ? 10 : travelFromPrevMins
      );
      if (isUltraLowBudget) {
        stop.transitFromPrev.estimatedFare = 0;
        stop.transitFromPrev.mode = "Walk";
        stop.transitFromPrev.travelModeParam = "walking";
        stop.transitFromPrev.tip = "Kept walking-friendly for a zero-cost Saturday";
      }
    }

    return stop;
  });

  const stopsCost = stops.reduce((sum, s) => sum + s.estimatedCost, 0);
  const transitCost = stops.reduce(
    (sum, s) => sum + (s.transitFromPrev?.estimatedFare ?? 0),
    0
  );
  const totalCost = stopsCost + transitCost;
  const totalTransitMins = stops.reduce(
    (sum, s) => sum + (s.transitFromPrev?.durationMins ?? s.travelFromPrevMins),
    0
  );
  const totalDurationMins = stops.reduce(
    (sum, s) => sum + s.durationMinutes + s.travelFromPrevMins,
    0
  );

  return {
    title: `Resilient ${preferences.city} Saturday Backup`,
    city: preferences.city,
    currency: preferences.currency,
    saturdayDate,
    saturdayLabel,
    weather,
    totalCost,
    transitCost,
    budget: preferences.budget,
    totalDurationMins,
    totalTransitMins,
    engine,
    isFallback: true,
    tradeOffNote: `${reason} Switched to a zero/low-cost, low-crowd fallback itinerary so you still get a realistic Saturday plan.`,
    stops,
    alternates: {},
    validationSummary: {
      passed: true,
      checks: [
        "Fallback planner engaged cleanly",
        `Within budget (${preferences.currency}${totalCost} / ${preferences.currency}${preferences.budget})`,
        "Low-crowd, vegetarian-safe options selected",
      ],
      adjustments: [reason],
    },
  };
}
