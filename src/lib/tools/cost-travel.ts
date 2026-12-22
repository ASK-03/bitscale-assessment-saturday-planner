import type { ItineraryStop, TransitLeg } from "../types";

export interface CostTravelReport {
  stopsCost: number;
  transitCost: number;
  totalCost: number;
  totalStopMins: number;
  totalTransitMins: number;
  totalDurationMins: number;
  overBudget: boolean;
  budgetDelta: number;
  overTime: boolean;
  unrealisticTravel: boolean;
}

export function buildTransitLeg(
  prev: { title: string; neighborhood: string },
  curr: { title: string; neighborhood: string },
  city: string,
  currency: string,
  durationMins: number
): TransitLeg {
  const sameHood =
    prev.neighborhood.trim().toLowerCase() === curr.neighborhood.trim().toLowerCase();

  let mode: string;
  let travelModeParam: TransitLeg["travelModeParam"];
  let estimatedFare: number;
  let tip: string;

  if (sameHood || durationMins <= 10) {
    mode = "Walk";
    travelModeParam = "walking";
    estimatedFare = 0;
    tip = "Easy walk in the same neighborhood";
  } else if (durationMins <= 18) {
    if (currency === "₹") {
      mode = "Auto or Metro";
      travelModeParam = "transit";
      estimatedFare = 90;
      tip = "Short auto or metro hop to skip parking";
    } else if (currency === "¥") {
      mode = "Subway / JR";
      travelModeParam = "transit";
      estimatedFare = 220;
      tip = "Fast subway ride with IC card";
    } else if (currency === "£") {
      mode = "Tube or Bus";
      travelModeParam = "transit";
      estimatedFare = 3;
      tip = "Quick contactless Tube or bus hop";
    } else {
      mode = "Transit or Rideshare";
      travelModeParam = "transit";
      estimatedFare = 5;
      tip = "Quick transit or short rideshare hop";
    }
  } else if (currency === "₹") {
    mode = "Metro + Auto / Cab";
    travelModeParam = "driving";
    estimatedFare = 160;
    tip = "Cab or metro plus short last-mile auto";
  } else if (currency === "¥") {
    mode = "Train";
    travelModeParam = "transit";
    estimatedFare = 420;
    tip = "Direct rail hop between districts";
  } else {
    mode = "Cab / Rideshare";
    travelModeParam = "driving";
    estimatedFare = 10;
    tip = "Fastest door-to-door link between areas";
  }

  const origin = `${prev.title}, ${prev.neighborhood}, ${city}`;
  const destination = `${curr.title}, ${curr.neighborhood}, ${city}`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
    origin
  )}&destination=${encodeURIComponent(destination)}&travelmode=${travelModeParam}`;

  return {
    mode,
    travelModeParam,
    durationMins,
    estimatedFare,
    tip,
    directionsUrl,
  };
}

export function estimateCostAndTravel(
  stops: ItineraryStop[],
  budget: number,
  availableHours: number,
  currency: string
): CostTravelReport {
  let stopsCost = 0;
  let transitCost = 0;
  let totalStopMins = 0;
  let totalTransitMins = 0;

  const hopCostSameCluster =
    currency === "₹" ? 80 : currency === "¥" ? 300 : 4;
  const hopCostDiffCluster =
    currency === "₹" ? 160 : currency === "¥" ? 600 : 9;

  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i];
    stopsCost += stop.estimatedCost;
    totalStopMins += stop.durationMinutes;

    if (i > 0) {
      const prev = stops[i - 1];
      const sameHood =
        prev.neighborhood.toLowerCase() === stop.neighborhood.toLowerCase();
      const mins = stop.transitFromPrev?.durationMins ?? (stop.travelFromPrevMins || (sameHood ? 10 : 18));
      totalTransitMins += mins;
      transitCost +=
        stop.transitFromPrev !== undefined
          ? stop.transitFromPrev.estimatedFare
          : sameHood || mins <= 12
          ? hopCostSameCluster
          : hopCostDiffCluster;
    }
  }

  const totalCost = stopsCost + transitCost;
  const totalDurationMins = totalStopMins + totalTransitMins;
  const maxMins = Math.round(availableHours * 60);

  return {
    stopsCost,
    transitCost,
    totalCost,
    totalStopMins,
    totalTransitMins,
    totalDurationMins,
    overBudget: totalCost > budget,
    budgetDelta: totalCost - budget,
    overTime: totalDurationMins > maxMins + 15,
    unrealisticTravel:
      maxMins > 0 && totalTransitMins > Math.max(45, Math.round(maxMins * 0.3)),
  };
}
