import {
  type ClarifyingQuestion,
  type MoodId,
  type NormalizedPreferences,
  type RawPlannerRequest,
  RawPlannerRequestSchema,
} from "../types";
import { detectCurrency } from "../data/curated-places";

export interface ParseInputResult {
  needsClarification: boolean;
  clarifyMessage?: string;
  questions: ClarifyingQuestion[];
  preferences?: NormalizedPreferences;
  partial: Partial<NormalizedPreferences>;
  inputMode: "json" | "guided" | "freetext";
}

export function classifyMood(rawMood: string): MoodId {
  const m = rawMood.toLowerCase();
  if (/(anime|manga|otaku|cosplay|comic|japan|ramen|arcade|gaming)/.test(m)) {
    return "otaku_anime";
  }
  if (
    /(dev|developer|tech|ai|builder|hack|conf|conference|code|coding|startup|meetup)/.test(
      m
    )
  ) {
    return "dev_builder";
  }
  if (/(social|electric|party|comedy|standup|energetic|lively|night)/.test(m)) {
    return "social_electric";
  }
  if (/(solo|slow|book|read|museum|gallery|pottery|calm|peaceful)/.test(m)) {
    return "solo_slow";
  }
  return "tired";
}

function parseBudgetValue(raw: number | string | undefined, city: string): number | undefined {
  if (typeof raw === "number" && Number.isFinite(raw)) return Math.max(0, Math.round(raw));
  if (typeof raw !== "string") return undefined;
  const s = raw.trim().toLowerCase();
  if (!s) return undefined;
  if (/\bfree\b|\bzero\b|\bno money\b/.test(s)) return 0;
  if (/\bflexible\b|\bany\b/.test(s)) {
    return detectCurrency(city) === "₹" ? 3000 : 80;
  }
  const match = s.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(k)?/);
  if (!match) return undefined;
  let value = Number(match[1]);
  if (match[2] === "k") value *= 1000;
  return Math.max(0, Math.round(value));
}

function parseHoursValue(raw: number | string | undefined): number | undefined {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return Math.min(12, Math.max(1.5, raw));
  }
  if (typeof raw !== "string") return undefined;
  const s = raw.trim().toLowerCase();
  if (!s) return undefined;
  if (/full\s*day|all\s*day/.test(s)) return 8;
  if (/half\s*day|afternoon|evening/.test(s)) return 4;
  const match = s.match(/(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|m|min|mins)?/);
  if (!match) return undefined;
  const num = Number(match[1]);
  const unit = match[2] || "h";
  if (unit.startsWith("m")) return Math.min(12, Math.max(1.5, Number((num / 60).toFixed(1))));
  return Math.min(12, Math.max(1.5, num));
}

function extractFromFreeText(text: string): Partial<RawPlannerRequest> {
  const lower = text.toLowerCase();
  const out: Partial<RawPlannerRequest> = {};

  const cityMatch = text.match(
    /\b(?:in|at|around|near)\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?|bangalore|bengaluru|mumbai|delhi|hyderabad|pune|chennai|tokyo|san francisco|sf|london|berlin|new york)\b/i
  );
  if (cityMatch) {
    out.city = cityMatch[1].trim();
  } else {
    const known = [
      "bangalore",
      "bengaluru",
      "mumbai",
      "delhi",
      "hyderabad",
      "pune",
      "chennai",
      "tokyo",
      "san francisco",
      "london",
      "berlin",
      "new york",
    ];
    for (const c of known) {
      if (lower.includes(c)) {
        out.city = c.replace(/\b\w/g, (ch) => ch.toUpperCase());
        break;
      }
    }
  }

  const budgetMatch = lower.match(
    /(?:under|budget|max|₹|rs\.?|inr|\$|€|£|¥)\s*(\d[\d,]*(?:\s*k)?)/i
  );
  if (budgetMatch) {
    out.budget = budgetMatch[1];
  } else if (/\bfree\b/.test(lower)) {
    out.budget = 0;
  }

  const timeMatch = lower.match(
    /(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hours|hour)|full\s*day|half\s*day/i
  );
  if (timeMatch) {
    out.available_time = timeMatch[0];
  }

  const interests: string[] = [];
  for (const kw of [
    "food",
    "music",
    "walks",
    "cafe",
    "cafes",
    "coffee",
    "tech",
    "ai",
    "dev",
    "anime",
    "manga",
    "books",
    "art",
    "comedy",
    "gaming",
  ]) {
    if (lower.includes(kw)) interests.push(kw);
  }
  if (interests.length > 0) out.interests = interests;

  const constraints: string[] = [];
  if (/\bveg(?:etarian)?\b/.test(lower)) constraints.push("vegetarian");
  if (/\bvegan\b/.test(lower)) constraints.push("vegan");
  if (/(avoid\s*crowd|no\s*crowd|quiet|less\s*crowded|not\s*crowded)/.test(lower)) {
    constraints.push("avoid crowded places");
  }
  if (/\bindoor\b/.test(lower)) constraints.push("indoor only");
  if (constraints.length > 0) out.constraints = constraints;

  if (/(dev\s*conf|tech\s*conf|hackathon|builder|ai\s*meetup)/.test(lower)) {
    out.mood = "dev conf and builder energy";
  } else if (/(anime|manga|cosplay|otaku)/.test(lower)) {
    out.mood = "anime conf and pop-culture vibe";
  } else if (/(tired|exhausted|chill|relaxed|calm|low\s*energy)/.test(lower)) {
    out.mood = "tired but wants to do something fun";
  } else if (/(party|social|electric|comedy|energetic)/.test(lower)) {
    out.mood = "social and electric";
  } else if (/(solo|alone|slow|quiet|books)/.test(lower)) {
    out.mood = "solo and slow";
  }

  return out;
}

