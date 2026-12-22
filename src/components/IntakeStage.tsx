"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  Check,
  Clapperboard,
  Code2,
  HelpCircle,
  Smile,
  Zap,
} from "lucide-react";
import { detectCurrency } from "@/lib/data/curated-places";
import type { NextSaturdayInfo } from "@/lib/date";
import type { ClarifyingQuestion, MoodId, RawPlannerRequest } from "@/lib/types";

export type IntakeTab = "guided" | "freetext" | "json";

export const SAMPLE_BITSCALE_JSON = JSON.stringify(
  {
    city: "Bangalore",
    budget: 2000,
    available_time: "4 hours",
    mood: "tired but wants to do something fun",
    interests: ["food", "music", "walks"],
    constraints: ["vegetarian", "avoid crowded places"],
  },
  null,
  2
);

const CITIES = ["Bangalore", "Mumbai", "Delhi", "Tokyo", "SF"];
const TIME_PRESETS = ["2 hours", "4 hours", "6 hours", "Full day"];

function getBudgetPresets(currency: string): Array<{ label: string; value: number }> {
  if (currency === "₹") {
    return [
      { label: "₹500", value: 500 },
      { label: "₹2,000", value: 2000 },
      { label: "₹5,000", value: 5000 },
      { label: "₹100 Tight", value: 100 },
    ];
  }
  if (currency === "¥") {
    return [
      { label: "¥2,000", value: 2000 },
      { label: "¥6,000", value: 6000 },
      { label: "¥12,000", value: 12000 },
      { label: "¥400 Tight", value: 400 },
    ];
  }
  return [
    { label: `${currency}20`, value: 20 },
    { label: `${currency}60`, value: 60 },
    { label: `${currency}150`, value: 150 },
    { label: `${currency}5 Tight`, value: 5 },
  ];
}

const MOODS: Array<{
  id: MoodId;
  label: string;
  moodText: string;
  Icon: typeof Smile;
}> = [
  {
    id: "tired",
    label: "Tired but Fun",
    moodText: "tired but wants to do something fun",
    Icon: Smile,
  },
  {
    id: "dev_builder",
    label: "Dev & Builder · Tech Confs",
    moodText: "dev conf and builder meetup energy",
    Icon: Code2,
  },
  {
    id: "otaku_anime",
    label: "Otaku · Anime Confs",
    moodText: "anime conf and pop-culture vibe",
    Icon: Clapperboard,
  },
  {
    id: "social_electric",
    label: "Social & Electric",
    moodText: "social and electric night out",
    Icon: Zap,
  },
  {
    id: "solo_slow",
    label: "Solo & Slow",
    moodText: "solo, slow, and quiet day",
    Icon: BookOpen,
  },
];

const INTEREST_OPTIONS = [
  "Food",
  "Music",
  "Walks",
  "Tech",
  "Anime",
  "Books",
  "Art",
];
const CONSTRAINT_OPTIONS = ["Vegetarian", "Avoid Crowds", "Indoor Only"];

const SAMPLE_PROMPTS = [
  "I am bored this weekend",
  "Dev conf and quiet filter coffee in Bangalore under ₹1500",
  "Anime conf or ramen + manga afternoon in Bangalore, 4 hours",
];

interface IntakeStageProps {
  saturday: NextSaturdayInfo;
  tab: IntakeTab;
  onTabChange: (tab: IntakeTab) => void;
  initialMood: MoodId;
  initialInterests: string[];
  clarifyState: {
    message: string;
    questions: ClarifyingQuestion[];
  } | null;
  isSubmitting: boolean;
  onBackToHero: () => void;
  onSubmit: (payload: RawPlannerRequest) => void;
  onDismissClarify: () => void;
}

