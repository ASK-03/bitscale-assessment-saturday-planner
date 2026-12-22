import type {
  CandidateVenue,
  ItineraryStop,
  NormalizedPreferences,
  WeatherSummary,
} from "../types";
import { buildTransitLeg } from "../tools/cost-travel";

function formatClock(totalMinutesFromMidnight: number): string {
  const h24 = Math.floor(totalMinutesFromMidnight / 60) % 24;
  const mins = totalMinutesFromMidnight % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mins).padStart(2, "0")} ${suffix}`;
}

function scoreCandidate(
  v: CandidateVenue,
  prefs: NormalizedPreferences,
  weather: WeatherSummary
): number {
  let score = 0;
  if (v.moodTags.includes(prefs.moodArchetype)) score += 35;

  const interestSet = new Set(prefs.interests.map((i) => i.toLowerCase()));
  for (const tag of v.interestTags) {
    if (interestSet.has(tag.toLowerCase())) score += 16;
  }
  if (interestSet.has(v.category)) score += 18;
  if (interestSet.has("food") && (v.category === "cafe" || v.category === "restaurant")) {
    score += 18;
  }
  if (interestSet.has("coffee") && v.category === "cafe") score += 18;
  if (interestSet.has("walks") && v.category === "walk") score += 20;
  if (interestSet.has("music") && v.category === "music") score += 24;

  const wantsVeg = prefs.constraints.some((c) => /veg/.test(c));
  const wantsLowCrowd =
    prefs.constraints.some((c) => /crowd|quiet/.test(c)) ||
    prefs.moodArchetype === "tired";
  const wantsIndoor = prefs.constraints.some((c) => /indoor/.test(c));

  if (wantsVeg && !v.vegetarianFriendly) score -= 80;
  if (wantsLowCrowd) {
    if (v.crowdLevel === "low") score += 20;
    if (v.crowdLevel === "high") score -= 60;
  }
  if ((weather.isRainy || wantsIndoor) && !v.indoor) score -= 90;

  if (v.source === "tavily" || v.source === "serper" || v.source === "geoapify") {
    score += 10;
  }
  if (v.source === "overpass") score += 6;

  // Penalize spots that alone eat > 65% of the budget
  if (prefs.budget > 0 && v.estimatedCost > prefs.budget * 0.65) {
    score -= 30;
  }

  return score;
}

function buildWhyItFits(
  v: CandidateVenue,
  prefs: NormalizedPreferences,
  weather: WeatherSummary
): string {
  const parts: string[] = [v.description];
  const extras: string[] = [];
  if (prefs.constraints.some((c) => /veg/.test(c)) && (v.category === "cafe" || v.category === "restaurant")) {
    extras.push("vegetarian-friendly");
  }
  if (v.crowdLevel === "low" && (prefs.moodArchetype === "tired" || prefs.constraints.some((c) => /crowd|quiet/.test(c)))) {
    extras.push("calm and low-crowd");
  }
  if (weather.isRainy && v.indoor) {
    extras.push("rain-safe indoor pick");
  }
  if (v.category === "event") {
    extras.push(`matched to your ${prefs.moodArchetype.replace("_", " ")} mood`);
  }
  if (extras.length > 0) {
    return `${parts[0].replace(/\.$/, "")}: ${extras.join(", ")}.`;
  }
  return parts[0];
}

function toItineraryStop(
  v: CandidateVenue,
  prefs: NormalizedPreferences,
  weather: WeatherSummary,
  startMins: number,
  travelFromPrevMins: number
): ItineraryStop {
  return {
    id: v.id,
    startTime: formatClock(startMins),
    endTime: formatClock(startMins + v.durationMinutes),
    title: v.name,
    neighborhood: v.neighborhood,
    category: v.category,
    estimatedCost: v.estimatedCost,
    durationMinutes: v.durationMinutes,
    crowdLevel: v.crowdLevel,
    indoor: v.indoor,
    vegetarianFriendly: v.vegetarianFriendly,
    whyItFits: buildWhyItFits(v, prefs, weather),
    mapUrl: v.mapUrl,
    eventUrl: v.eventUrl,
    source: v.source,
    travelFromPrevMins,
  };
}

export function composeItinerary(params: {
  places: CandidateVenue[];
  events: CandidateVenue[];
  preferences: NormalizedPreferences;
  weather: WeatherSummary;
}): { stops: ItineraryStop[]; alternates: Record<string, ItineraryStop[]> } {
  const { places, events, preferences, weather } = params;
  const all = [...events, ...places];

  const scored = all
    .map((v) => ({ v, score: scoreCandidate(v, preferences, weather) }))
    .sort((a, b) => b.score - a.score);

  const desiredCount =
    preferences.availableHours <= 2.5
      ? 2
      : preferences.availableHours <= 5.5
      ? 3
      : 4;

  const picked: CandidateVenue[] = [];
  const usedCategories = new Set<string>();
  let runningCost = 0;

  // For dev_builder / otaku_anime / social_electric, prioritize the best mood event first
  if (
    preferences.moodArchetype === "dev_builder" ||
    preferences.moodArchetype === "otaku_anime" ||
    preferences.moodArchetype === "social_electric"
  ) {
    const topEvent = scored.find((s) => s.v.category === "event" && s.score > 0);
    if (topEvent) {
      picked.push(topEvent.v);
      usedCategories.add("event");
      runningCost += topEvent.v.estimatedCost;
    }
  }

  for (const { v } of scored) {
    if (picked.length >= desiredCount) break;
    if (picked.some((p) => p.id === v.id || p.name === v.name)) continue;

    // Avoid duplicating exact category until we have variety
    const foodGroup = v.category === "cafe" || v.category === "restaurant" ? "food" : v.category;
    if (usedCategories.has(foodGroup) && picked.length < desiredCount) {
      continue;
    }

    // Keep realistic budget headroom for all inter-stop transit hops
    const perHopReserve =
      preferences.currency === "₹" ? 90 : preferences.currency === "¥" ? 220 : 5;
    const transitReserve = Math.max(0, desiredCount - 1) * perHopReserve;
    const maxBudgetForStops = Math.max(0, preferences.budget - transitReserve);
    if (preferences.budget > 0 && runningCost + v.estimatedCost > maxBudgetForStops && v.estimatedCost > 0) {
      continue;
    }

    picked.push(v);
    usedCategories.add(foodGroup);
    runningCost += v.estimatedCost;
  }

  // Fill any remaining slots if strict diversity skipped too many
  if (picked.length < Math.min(2, scored.length)) {
    for (const { v } of scored) {
      if (picked.length >= Math.min(desiredCount, scored.length)) break;
      if (picked.some((p) => p.id === v.id || p.name === v.name)) continue;
      picked.push(v);
    }
  }

  // Sort chronologically: walk/gallery -> event/cafe -> restaurant/music
  const orderWeight: Record<string, number> = {
    walk: 1,
    gallery: 1,
    bookstore: 2,
    arcade: 2,
    cafe: 2,
    event: 3,
    restaurant: 3,
    music: 4,
  };
  picked.sort((a, b) => (orderWeight[a.category] ?? 3) - (orderWeight[b.category] ?? 3));

  let cursorMins = preferences.moodArchetype === "solo_slow" ? 10 * 60 : 14 * 60;
  const stops: ItineraryStop[] = picked.map((v, idx) => {
    const prev = idx > 0 ? picked[idx - 1] : null;
    const travel = prev
      ? prev.neighborhood.toLowerCase() === v.neighborhood.toLowerCase()
        ? 10
        : 15
      : 0;
    cursorMins += travel;
    const stop = toItineraryStop(v, preferences, weather, cursorMins, travel);
    if (prev) {
      stop.transitFromPrev = buildTransitLeg(
        { title: prev.name, neighborhood: prev.neighborhood },
        { title: v.name, neighborhood: v.neighborhood },
        preferences.city,
        preferences.currency,
        travel
      );
    }
    cursorMins += v.durationMinutes;
    return stop;
  });

  // Build strictly disjoint alternates per stop so Swap Stop never creates duplicate keys
  const alternates: Record<string, ItineraryStop[]> = {};
  const usedAlternateIds = new Set<string>(picked.map((p) => p.id));

  for (const stop of stops) {
    const alts: ItineraryStop[] = [];
    for (const { v } of scored) {
      if (alts.length >= 3) break;
      if (usedAlternateIds.has(v.id)) continue;
      if (
        v.category === stop.category ||
        v.moodTags.includes(preferences.moodArchetype)
      ) {
        usedAlternateIds.add(v.id);
        alts.push({
          ...toItineraryStop(v, preferences, weather, 0, stop.travelFromPrevMins),
          startTime: stop.startTime,
          endTime: stop.endTime,
        });
      }
    }
    alternates[stop.id] = alts;
  }

  return { stops, alternates };
}
