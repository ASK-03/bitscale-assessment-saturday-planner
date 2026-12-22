import { CITY_COORDS, detectCurrency } from "../data/curated-places";
import type { WeatherSummary } from "../types";

export interface CityContextResult {
  city: string;
  lat: number;
  lon: number;
  currency: string;
  geocodeSource: "nominatim" | "fallback";
  weather: WeatherSummary;
  warning?: string;
}

const geocodeCache = new Map<string, { lat: number; lon: number; ts: number }>();
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours

function mapWmoCode(code: number): { label: string; rainy: boolean } {
  if (code === 0) return { label: "Clear", rainy: false };
  if (code === 1 || code === 2) return { label: "Partly Cloudy", rainy: false };
  if (code === 3) return { label: "Overcast", rainy: false };
  if (code === 45 || code === 48) return { label: "Misty", rainy: false };
  if (code >= 51 && code <= 57) return { label: "Light Drizzle", rainy: true };
  if (code >= 61 && code <= 67) return { label: "Rain Showers", rainy: true };
  if (code >= 71 && code <= 77) return { label: "Snow", rainy: true };
  if (code >= 80 && code <= 82) return { label: "Passing Showers", rainy: true };
  if (code >= 95) return { label: "Thunderstorm", rainy: true };
  return { label: "Pleasant", rainy: false };
}

export async function getCityContextAndWeather(
  city: string,
  isoDate: string,
  simulateFailure = false
): Promise<CityContextResult> {
  const key = city.trim().toLowerCase();
  const known = CITY_COORDS[key];
  const currency = detectCurrency(city);

  if (simulateFailure) {
    return {
      city,
      lat: known?.lat ?? 12.9716,
      lon: known?.lon ?? 77.5946,
      currency,
      geocodeSource: "fallback",
      warning: "Simulated live weather/geocoding outage: using cached coordinates and safe forecast.",
      weather: {
        date: isoDate,
        tempMaxC: 25,
        tempMinC: 18,
        rainProbability: 20,
        condition: "Clear (Fallback)",
        isRainy: false,
        source: "fallback",
      },
    };
  }

  let lat = known?.lat;
  let lon = known?.lon;
  let geocodeSource: "nominatim" | "fallback" = "fallback";

  const cached = geocodeCache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    lat = cached.lat;
    lon = cached.lon;
    geocodeSource = "nominatim";
  } else if (!known) {
    try {
      const geoUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
        city
      )}&limit=1`;
      const res = await fetch(geoUrl, {
        headers: {
          "User-Agent": "PerfectSaturdayPlanner/1.0 (bitscale-assessment)",
        },
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        const data = (await res.json()) as Array<{ lat: string; lon: string }>;
        if (data[0]) {
          lat = Number(data[0].lat);
          lon = Number(data[0].lon);
          geocodeCache.set(key, { lat, lon, ts: Date.now() });
          geocodeSource = "nominatim";
        }
      }
    } catch {
      // Fallback below
    }
  } else {
    geocodeCache.set(key, { lat: known.lat, lon: known.lon, ts: Date.now() });
  }

  if (lat === undefined || lon === undefined) {
    lat = 12.9716;
    lon = 77.5946;
  }

  // Fetch live Saturday forecast from Open-Meteo (free, keyless)
  try {
    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&timezone=auto&forecast_days=10`;
    const res = await fetch(weatherUrl, {
      signal: AbortSignal.timeout(5500),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        daily?: {
          time?: string[];
          temperature_2m_max?: number[];
          temperature_2m_min?: number[];
          precipitation_probability_max?: number[];
          weather_code?: number[];
        };
      };
      const times = data.daily?.time ?? [];
      let idx = times.indexOf(isoDate);
      if (idx === -1) idx = Math.min(Math.max(0, times.length - 1), 0);
      const maxC = Math.round(data.daily?.temperature_2m_max?.[idx] ?? 25);
      const minC = Math.round(data.daily?.temperature_2m_min?.[idx] ?? 18);
      const rainProb = Math.round(
        data.daily?.precipitation_probability_max?.[idx] ?? 10
      );
      const code = data.daily?.weather_code?.[idx] ?? 1;
      const mapped = mapWmoCode(code);

      return {
        city,
        lat,
        lon,
        currency,
        geocodeSource: known ? "nominatim" : geocodeSource,
        weather: {
          date: isoDate,
          tempMaxC: maxC,
          tempMinC: minC,
          rainProbability: rainProb,
          condition: mapped.label,
          isRainy: mapped.rainy || rainProb >= 55,
          source: "open-meteo",
        },
      };
    }
  } catch {
    // Graceful weather fallback
  }

  return {
    city,
    lat,
    lon,
    currency,
    geocodeSource,
    warning: "Open-Meteo timed out: using seasonal fallback forecast.",
    weather: {
      date: isoDate,
      tempMaxC: 24,
      tempMinC: 17,
      rainProbability: 15,
      condition: "Clear",
      isRainy: false,
      source: "fallback",
    },
  };
}
