"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Clapperboard,
  Coffee,
  Disc3,
  Terminal,
} from "lucide-react";
import type { NextSaturdayInfo } from "@/lib/date";
import type { MoodId } from "@/lib/types";
import { HeroStageShow } from "./HeroStageShow";

interface HeroStageProps {
  saturday: NextSaturdayInfo;
  onStartGuided: () => void;
  onPasteJson: () => void;
  onSelectSticker: (mood: MoodId, interest: string) => void;
}

interface DeckCard {
  index: string;
  label: string;
  preview: string;
  mood: MoodId;
  interest: string;
  accentBg: string;
  accentText: string;
  Icon: typeof Coffee;
  desktopPos: string;
  rotate: number;
  zClass: string;
}

const DECK_CARDS: DeckCard[] = [
  {
    index: "01",
    label: "Cafes & Walks",
    preview: "Quiet pour-overs",
    mood: "tired",
    interest: "food",
    accentBg: "bg-[#FDF2EE]",
    accentText: "text-[#E85D3F]",
    Icon: Coffee,
    desktopPos: "-left-[175px] top-6",
    rotate: -9,
    zClass: "z-10",
  },
  {
    index: "02",
    label: "Indie Music",
    preview: "Low-crowd acoustic",
    mood: "tired",
    interest: "music",
    accentBg: "bg-[#EEF5F2]",
    accentText: "text-[#2F6F5E]",
    Icon: Disc3,
    desktopPos: "-left-[132px] top-[148px]",
    rotate: -3,
    zClass: "z-20",
  },
  {
    index: "03",
    label: "Dev Conf",
    preview: "AI & Luma meetups",
    mood: "dev_builder",
    interest: "tech",
    accentBg: "bg-[#F4F4F5]",
    accentText: "text-[#18181B]",
    Icon: Terminal,
    desktopPos: "-right-[175px] top-6",
    rotate: 9,
    zClass: "z-10",
  },
  {
    index: "04",
    label: "Anime Conf",
    preview: "Screenings & ramen",
    mood: "otaku_anime",
    interest: "anime",
    accentBg: "bg-[#FDF2EE]",
    accentText: "text-[#C24125]",
    Icon: Clapperboard,
    desktopPos: "-right-[132px] top-[148px]",
    rotate: 3,
    zClass: "z-20",
  },
];

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export function HeroStage({
  saturday,
  onStartGuided,
  onPasteJson,
  onSelectSticker,
}: HeroStageProps) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: reduce ? 0 : -12 }}
      transition={{ duration: 0.28, ease: EASE_OUT }}
      className="hero-depth-bg relative flex min-h-[100dvh] flex-col"
    >
      {/* Top Bar */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-4 md:px-10">
        <span className="font-serif text-3xl tracking-tight text-[#18181B]">
          Saturday.
        </span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onPasteJson}
            className="btn-tactile cursor-pointer rounded-full border border-[#D8D0C3] bg-white/90 px-4 py-1.5 text-sm font-medium text-[#18181B] shadow-xs hover:border-[#18181B] hover:bg-white"
          >
            Paste JSON
          </button>
          <a
            href="https://github.com/ASK-03/bitscale-assessment-saturday-planner"
            target="_blank"
            rel="noreferrer"
            aria-label="GitHub repository"
            className="btn-tactile flex h-9 w-9 items-center justify-center rounded-full border border-transparent text-[#18181B] hover:border-[#D8D0C3] hover:bg-white"
          >
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
              className="h-5 w-5"
            >
              <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
            </svg>
          </a>
        </div>
      </header>

      {/* Main Hero with Fanned Deck Flanking the Title */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-6 pt-6 pb-0 text-center">
        <div className="relative mx-auto flex w-full max-w-[660px] flex-col items-center pt-2 pb-2">
          {/* Desktop Fanned Cards (left and right hands tucked close around title) */}
          {DECK_CARDS.map((card, idx) => {
            const Icon = card.Icon;
            return (
              <motion.button
                key={card.label}
                type="button"
                onClick={() => onSelectSticker(card.mood, card.interest)}
                initial={{
                  opacity: 0,
                  y: reduce ? 0 : 12,
                  scale: reduce ? 1 : 0.95,
                  rotate: reduce ? 0 : card.rotate,
                }}
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: 1,
                  rotate: reduce ? 0 : card.rotate,
                }}
                transition={{
                  duration: 0.3,
                  delay: 0.14 + idx * 0.045,
                  ease: EASE_OUT,
                }}
                className={`deck-card hidden lg:flex absolute ${card.desktopPos} ${card.zClass} w-[156px] cursor-pointer flex-col items-start rounded-2xl border-[1.5px] border-[#18181B] bg-[#FFFDF9] p-3 text-left shadow-[4px_6px_0px_rgba(24,24,27,0.08)]`}
              >
                <div className="flex w-full items-center justify-between">
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-lg ${card.accentBg} ${card.accentText}`}
                  >
                    <Icon className="h-4 w-4" strokeWidth={2} />
                  </span>
                  <span className="font-mono text-[10px] font-medium text-[#71717A]">
                    {card.index}
                  </span>
                </div>
                <span className="mt-2.5 text-xs font-semibold text-[#18181B]">
                  {card.label}
                </span>
                <span className="mt-0.5 text-[11px] leading-tight text-[#52525B]">
                  {card.preview}
                </span>
              </motion.button>
            );
          })}

          {/* Ticket Date Badge */}
          <motion.div
            initial={{ opacity: 0, y: reduce ? 0 : 8, scale: reduce ? 1 : 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.26, ease: EASE_OUT }}
            className="ticket-badge mb-6 inline-flex items-center gap-2 px-5 py-1.5 font-mono text-xs font-medium tracking-[0.16em] text-[#3F3F46]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#E85D3F]" />
            {saturday.badgeLabel}
          </motion.div>

          {/* Headline */}
          <motion.h1
            initial={{ opacity: 0, y: reduce ? 0 : 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.05, ease: EASE_OUT }}
            className="relative z-30 max-w-2xl font-serif text-5xl leading-[1.03] tracking-tight text-[#18181B] sm:text-6xl md:text-[72px]"
          >
            Plan a Saturday
            <br />
            you&apos;ll actually enjoy.
          </motion.h1>

          {/* Subtitle */}
          <motion.p
            initial={{ opacity: 0, y: reduce ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: 0.1, ease: EASE_OUT }}
            className="relative z-30 mt-4 max-w-md text-base text-[#52525B] sm:text-[17px]"
          >
            Real cafes, local events, and Maps fares tailored to your budget and
            mood.
          </motion.p>

          {/* Primary CTA */}
          <motion.div
            initial={{ opacity: 0, y: reduce ? 0 : 10, scale: reduce ? 1 : 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.28, delay: 0.15, ease: EASE_OUT }}
            className="relative z-30 mt-7"
          >
            <button
              type="button"
              onClick={onStartGuided}
              className="btn-tactile inline-flex cursor-pointer items-center gap-2.5 rounded-full bg-[#E85D3F] px-8 py-3.5 text-base font-semibold text-white shadow-[0_12px_28px_rgba(232,93,63,0.28)] hover:bg-[#D44C2F] hover:shadow-[0_14px_32px_rgba(232,93,63,0.34)]"
            >
              Plan Your Saturday
              <ArrowRight className="h-5 w-5" />
            </button>
          </motion.div>
        </div>

        {/* Tablet/Mobile Fanned Deck */}
        <div className="mt-7 flex w-full max-w-lg flex-wrap items-center justify-center gap-2.5 lg:hidden">
          {DECK_CARDS.map((card) => {
            const Icon = card.Icon;
            return (
              <button
                key={card.label}
                type="button"
                onClick={() => onSelectSticker(card.mood, card.interest)}
                className="btn-tactile inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#18181B]/25 bg-white px-3.5 py-2 text-xs font-semibold text-[#18181B] shadow-xs"
              >
                <Icon className={`h-3.5 w-3.5 ${card.accentText}`} />
                {card.label}
              </button>
            );
          })}
        </div>

        {/* Stageshow Miniature Live Product Preview */}
        <HeroStageShow />
      </main>
    </motion.div>
  );
}
