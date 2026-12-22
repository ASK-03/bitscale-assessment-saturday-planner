import type {
  CandidateVenue,
  ItineraryStop,
  NormalizedPreferences,
  WeatherSummary,
} from "../types";
import type { CostTravelReport } from "./cost-travel";

export interface ValidationResult {
  passed: boolean;
  violations: string[];
  checks: string[];
  adjustments: string[];
  tradeOffNote: string;
}

export function validatePlanConstraints(params: {
  stops: ItineraryStop[];
  preferences: NormalizedPreferences;
  weather: WeatherSummary;
  costReport: CostTravelReport;
  liveEventFound: boolean;
  candidates: CandidateVenue[];
}): ValidationResult {
  const { stops, preferences, weather, costReport, liveEventFound } = params;
  const violations: string[] = [];
  const checks: string[] = [];
  const adjustments: string[] = [];

  const wantsVeg = preferences.constraints.some((c) => /veg/.test(c));
  const wantsLowCrowd =
    preferences.constraints.some((c) => /crowd|quiet/.test(c)) ||
    preferences.moodArchetype === "tired";
  const wantsIndoor = preferences.constraints.some((c) => /indoor/.test(c));

  // 1. Budget check
  if (!costReport.overBudget) {
    checks.push(
      `Under budget (${preferences.currency}${costReport.totalCost.toLocaleString()} / ${preferences.currency}${preferences.budget.toLocaleString()})`
    );
  } else {
    const pct =
      preferences.budget > 0
        ? Math.round((costReport.budgetDelta / preferences.budget) * 100)
        : 100;
    if (pct <= 15 && preferences.budget > 0) {
      adjustments.push(
        `Slightly over budget by ${preferences.currency}${costReport.budgetDelta} to keep your mood match strong.`
      );
    } else {
      violations.push(
        `Exceeds budget by ${preferences.currency}${costReport.budgetDelta}.`
      );
    }
  }

  // 2. Duration & transit check
  if (!costReport.overTime && !costReport.unrealisticTravel) {
    checks.push(
      `Realistic pacing (${costReport.totalDurationMins}m incl. ${costReport.totalTransitMins}m transit)`
    );
  } else if (costReport.overTime) {
    violations.push("Total duration exceeds your available time.");
  } else if (costReport.unrealisticTravel) {
    violations.push("Cross-city transit exceeds 30% of your available time.");
  }

  // 3. Dietary check
  if (wantsVeg) {
    const nonVeg = stops.filter(
      (s) =>
        (s.category === "cafe" || s.category === "restaurant") &&
        !s.vegetarianFriendly
    );
    if (nonVeg.length === 0) {
      checks.push("100% vegetarian-friendly food stops");
    } else {
      violations.push(`Non-vegetarian stop detected: ${nonVeg[0].title}`);
    }
  }

  // 4. Crowd & energy check
  if (wantsLowCrowd) {
    const crowded = stops.filter((s) => s.crowdLevel === "high");
    if (crowded.length === 0) {
      checks.push("Low/medium crowd spots matched to your energy");
    } else {
      violations.push(`High-crowd stop detected: ${crowded[0].title}`);
    }
  }

  // 5. Weather / indoor check
  const outdoorStops = stops.filter((s) => !s.indoor);
  if ((weather.isRainy || wantsIndoor) && outdoorStops.length > 0) {
    violations.push(
      `Weather risk (${weather.condition}, ${weather.rainProbability}% rain) conflicts with outdoor stop ${outdoorStops[0].title}.`
    );
  } else if (weather.isRainy) {
    checks.push("Indoor-safe plan for rainy Saturday forecast");
    adjustments.push(
      `Swapped outdoor walks for indoor options because ${weather.condition.toLowerCase()} is forecasted (${weather.rainProbability}% rain).`
    );
  } else {
    checks.push(`Weather checked (${weather.tempMaxC}°C ${weather.condition})`);
  }

  // Build crisp, honest trade-off note
  let tradeOffNote = "";
  if (adjustments.length > 0) {
    tradeOffNote = adjustments.join(" ");
  } else if (
    preferences.moodArchetype === "dev_builder" &&
    !liveEventFound
  ) {
    tradeOffNote = `No verified live ticketed dev conf found for this exact Saturday in ${preferences.city}, so we paired a curated AI/systems builder meetup with work-friendly cafes nearby.`;
  } else if (
    preferences.moodArchetype === "otaku_anime" &&
    !liveEventFound
  ) {
    tradeOffNote = `No major anime convention is scheduled in ${preferences.city} this Saturday, so we curated a community screening, manga browse, and Japanese food stop instead.`;
  } else if (wantsLowCrowd) {
    tradeOffNote = `Skipped crowded high-volume bars and tourist hotspots to match your "${preferences.mood}" vibe, clustering all stops within short ${costReport.totalTransitMins}-minute hops.`;
  } else {
    tradeOffNote = `Grouped all ${stops.length} stops close together to keep total transit at ${costReport.totalTransitMins} minutes while leaving ${preferences.currency}${Math.max(
      0,
      preferences.budget - costReport.totalCost
    ).toLocaleString()} buffer under your cap.`;
  }

  return {
    passed: violations.length === 0,
    violations,
    checks,
    adjustments,
    tradeOffNote,
  };
}
