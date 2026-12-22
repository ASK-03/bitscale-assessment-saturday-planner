import { getCuratedPlaces } from "../data/curated-places";
import type { CandidateVenue, MoodId, VenueCategory } from "../types";

export interface SearchPlacesParams {
  city: string;
  lat: number;
  lon: number;
  currency: string;
  budget: number;
  moodArchetype: MoodId;
  interests: string[];
  constraints: string[];
  simulateFailure?: boolean;
}

export interface SearchPlacesResult {
  venues: CandidateVenue[];
  source: "geoapify" | "overpass" | "curated";
  liveCount: number;
  warning?: string;
}

function mapsUrl(name: string, city: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${name} ${city}`
  )}`;
}

function estimateCost(
  category: VenueCategory,
  currency: string,
  budget: number
): number {
  if (category === "walk") return 0;
  if (category === "gallery") return currency === "₹" ? 50 : currency === "¥" ? 500 : 10;
  if (category === "bookstore") return currency === "₹" ? 300 : currency === "¥" ? 1200 : 15;
  const share = category === "cafe" ? 0.22 : category === "restaurant" ? 0.32 : 0.25;
  const cap = budget > 0 ? budget * share : currency === "₹" ? 450 : 20;
  const min = currency === "₹" ? 150 : currency === "¥" ? 600 : 8;
  return Math.max(min, Math.round(cap / 10) * 10);
}

function inferCategoryFromGeoapify(categories: string[]): VenueCategory {
  const joined = categories.join(" ").toLowerCase();
  if (joined.includes("park") || joined.includes("garden")) return "walk";
  if (joined.includes("cafe")) return "cafe";
  if (joined.includes("restaurant")) return "restaurant";
  if (joined.includes("book")) return "bookstore";
  if (joined.includes("culture") || joined.includes("museum") || joined.includes("gallery")) {
    return "gallery";
  }
  return "cafe";
}

function inferCategoryFromOsm(tags: Record<string, string | undefined>): VenueCategory {
  if (tags.leisure === "park" || tags.leisure === "garden") return "walk";
  if (tags.shop === "books") return "bookstore";
  if (tags.tourism === "gallery" || tags.tourism === "museum") return "gallery";
  if (tags.amenity === "restaurant") return "restaurant";
  return "cafe";
}