export function parseAndCheckInput(rawInput: unknown): ParseInputResult {
  const parsed = RawPlannerRequestSchema.safeParse(rawInput ?? {});
  const raw: RawPlannerRequest = parsed.success ? parsed.data : {};

  const freeText = raw.freeText?.trim() || "";
  const hasStructuredFields = Boolean(
    raw.city || raw.budget !== undefined || raw.available_time !== undefined
  );
  const inputMode: ParseInputResult["inputMode"] = freeText && !hasStructuredFields
    ? "freetext"
    : hasStructuredFields
    ? "json"
    : "guided";

  const extracted = freeText ? extractFromFreeText(freeText) : {};
  const answers = raw.clarificationAnswers ?? {};

  const city = (answers.city || raw.city || extracted.city || "").trim();
  const rawBudget = answers.budget ?? raw.budget ?? extracted.budget;
  const rawTime =
    answers.available_time ?? raw.available_time ?? extracted.available_time;
  const moodText = (
    answers.mood ||
    raw.mood ||
    extracted.mood ||
    (freeText ? "tired but wants to do something fun" : "")
  ).trim();

  const budget = parseBudgetValue(rawBudget, city || "Bangalore");
  const availableHours = parseHoursValue(rawTime);

  const interests = Array.from(
    new Set(
      [...(raw.interests ?? []), ...(extracted.interests ?? [])]
        .map((i) => i.trim().toLowerCase())
        .filter(Boolean)
    )
  );

  const constraints = Array.from(
    new Set(
      [...(raw.constraints ?? []), ...(extracted.constraints ?? [])]
        .map((c) => c.trim().toLowerCase())
        .filter(Boolean)
    )
  );

  const partial: Partial<NormalizedPreferences> = {
    ...(city ? { city } : {}),
    ...(budget !== undefined ? { budget, currency: detectCurrency(city || "Bangalore") } : {}),
    ...(availableHours !== undefined ? { availableHours } : {}),
    ...(moodText ? { mood: moodText, moodArchetype: classifyMood(moodText) } : {}),
    interests,
    constraints,
  };

  // Clarification gate for vague free-text inputs
  const hasClarificationAnswers = Object.keys(answers).length > 0;
  const questions: ClarifyingQuestion[] = [];

  if (!hasClarificationAnswers && freeText && !hasStructuredFields) {
    if (!city) {
      questions.push({
        id: "q-city",
        field: "city",
        question: "Which city are you spending Saturday in?",
        options: ["Bangalore", "Mumbai", "Delhi", "Tokyo", "San Francisco"],
      });
    }
    if (budget === undefined && availableHours === undefined) {
      questions.push({
        id: "q-budget",
        field: "budget",
        question: "What budget feels right for this Saturday?",
        options: ["₹500", "₹2,000", "₹5,000", "Free / ₹100"],
      });
    }
    if (questions.length < 2 && !extracted.mood) {
      questions.push({
        id: "q-mood",
        field: "mood",
        question: "What kind of vibe are you craving?",
        options: [
          "Tired but fun",
          "Dev Conf & builder meetup",
          "Anime Conf & manga vibe",
          "Solo & slow",
        ],
      });
    }
  }

  if (questions.length > 0) {
    return {
      needsClarification: true,
      clarifyMessage:
        "I need a couple of quick details so I can pick real spots and events that fit you.",
      questions: questions.slice(0, 2),
      partial,
      inputMode,
    };
  }

  const finalCity = city || "Bangalore";
  const currency = detectCurrency(finalCity);
  const finalBudget =
    budget !== undefined ? budget : currency === "₹" ? 2000 : currency === "¥" ? 5000 : 60;
  const finalHours = availableHours ?? 4;
  const finalMood = moodText || "tired but wants to do something fun";
  const moodArchetype = classifyMood(finalMood);

  const defaultInterestsByMood: Record<MoodId, string[]> = {
    tired: ["food", "music", "walks"],
    dev_builder: ["tech", "ai", "coffee"],
    otaku_anime: ["anime", "manga", "food"],
    social_electric: ["comedy", "music", "food"],
    solo_slow: ["books", "walks", "art"],
  };

  return {
    needsClarification: false,
    questions: [],
    partial,
    inputMode,
    preferences: {
      city: finalCity,
      budget: finalBudget,
      currency,
      availableHours: finalHours,
      availableTimeLabel: `${finalHours} ${finalHours === 1 ? "hour" : "hours"}`,
      mood: finalMood,
      moodArchetype,
      interests:
        interests.length > 0 ? interests : defaultInterestsByMood[moodArchetype],
      constraints,
      freeText: freeText || undefined,
      simulateFailure: Boolean(raw.simulateFailure),
    },
  };
}