export function IntakeStage({
  saturday,
  tab,
  onTabChange,
  initialMood,
  initialInterests,
  clarifyState,
  isSubmitting,
  onBackToHero,
  onSubmit,
  onDismissClarify,
}: IntakeStageProps) {
  const [city, setCity] = useState("Bangalore");
  const [customCityOpen, setCustomCityOpen] = useState(false);
  const [customCity, setCustomCity] = useState("");
  const [budget, setBudget] = useState(2000);
  const [customBudgetOpen, setCustomBudgetOpen] = useState(false);
  const [customBudgetText, setCustomBudgetText] = useState("1250");
  const [availableTime, setAvailableTime] = useState("4 hours");
  const [moodId, setMoodId] = useState<MoodId>(initialMood);
  const [interests, setInterests] = useState<string[]>(
    initialInterests.length > 0 ? initialInterests : ["food", "music", "walks"]
  );
  const [constraints, setConstraints] = useState<string[]>([
    "vegetarian",
    "avoid crowded places",
  ]);
  const [extraDetails, setExtraDetails] = useState("");
  const [freeText, setFreeText] = useState(SAMPLE_PROMPTS[0]);
  const [jsonText, setJsonText] = useState(SAMPLE_BITSCALE_JSON);
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [clarifyAnswers, setClarifyAnswers] = useState<Record<string, string>>(
    {}
  );
  const reduce = useReducedMotion();

  const activeCity =
    customCityOpen && customCity.trim() ? customCity.trim() : city;
  const resolvedCity = activeCity === "SF" ? "San Francisco" : activeCity;
  const currency = detectCurrency(resolvedCity);
  const budgetPresets = getBudgetPresets(currency);

  const toggleInterest = (item: string) => {
    const key = item.toLowerCase();
    setInterests((prev) =>
      prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]
    );
  };

  const toggleConstraint = (item: string) => {
    const key =
      item === "Avoid Crowds" ? "avoid crowded places" : item.toLowerCase();
    setConstraints((prev) =>
      prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]
    );
  };

  const handleGuidedSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const activeMood = MOODS.find((m) => m.id === moodId) ?? MOODS[0];
    const numericCustom = Number(customBudgetText);
    const resolvedBudget =
      customBudgetOpen && Number.isFinite(numericCustom) && numericCustom >= 0
        ? Math.round(numericCustom)
        : budget;

    onSubmit({
      city: resolvedCity,
      budget: resolvedBudget,
      available_time: availableTime,
      mood: activeMood.moodText,
      interests,
      constraints,
      freeText: extraDetails.trim() || undefined,
    });
  };

  const handleFreeTextSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!freeText.trim()) return;
    onSubmit({ freeText: freeText.trim() });
  };

  const handleJsonSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    try {
      const parsed = JSON.parse(jsonText) as RawPlannerRequest;
      setJsonError(null);
      onSubmit(parsed);
    } catch {
      setJsonError("Invalid JSON syntax. Please check commas and quotes.");
    }
  };

  const handleClarifyContinue = () => {
    onSubmit({
      freeText: tab === "freetext" ? freeText.trim() : extraDetails.trim(),
      clarificationAnswers: clarifyAnswers,
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: reduce ? 0 : 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reduce ? 0 : -12 }}
      transition={{ duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
      className="flex min-h-[100dvh] flex-col"
    >
      {/* Top Bar */}
      <header className="flex w-full items-center justify-between border-b border-[#E5DFD5]/80 bg-[#FAF7F2]/90 px-6 py-4 backdrop-blur-sm md:px-12">
        <button
          type="button"
          onClick={onBackToHero}
          className="cursor-pointer font-serif text-3xl tracking-tight text-[#18181B]"
        >
          Saturday.
        </button>

        <span className="hidden rounded-full border border-[#DFD5C5] bg-white px-4 py-1 font-mono text-xs font-medium tracking-[0.12em] text-[#3F3F46] sm:inline-flex">
          {saturday.shortLabel.toUpperCase()}
        </span>

        <div className="inline-flex rounded-full border border-[#DFD5C5] bg-[#F5EFE6] p-1 text-xs font-medium">
          {(
            [
              { id: "guided", label: "Guided" },
              { id: "freetext", label: "Free Text" },
              { id: "json", label: "JSON" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                onTabChange(t.id);
                onDismissClarify();
              }}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 transition ${
                tab === t.id
                  ? "bg-[#18181B] text-white shadow-xs"
                  : "text-[#52525B] hover:text-[#18181B]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Card */}
      <main className="flex flex-1 items-start justify-center px-4 py-10 sm:px-6 md:py-14">
        <div className="w-full max-w-4xl rounded-3xl border border-[#E5DFD5] bg-white p-6 shadow-[0_12px_40px_rgba(24,24,27,0.05)] sm:p-10">
          <div className="mb-7">
            <h1 className="font-serif text-4xl tracking-tight text-[#18181B] sm:text-5xl">
              Tell us about your Saturday.
            </h1>
            <p className="mt-1.5 text-sm text-[#52525B] sm:text-base">
              Pick a few chips, write a prompt, or paste the assignment JSON.
            </p>
          </div>

          {/* Inline Clarifying Questions Banner */}
          {clarifyState && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-7 rounded-2xl border border-[#C9DFD6] bg-[#EEF5F2] p-5"
            >
              <div className="flex items-start gap-2.5">
                <HelpCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#2F6F5E]" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-[#1E4D40]">
                    Quick clarification before I call live APIs
                  </p>
                  <p className="mt-0.5 text-xs text-[#2F6F5E]">
                    {clarifyState.message}
                  </p>

                  <div className="mt-4 space-y-3">
                    {clarifyState.questions.map((q) => (
                      <div key={q.id}>
                        <p className="text-xs font-medium text-[#18181B]">
                          {q.question}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {q.options.map((opt) => {
                            const selected = clarifyAnswers[q.field] === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  setClarifyAnswers((prev) => ({
                                    ...prev,
                                    [q.field]: opt,
                                  }))
                                }
                                className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition ${
                                  selected
                                    ? "border-[#E85D3F] bg-[#E85D3F] text-white"
                                    : "border-[#C9DFD6] bg-white text-[#18181B] hover:border-[#2F6F5E]"
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleClarifyContinue}
                      disabled={isSubmitting}
                      className="btn-tactile inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#2F6F5E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#24584A] disabled:opacity-60"
                    >
                      Continue Planning
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={onDismissClarify}
                      className="cursor-pointer text-xs text-[#52525B] underline"
                    >
                      Edit prompt
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 1: GUIDED */}
          {tab === "guided" && (
            <form onSubmit={handleGuidedSubmit} className="space-y-6">
              {/* City */}
              <div>
                <label className="mb-2 block font-mono text-[11px] font-medium tracking-[0.12em] text-[#71717A] uppercase">
                  City
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {CITIES.map((c) => {
                    const active = !customCityOpen && city === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          setCity(c);
                          setCustomCityOpen(false);
                        }}
                        className={`cursor-pointer rounded-full border px-4 py-1.5 text-sm font-medium transition ${
                          active
                            ? "border-[#E85D3F] bg-[#E85D3F] text-white"
                            : "border-[#E5DFD5] bg-white text-[#18181B] hover:border-[#18181B]"
                        }`}
                      >
                        {c}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setCustomCityOpen((v) => !v)}
                    className={`cursor-pointer rounded-full border border-dashed px-4 py-1.5 text-sm font-medium transition ${
                      customCityOpen
                        ? "border-[#E85D3F] text-[#E85D3F]"
                        : "border-[#CFC6B8] text-[#52525B] hover:border-[#18181B]"
                    }`}
                  >
                    + Custom
                  </button>
                  {customCityOpen && (
                    <input
                      type="text"
                      value={customCity}
                      onChange={(e) => setCustomCity(e.target.value)}
                      placeholder="e.g. Pune, Berlin, Austin"
                      className="rounded-full border border-[#D8D0C3] px-4 py-1.5 text-sm outline-none focus:border-[#E85D3F]"
                    />
                  )}
                </div>
              </div>

              {/* Budget (with custom selector) + Time */}
              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label className="mb-2 block font-mono text-[11px] font-medium tracking-[0.12em] text-[#71717A] uppercase">
                    Budget ({currency})
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {budgetPresets.map((b) => {
                      const active = !customBudgetOpen && budget === b.value;
                      return (
                        <button
                          key={b.label}
                          type="button"
                          onClick={() => {
                            setBudget(b.value);
                            setCustomBudgetOpen(false);
                          }}
                          className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                            active
                              ? "border-[#E85D3F] bg-[#E85D3F] text-white"
                              : "border-[#E5DFD5] bg-white text-[#18181B] hover:border-[#18181B]"
                          }`}
                        >
                          {b.label}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => {
                        setCustomBudgetOpen((prev) => {
                          if (!prev) setCustomBudgetText(String(budget));
                          return !prev;
                        });
                      }}
                      className={`cursor-pointer rounded-full border border-dashed px-3.5 py-1.5 text-sm font-medium transition ${
                        customBudgetOpen
                          ? "border-[#E85D3F] bg-[#FDF2EE] text-[#E85D3F]"
                          : "border-[#CFC6B8] text-[#52525B] hover:border-[#18181B]"
                      }`}
                    >
                      + Custom
                    </button>
                  </div>

                  {customBudgetOpen && (
                    <div className="mt-2.5 flex items-center gap-2">
                      <div className="relative flex items-center">
                        <span className="pointer-events-none absolute left-3 font-mono text-sm font-semibold text-[#52525B]">
                          {currency}
                        </span>
                        <input
                          type="number"
                          min={0}
                          step={currency === "₹" ? 50 : currency === "¥" ? 100 : 5}
                          value={customBudgetText}
                          onChange={(e) => {
                            setCustomBudgetText(e.target.value);
                            const n = Number(e.target.value);
                            if (Number.isFinite(n) && n >= 0) {
                              setBudget(Math.round(n));
                            }
                          }}
                          aria-label="Custom budget amount"
                          className="w-36 rounded-xl border border-[#E85D3F] bg-[#FAF7F2]/60 py-1.5 pl-8 pr-3 font-mono text-sm font-semibold text-[#18181B] outline-none focus:bg-white"
                        />
                      </div>
                      <span className="text-xs text-[#71717A]">
                        Set any exact amount (0 for free day)
                      </span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-2 block font-mono text-[11px] font-medium tracking-[0.12em] text-[#71717A] uppercase">
                    Time
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {TIME_PRESETS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setAvailableTime(t)}
                        className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                          availableTime === t
                            ? "border-[#E85D3F] bg-[#E85D3F] text-white"
                            : "border-[#E5DFD5] bg-white text-[#18181B] hover:border-[#18181B]"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Mood Vibe Cards */}
              <div>
                <label className="mb-2 block font-mono text-[11px] font-medium tracking-[0.12em] text-[#71717A] uppercase">
                  Mood Vibe
                </label>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
                  {MOODS.map((m) => {
                    const Icon = m.Icon;
                    const active = moodId === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMoodId(m.id)}
                        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border p-3.5 text-center transition ${
                          active
                            ? "border-[#E85D3F] bg-[#FDF2EE] text-[#18181B] ring-1 ring-[#E85D3F]"
                            : "border-[#E5DFD5] bg-white text-[#3F3F46] hover:border-[#18181B]/40"
                        }`}
                      >
                        <Icon
                          className={`h-5 w-5 ${
                            active ? "text-[#E85D3F]" : "text-[#52525B]"
                          }`}
                        />
                        <span className="text-xs font-medium leading-tight">
                          {m.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Interests & Constraints */}
              <div>
                <label className="mb-2 block font-mono text-[11px] font-medium tracking-[0.12em] text-[#71717A] uppercase">
                  Interests & Constraints
                </label>
                <div className="flex flex-wrap gap-2">
                  {INTEREST_OPTIONS.map((item) => {
                    const active = interests.includes(item.toLowerCase());
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleInterest(item)}
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3.5 py-1 text-xs font-medium transition ${
                          active
                            ? "border-[#E85D3F]/60 bg-[#FDF2EE] text-[#C24125]"
                            : "border-[#E5DFD5] bg-white text-[#3F3F46] hover:border-[#18181B]/40"
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                        {item}
                      </button>
                    );
                  })}
                  <span className="mx-1 self-center text-[#D8D0C3]">|</span>
                  {CONSTRAINT_OPTIONS.map((item) => {
                    const key =
                      item === "Avoid Crowds"
                        ? "avoid crowded places"
                        : item.toLowerCase();
                    const active = constraints.includes(key);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleConstraint(item)}
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3.5 py-1 text-xs font-medium transition ${
                          active
                            ? "border-[#2F6F5E]/50 bg-[#EEF5F2] text-[#2F6F5E]"
                            : "border-[#E5DFD5] bg-white text-[#3F3F46] hover:border-[#18181B]/40"
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Bottom Input + CTA */}
              <div className="border-t border-[#E5DFD5] pt-5">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <input
                    type="text"
                    maxLength={1000}
                    value={extraDetails}
                    onChange={(e) => setExtraDetails(e.target.value)}
                    placeholder="Or add extra details in plain English..."
                    className="flex-1 rounded-xl border border-[#DFD5C5] bg-[#FAF7F2]/60 px-4 py-3 text-sm text-[#18181B] placeholder:text-[#71717A] outline-none focus:border-[#E85D3F] focus:bg-white"
                  />
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="btn-tactile inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#E85D3F] px-6 py-3 text-sm font-semibold text-white shadow-xs hover:bg-[#D44C2F] disabled:opacity-60"
                  >
                    Generate My Saturday
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
                {extraDetails.length > 0 && (
                  <p
                    className={`mt-1.5 text-right font-mono text-[11px] ${
                      extraDetails.length >= 900
                        ? "text-[#E85D3F]"
                        : "text-[#71717A]"
                    }`}
                  >
                    {extraDetails.length} / 1000
                  </p>
                )}
              </div>
            </form>
          )}

          {/* TAB 2: FREE TEXT */}
          {tab === "freetext" && (
            <form onSubmit={handleFreeTextSubmit} className="space-y-4">
              <div>
                <textarea
                  rows={4}
                  maxLength={1000}
                  value={freeText}
                  onChange={(e) => setFreeText(e.target.value)}
                  placeholder="Tell me what your ideal Saturday feels like..."
                  className="w-full rounded-2xl border border-[#DFD5C5] bg-[#FAF7F2]/60 p-4 text-sm text-[#18181B] outline-none focus:border-[#E85D3F] focus:bg-white"
                />
                <p
                  className={`mt-1 text-right font-mono text-[11px] ${
                    freeText.length >= 900
                      ? "text-[#E85D3F]"
                      : "text-[#71717A]"
                  }`}
                >
                  {freeText.length} / 1000
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {SAMPLE_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setFreeText(p)}
                    className="cursor-pointer rounded-full border border-[#E5DFD5] bg-[#FAF7F2] px-3 py-1.5 text-xs text-[#3F3F46] transition hover:border-[#18181B]"
                  >
                    {p}
                  </button>
                ))}
              </div>
              <div className="flex justify-end border-t border-[#E5DFD5] pt-4">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-tactile inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#E85D3F] px-6 py-3 text-sm font-semibold text-white hover:bg-[#D44C2F] disabled:opacity-60"
                >
                  Plan From Prompt
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: JSON */}
          {tab === "json" && (
            <form onSubmit={handleJsonSubmit} className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-[#71717A]">
                  Preloaded with the assignment sample payload
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setJsonText(SAMPLE_BITSCALE_JSON);
                    setJsonError(null);
                  }}
                  className="cursor-pointer text-xs font-medium text-[#E85D3F] hover:underline"
                >
                  Reset sample
                </button>
              </div>
              <textarea
                rows={10}
                value={jsonText}
                onChange={(e) => {
                  setJsonText(e.target.value);
                  setJsonError(null);
                }}
                spellCheck={false}
                className="w-full rounded-2xl border border-[#DFD5C5] bg-[#18181B] p-4 font-mono text-xs leading-relaxed text-[#FAF7F2] outline-none focus:border-[#E85D3F]"
              />
              {jsonError && (
                <p className="text-xs font-medium text-[#C24125]">{jsonError}</p>
              )}
              <div className="flex justify-end border-t border-[#E5DFD5] pt-4">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-tactile inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#E85D3F] px-6 py-3 text-sm font-semibold text-white hover:bg-[#D44C2F] disabled:opacity-60"
                >
                  Run JSON Payload
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </motion.div>
  );
}
