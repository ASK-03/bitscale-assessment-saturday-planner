import type { Metadata } from "next";
import { Toaster } from "sonner";
import {
  Instrument_Serif,
  Plus_Jakarta_Sans,
  JetBrains_Mono,
} from "next/font/google";
import "./globals.css";

const instrumentSerif = Instrument_Serif({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-instrument-serif",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: "Saturday. | Perfect Saturday Planner Agent",
  description:
    "AI-powered weekend planner that turns your city, budget, mood, and constraints into a real, weather-checked Saturday itinerary with live agent traces.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${instrumentSerif.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-dot-grid text-[#18181B] selection:bg-[#E85D3F]/20">
        {children}
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