async function fetchGeoapify(
  params: SearchPlacesParams,
  apiKey: string
): Promise<CandidateVenue[]> {
  const categories =
    "catering.cafe,catering.restaurant,leisure.park,commercial.books,entertainment.culture";
  const url = `https://api.geoapify.com/v2/places?categories=${categories}&filter=circle:${params.lon},${params.lat},4500&limit=14&apiKey=${encodeURIComponent(
    apiKey
  )}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`Geoapify ${res.status}`);
  const data = (await res.json()) as {
    features?: Array<{
      properties: {
        place_id?: string;
        name?: string;
        suburb?: string;
        district?: string;
        neighbourhood?: string;
        street?: string;
        categories?: string[];
      };
    }>;
  };
  const items: CandidateVenue[] = [];
  for (const f of data.features ?? []) {
    const p = f.properties;
    if (!p?.name || p.name.length < 3) continue;
    const category = inferCategoryFromGeoapify(p.categories ?? []);
    const cats = (p.categories ?? []).join(" ").toLowerCase();
    const isVeg =
      category !== "restaurant" ||
      cats.includes("vegetarian") ||
      cats.includes("vegan") ||
      /veg|satvik|sagar|green|herb|plant|organic|cafe/i.test(p.name);

    items.push({
      id: `geo-${p.place_id ?? p.name.toLowerCase().replace(/\s+/g, "-")}`,
      name: p.name,
      neighborhood: p.neighbourhood || p.suburb || p.district || p.street || params.city,
      category,
      estimatedCost: estimateCost(category, params.currency, params.budget),
      durationMinutes: category === "restaurant" ? 75 : 60,
      crowdLevel: category === "walk" ? "low" : "medium",
      vegetarianFriendly: isVeg,
      indoor: category !== "walk",
      moodTags:
        category === "walk" || category === "gallery"
          ? ["tired", "solo_slow"]
          : category === "bookstore"
          ? ["solo_slow", "otaku_anime", "dev_builder"]
          : ["tired", "dev_builder", "social_electric", "solo_slow"],
      interestTags: [category, ...(category === "cafe" ? ["food", "coffee"] : [])],
      description: `Live Geoapify venue in ${
        p.neighbourhood || p.suburb || params.city
      } matched to your preferences.`,
      mapUrl: mapsUrl(p.name, params.city),
      source: "geoapify",
    });
  }
  return items;
}

async function fetchOverpass(params: SearchPlacesParams): Promise<CandidateVenue[]> {
  const delta = 0.025; // ~2.8km radius box for faster response
  const bbox = `${params.lat - delta},${params.lon - delta},${params.lat + delta},${params.lon + delta}`;
  const query = `[out:json][timeout:5];(node["amenity"="cafe"]["name"](${bbox});node["leisure"="park"]["name"](${bbox});node["shop"="books"]["name"](${bbox});node["tourism"~"museum|gallery"]["name"](${bbox}););out body 16;`;
  const mirrors = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
  ];

  let data: {
    elements?: Array<{
      id: number;
      tags?: Record<string, string | undefined>;
    }>;
  } | null = null;

  for (const endpoint of mirrors) {
    try {
      const url = `${endpoint}?data=${encodeURIComponent(query)}`;
      const res = await fetch(url, {
        headers: { "User-Agent": "PerfectSaturdayPlanner/1.0" },
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) continue;
      data = (await res.json()) as {
        elements?: Array<{
          id: number;
          tags?: Record<string, string | undefined>;
        }>;
      };
      if (data.elements && data.elements.length > 0) break;
    } catch {
      // Try next mirror
    }
  }

  if (!data || !data.elements || data.elements.length === 0) {
    throw new Error("All Overpass mirrors busy or empty");
  }
  const items: CandidateVenue[] = [];
  const seen = new Set<string>();
  for (const el of data.elements ?? []) {
    const tags = el.tags ?? {};
    const name = tags.name?.trim();
    if (!name || name.length < 3 || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    const category = inferCategoryFromOsm(tags);
    const isVeg =
      category !== "restaurant" ||
      tags["diet:vegetarian"] === "yes" ||
      tags["diet:vegetarian"] === "only" ||
      /veg|green|garden|plant|cafe|coffee|bakery/i.test(name);

    items.push({
      id: `osm-${el.id}`,
      name,
      neighborhood: tags["addr:suburb"] || tags["addr:neighbourhood"] || params.city,
      category,
      estimatedCost: estimateCost(category, params.currency, params.budget),
      durationMinutes: category === "restaurant" ? 75 : 60,
      crowdLevel: category === "walk" || category === "gallery" ? "low" : "medium",
      vegetarianFriendly: isVeg,
      indoor: category !== "walk",
      moodTags:
        category === "walk" || category === "gallery"
          ? ["tired", "solo_slow"]
          : category === "bookstore"
          ? ["solo_slow", "otaku_anime", "dev_builder"]
          : ["tired", "dev_builder", "solo_slow"],
      interestTags: [
        category,
        ...(category === "cafe" ? ["food", "coffee", "cafes"] : []),
        ...(category === "walk" ? ["walks", "nature"] : []),
        ...(category === "bookstore" ? ["books", "quiet"] : []),
      ],
      description: `Real OpenStreetMap ${category} in ${
        tags["addr:suburb"] || params.city
      }${tags.cuisine ? ` (${tags.cuisine})` : ""}.`,
      mapUrl: mapsUrl(name, params.city),
      source: "overpass",
    });
  }
  return items;
}

export async function searchRealPlaces(
  params: SearchPlacesParams
): Promise<SearchPlacesResult> {
  const curated = getCuratedPlaces(params.city, params.budget, params.currency).filter(
    (v) => v.category !== "event"
  );

  if (params.simulateFailure) {
    return {
      venues: curated,
      source: "curated",
      liveCount: 0,
      warning: "Simulated places API outage: switched to curated multi-city dataset.",
    };
  }

  let liveVenues: CandidateVenue[] = [];
  let source: SearchPlacesResult["source"] = "curated";
  let warning: string | undefined;

  const geoKey = process.env.GEOAPIFY_API_KEY?.trim();
  if (geoKey) {
    try {
      liveVenues = await fetchGeoapify(params, geoKey);
      if (liveVenues.length > 0) source = "geoapify";
    } catch {
      warning = "Geoapify unavailable, trying keyless OSM Overpass.";
    }
  }

  if (liveVenues.length === 0) {
    try {
      liveVenues = await fetchOverpass(params);
      if (liveVenues.length > 0) source = "overpass";
    } catch {
      warning = "Live Overpass API busy, using curated verified places.";
    }
  }

  // Combine curated rich spots first for well-known cities plus live OSM/Geoapify spots
  const dedup = new Map<string, CandidateVenue>();
  for (const v of [...curated, ...liveVenues]) {
    const k = v.name.toLowerCase();
    if (!dedup.has(k)) dedup.set(k, v);
  }

  const wantsVeg = params.constraints.some((c) => /veg/.test(c));
  const wantsLowCrowd = params.constraints.some((c) => /crowd|quiet/.test(c));

  let merged = Array.from(dedup.values());
  if (wantsVeg) {
    const vegOnly = merged.filter((v) => v.vegetarianFriendly);
    if (vegOnly.length >= 2) merged = vegOnly;
  }
  if (wantsLowCrowd) {
    const quiet = merged.filter((v) => v.crowdLevel !== "high");
    if (quiet.length >= 2) merged = quiet;
  }

  return {
    venues: merged,
    source,
    liveCount: liveVenues.length,
    warning,
  };
}
