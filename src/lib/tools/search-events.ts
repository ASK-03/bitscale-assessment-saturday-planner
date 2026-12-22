import { getCuratedPlaces } from "../data/curated-places";
import type { CandidateVenue, MoodId } from "../types";

export interface SearchEventsParams {
  city: string;
  saturdayLabel: string;
  moodArchetype: MoodId;
  interests: string[];
  currency: string;
  budget: number;
  simulateFailure?: boolean;
}

export interface SearchEventsResult {
  events: CandidateVenue[];
  source: "tavily" | "serper" | "curated";
  liveEventFound: boolean;
  queryUsed: string;
  warning?: string;
}

function buildMoodQuery(city: string, mood: MoodId, saturdayLabel: string): string {
  switch (mood) {
    case "dev_builder":
      return `(site:lu.ma OR site:konfhub.com OR site:dev.events OR site:meetup.com) "${city}" developer AI tech meetup conference ${saturdayLabel}`;
    case "otaku_anime":
      return `(site:district.in OR site:bookmyshow.com OR site:animecons.com) "${city}" anime cosplay manga event`;
    case "social_electric":
      return `"${city}" standup comedy OR live indie band OR flea market Saturday`;
    case "solo_slow":
      return `"${city}" heritage walk OR pottery workshop OR art talk Saturday`;
    default:
      return `"${city}" acoustic music OR quiet art workshop OR indie film screening Saturday`;
  }
}

function estimateEventCost(mood: MoodId, currency: string): number {
  if (mood === "dev_builder") return 0;
  if (currency === "₹") return mood === "social_electric" ? 499 : 350;
  if (currency === "¥") return 1800;
  return 18;
}

function cleanEventText(raw: string): string {
  return raw
    .replace(/[#*_`>]+/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/—/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}

function mapResultsToEvents(
  items: Array<{ title: string; url: string; content?: string; snippet?: string }>,
  params: SearchEventsParams,
  source: "tavily" | "serper"
): CandidateVenue[] {
  return items.slice(0, 4).map((r, idx) => {
    const cleanTitle = cleanEventText(r.title)
      .replace(/\s*[|·-]\s*(Lu\.ma|Luma|KonfHub|Meetup|BookMyShow|District|Eventbrite|dev\.events).*$/i, "")
      .slice(0, 68)
      .trim();
    const cleanDesc = cleanEventText(
      r.content || r.snippet || "Live event discovered via web search."
    ).slice(0, 145);

    return {
      id: `${source}-evt-${idx}`,
      name: cleanTitle || "Live Saturday Event",
      neighborhood: params.city,
      category: "event",
      estimatedCost: estimateEventCost(params.moodArchetype, params.currency),
      durationMinutes: 90,
      crowdLevel:
        params.moodArchetype === "social_electric"
          ? "high"
          : params.moodArchetype === "tired"
          ? "low"
          : "medium",
      vegetarianFriendly: true,
      indoor: true,
      moodTags: [params.moodArchetype],
      interestTags: [...params.interests, "event"],
      description: cleanDesc,
      mapUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${cleanTitle || r.title} ${params.city}`
      )}`,
      eventUrl: r.url,
      source,
    };
  });
}

export async function searchMoodEvents(
  params: SearchEventsParams
): Promise<SearchEventsResult> {
  const queryUsed = buildMoodQuery(
    params.city,
    params.moodArchetype,
    params.saturdayLabel
  );

  const curatedEvents = getCuratedPlaces(
    params.city,
    params.budget,
    params.currency
  ).filter((v) => v.category === "event");

  if (params.simulateFailure) {
    return {
      events: curatedEvents,
      source: "curated",
      liveEventFound: false,
      queryUsed,
      warning: "Simulated events search failure: using curated mood event dataset.",
    };
  }

  const tavilyKey = process.env.TAVILY_API_KEY?.trim();
  if (tavilyKey) {
    try {
      const res = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: tavilyKey,
          query: queryUsed,
          max_results: 4,
          search_depth: "basic",
        }),
        signal: AbortSignal.timeout(6500),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          results?: Array<{ title: string; url: string; content?: string }>;
        };
        const events = mapResultsToEvents(data.results ?? [], params, "tavily");
        if (events.length > 0) {
          return {
            events,
            source: "tavily",
            liveEventFound: true,
            queryUsed,
          };
        }
      }
    } catch {
      // Fall through to Serper / curated
    }
  }

  const serperKey = process.env.SERPER_API_KEY?.trim();
  if (serperKey) {
    try {
      const res = await fetch("https://google.serper.dev/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": serperKey,
        },
        body: JSON.stringify({ q: queryUsed, num: 4 }),
        signal: AbortSignal.timeout(6000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          organic?: Array<{ title: string; link: string; snippet?: string }>;
        };
        const events = mapResultsToEvents(
          (data.organic ?? []).map((o) => ({
            title: o.title,
            url: o.link,
            snippet: o.snippet,
          })),
          params,
          "serper"
        );
        if (events.length > 0) {
          return {
            events,
            source: "serper",
            liveEventFound: true,
            queryUsed,
          };
        }
      }
    } catch {
      // Fall through to curated
    }
  }

  return {
    events: curatedEvents,
    source: "curated",
    liveEventFound: false,
    queryUsed,
    warning:
      "No live Tavily/Serper event key configured: using curated Saturday mood events.",
  };
}
