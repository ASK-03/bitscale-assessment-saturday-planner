import { z } from "zod";

export const MoodIdSchema = z.enum([
  "tired",
  "dev_builder",
  "otaku_anime",
  "social_electric",
  "solo_slow",
]);

export type MoodId = z.infer<typeof MoodIdSchema>;

export const RawPlannerRequestSchema = z.object({
  city: z.string().trim().max(80).optional(),
  budget: z
    .union([z.number().min(0).max(10_000_000), z.string().max(30)])
    .optional(),
  available_time: z
    .union([z.number().min(0.5).max(24), z.string().max(40)])
    .optional(),
  mood: z.string().trim().max(160).optional(),
  interests: z.array(z.string().trim().max(40)).max(12).optional(),
  constraints: z.array(z.string().trim().max(60)).max(12).optional(),
  freeText: z.string().trim().max(1000).optional(),
  simulateFailure: z.boolean().optional(),
  clarificationAnswers: z
    .object({
      city: z.string().max(80).optional(),
      budget: z.string().max(40).optional(),
      available_time: z.string().max(40).optional(),
      mood: z.string().max(100).optional(),
    })
    .optional(),
});

export type RawPlannerRequest = z.infer<typeof RawPlannerRequestSchema>;

export interface NormalizedPreferences {
  city: string;
  budget: number;
  currency: string;
  availableHours: number;
  availableTimeLabel: string;
  mood: string;
  moodArchetype: MoodId;
  interests: string[];
  constraints: string[];
  freeText?: string;
  simulateFailure: boolean;
}

export interface WeatherSummary {
  date: string;
  tempMaxC: number;
  tempMinC: number;
  rainProbability: number;
  condition: string;
  isRainy: boolean;
  source: "open-meteo" | "fallback";
}

export type VenueCategory =
  | "cafe"
  | "restaurant"
  | "walk"
  | "music"
  | "event"
  | "bookstore"
  | "gallery"
  | "arcade";

export type CrowdLevel = "low" | "medium" | "high";

export type DataSource = "geoapify" | "overpass" | "tavily" | "serper" | "curated";

export interface CandidateVenue {
  id: string;
  name: string;
  neighborhood: string;
  category: VenueCategory;
  estimatedCost: number;
  durationMinutes: number;
  crowdLevel: CrowdLevel;
  vegetarianFriendly: boolean;
  indoor: boolean;
  moodTags: MoodId[];
  interestTags: string[];
  description: string;
  mapUrl: string;
  eventUrl?: string;
  source: DataSource;
}

export interface TransitLeg {
  mode: string;
  travelModeParam: "walking" | "transit" | "driving";
  durationMins: number;
  estimatedFare: number;
  tip: string;
  directionsUrl: string;
}

export interface ItineraryStop {
  id: string;
  startTime: string;
  endTime: string;
  title: string;
  neighborhood: string;
  category: VenueCategory;
  estimatedCost: number;
  durationMinutes: number;
  crowdLevel: CrowdLevel;
  indoor: boolean;
  vegetarianFriendly: boolean;
  whyItFits: string;
  mapUrl: string;
  eventUrl?: string;
  source: DataSource;
  travelFromPrevMins: number;
  transitFromPrev?: TransitLeg;
}

export type TraceStatus = "running" | "done" | "warning" | "fallback";

export interface TraceStep {
  id: string;
  stepNumber: number;
  tool: string;
  status: TraceStatus;
  label: string;
  sourceBadge: string;
  durationMs: number;
  summary: string;
  details?: Record<string, unknown>;
}

export interface ClarifyingQuestion {
  id: string;
  field: "city" | "budget" | "available_time" | "mood";
  question: string;
  options: string[];
}

export interface ValidationSummary {
  passed: boolean;
  checks: string[];
  adjustments: string[];
}

export interface FinalPlan {
  title: string;
  city: string;
  currency: string;
  saturdayDate: string;
  saturdayLabel: string;
  weather: WeatherSummary;
  totalCost: number;
  transitCost: number;
  budget: number;
  totalDurationMins: number;
  totalTransitMins: number;
  engine: string;
  isFallback: boolean;
  tradeOffNote: string;
  stops: ItineraryStop[];
  alternates: Record<string, ItineraryStop[]>;
  validationSummary: ValidationSummary;
}

export type SSEEvent =
  | { type: "meta"; saturdayDate: string; saturdayLabel: string; engine: string }
  | { type: "trace"; step: TraceStep }
  | {
      type: "clarify";
      message: string;
      questions: ClarifyingQuestion[];
      partial: Partial<NormalizedPreferences>;
    }
  | { type: "plan"; plan: FinalPlan }
  | { type: "error"; message: string }
  | { type: "done" };
