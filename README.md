# Perfect Saturday Planner

An AI-powered Saturday planner built with Next.js App Router, TypeScript, Tailwind CSS, Framer Motion, and the Vercel AI SDK. It accepts structured JSON, guided chips, or free text, runs a 7-tool streaming pipeline with live APIs and safe fallbacks, and explains why every stop fits your budget, mood, and constraints.

## Links

- **GitHub Repository:** [github.com/ASK-03/bitscale-assessment-saturday-planner](https://github.com/ASK-03/bitscale-assessment-saturday-planner)
- **Live URL:** [https://bitscale-saturday-planner.vercel.app](https://bitscale-saturday-planner.vercel.app)

## What It Does

- **3-Stage Editorial UI:** Fanned vibe-card hero with a live mini preview, Guided / Free Text / JSON intake with a custom budget selector, and a split-screen itinerary workspace.
- **7 Modular Agent Tools:** `parseAndCheckInput`, `getCityContextAndWeather`, `searchRealPlaces`, `searchMoodEvents`, `estimateCostAndTravel`, `validatePlanConstraints`, and `buildFallbackPlan`, streamed over Server-Sent Events from `src/app/api/plan/route.ts`.
- **User-Centric Progress + `Dev Trace` Toggle:** Default view displays plain-English steps and readable details; clicking **Dev Trace** switches to tool names, latencies, and raw JSON payloads.
- **Live-First, Fallback-Safe APIs:** Runs immediately with zero keys via keyless **Open-Meteo** weather, **OSM Nominatim**, **OSM Overpass** (optional **Geoapify**), live **Tavily** mood event search (Dev Confs, Anime Confs, indie gigs), and fast **Gemini 4 Hydrogen** -> **Gemma 4 31B** -> optional **Groq** -> local deterministic failover.
- **Practical Planning Details:** Clickable Google Maps venue pins, A-to-B Google Maps directions with estimated fares, **Swap Stop** with live recalculation, **Share Plan** clipboard export, inline clarifying questions for vague inputs, and a one-click **Simulate Failure** button.

## Run Locally

```bash
git clone https://github.com/ASK-03/bitscale-assessment-saturday-planner.git
cd bitscale-assessment-saturday-planner
npm install
cp .env.example .env.local   # optional: leave blank to run with keyless APIs + curated fallback
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Quick API Test (Required Assignment JSON)

```bash
curl -N -X POST http://localhost:3000/api/plan \
  -H "Content-Type: application/json" \
  -d '{
    "city": "Bangalore",
    "budget": 2000,
    "available_time": "4 hours",
    "mood": "tired but wants to do something fun",
    "interests": ["food", "music", "walks"],
    "constraints": ["vegetarian", "avoid crowded places"]
  }'
```

## Security & Rate Limiting

- **Per-IP Rate Limiting (`POST /api/plan`):** Sliding-window limits of **5 requests/min** (burst) and **25 requests/hour** (sustained) returning HTTP `429` with `Retry-After` and `X-RateLimit-*` headers, surfaced in the UI via Sonner toast notifications.
- **Payload & Input Bounds:** Rejects bodies over **12 KB** with HTTP `413` and enforces a **1,000-character** limit on free-text inputs plus strict Zod length/array caps (`400` on invalid input).
- **Server-Only Secrets & Timeouts:** API keys stay encrypted in Vercel environment variables, never enter client JS, and every upstream call uses strict `AbortSignal.timeout` bounds (`4.5s` to `7s`).
- **HTTP Security Headers:** Configured globally in `next.config.ts` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and `Strict-Transport-Security`).

## Deploy on Vercel

1. Import `ASK-03/bitscale-assessment-saturday-planner` in [Vercel](https://vercel.com/new).
2. Add optional free API keys from `.env.example` (`GEMINI_API_KEY`, `TAVILY_API_KEY`, `GROQ_API_KEY`, `GEOAPIFY_API_KEY`, `SERPER_API_KEY`) under **Project Settings -> Environment Variables**.
3. Click **Deploy**. The streaming agent runs inside `src/app/api/plan/route.ts` on Vercel Fluid Compute (`maxDuration = 60`).

## How I Used AI Tools During the Build

I used AI coding agents to fast-track the coding process (Next.js scaffolding, boilerplate wiring, and multi-city seed data) so I could focus the 2-hour window on design taste, product features, security posture, and the AI agent workflow pattern. I owned the core architectural decisions: separating LLM reasoning from deterministic TypeScript budget and transit math, designing the failover chain (`Gemini 4 Hydrogen` -> `Gemma 4 31B` -> local, plus keyless weather and places), and adding practical touches like Google Maps A-to-B fares, user-centric progress traces, and clarifying questions. I deliberately thought through production abuse risks and used AI to implement per-IP rate limiting, payload caps, and HTTP security headers, then verified every path with live API checks before shipping.
