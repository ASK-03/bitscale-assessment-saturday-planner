import type { CandidateVenue } from "../types";

export interface CityCoords {
  lat: number;
  lon: number;
  currency: string;
  country: string;
  clusterCenter: string;
}

export const CITY_COORDS: Record<string, CityCoords> = {
  bangalore: {
    lat: 12.9716,
    lon: 77.5946,
    currency: "₹",
    country: "India",
    clusterCenter: "Central / Indiranagar",
  },
  bengaluru: {
    lat: 12.9716,
    lon: 77.5946,
    currency: "₹",
    country: "India",
    clusterCenter: "Central / Indiranagar",
  },
  mumbai: {
    lat: 19.076,
    lon: 72.8777,
    currency: "₹",
    country: "India",
    clusterCenter: "Bandra / Fort",
  },
  delhi: {
    lat: 28.6139,
    lon: 77.209,
    currency: "₹",
    country: "India",
    clusterCenter: "Lodhi / Khan Market",
  },
  hyderabad: {
    lat: 17.385,
    lon: 78.4867,
    currency: "₹",
    country: "India",
    clusterCenter: "Jubilee Hills / Gachibowli",
  },
  pune: {
    lat: 18.5204,
    lon: 73.8567,
    currency: "₹",
    country: "India",
    clusterCenter: "Koregaon Park / FC Road",
  },
  chennai: {
    lat: 13.0827,
    lon: 80.2707,
    currency: "₹",
    country: "India",
    clusterCenter: "Mylapore / Alwarpet",
  },
  tokyo: {
    lat: 35.6762,
    lon: 139.6503,
    currency: "¥",
    country: "Japan",
    clusterCenter: "Shibuya / Shimokitazawa",
  },
  "san francisco": {
    lat: 37.7749,
    lon: -122.4194,
    currency: "$",
    country: "USA",
    clusterCenter: "Mission / Hayes Valley",
  },
  sf: {
    lat: 37.7749,
    lon: -122.4194,
    currency: "$",
    country: "USA",
    clusterCenter: "Mission / Hayes Valley",
  },
  london: {
    lat: 51.5072,
    lon: -0.1276,
    currency: "£",
    country: "UK",
    clusterCenter: "Soho / Bloomsbury",
  },
  "new york": {
    lat: 40.7128,
    lon: -74.006,
    currency: "$",
    country: "USA",
    clusterCenter: "West Village / SoHo",
  },
  berlin: {
    lat: 52.52,
    lon: 13.405,
    currency: "€",
    country: "Germany",
    clusterCenter: "Mitte / Kreuzberg",
  },
};

export function detectCurrency(city: string): string {
  const key = city.trim().toLowerCase();
  if (CITY_COORDS[key]) return CITY_COORDS[key].currency;
  if (
    /(india|kolkata|jaipur|kochi|ahmedabad|chandigarh|goa|noida|gurgaon|gurugram)/i.test(
      key
    )
  ) {
    return "₹";
  }
  if (/(japan|osaka|kyoto|fukuoka)/i.test(key)) return "¥";
  if (/(uk|manchester|edinburgh|bristol|oxford|cambridge)/i.test(key))
    return "£";
  if (
    /(paris|amsterdam|munich|barcelona|madrid|dublin|lisbon|vienna|rome)/i.test(
      key
    )
  ) {
    return "€";
  }
  return "$";
}

function mapsUrl(name: string, city: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${name} ${city}`
  )}`;
}

const BANGALORE_PLACES: CandidateVenue[] = [
  {
    id: "blr-cubbon-park",
    name: "Cubbon Park Quiet Trail",
    neighborhood: "Ashok Nagar",
    category: "walk",
    estimatedCost: 0,
    durationMinutes: 60,
    crowdLevel: "low",
    vegetarianFriendly: true,
    indoor: false,
    moodTags: ["tired", "solo_slow"],
    interestTags: ["walks", "nature", "quiet", "photography"],
    description:
      "Shaded bamboo grove and quiet tree-lined paths ideal for an unhurried Saturday reset.",
    mapUrl: mapsUrl("Cubbon Park", "Bangalore"),
    source: "curated",
  },
  {
    id: "blr-lalbagh-west",
    name: "Lalbagh Botanical Lake Loop",
    neighborhood: "Basavanagudi",
    category: "walk",
    estimatedCost: 30,
    durationMinutes: 60,
    crowdLevel: "low",
    vegetarianFriendly: true,
    indoor: false,
    moodTags: ["tired", "solo_slow"],
    interestTags: ["walks", "nature", "quiet"],
    description:
      "Calm lakefront walking trail far from traffic noise with shaded stone benches.",
    mapUrl: mapsUrl("Lalbagh Botanical Garden", "Bangalore"),
    source: "curated",
  },
  {
    id: "blr-green-theory",
    name: "Green Theory Garden Cafe",
    neighborhood: "Residency Road",
    category: "restaurant",
    estimatedCost: 650,
    durationMinutes: 75,
    crowdLevel: "low",
    vegetarianFriendly: true,
    indoor: true,
    moodTags: ["tired", "solo_slow", "social_electric"],
    interestTags: ["food", "cafes", "vegetarian", "quiet"],
    description:
      "Leafy heritage bungalow serving 100% vegetarian wood-fired plates and calm garden seating.",
    mapUrl: mapsUrl("Green Theory", "Bangalore"),
    source: "curated",
  },
  {
    id: "blr-araku-coffee",
    name: "Araku Coffee Roastery",
    neighborhood: "Indiranagar 12th Main",
    category: "cafe",
    estimatedCost: 480,
    durationMinutes: 60,
    crowdLevel: "medium",
    vegetarianFriendly: true,
    indoor: true,
    moodTags: ["dev_builder", "solo_slow", "tired"],
    interestTags: ["food", "cafes", "coffee", "tech"],
    description:
      "Airy specialty pour-over bar with quiet corner tables great for reading or laptop sketching.",
    mapUrl: mapsUrl("Araku Coffee Indiranagar", "Bangalore"),
    source: "curated",
  },
  {
    id: "blr-maverick-farmer",
    name: "Maverick & Farmer Corner",
    neighborhood: "Ulsoor",
    category: "cafe",
    estimatedCost: 420,
    durationMinutes: 60,
    crowdLevel: "low",
    vegetarianFriendly: true,
    indoor: true,
    moodTags: ["tired", "solo_slow", "dev_builder"],
    interestTags: ["food", "cafes", "coffee", "walks"],
    description:
      "Breezy lakeside cafe with cold brews, light vegetarian sourdough toasts, and relaxed seating.",
    mapUrl: mapsUrl("Maverick & Farmer Ulsoor", "Bangalore"),
    source: "curated",
  },
  {
    id: "blr-enerjuvate",
    name: "Enerjuvate Studio & Cafe",
    neighborhood: "Koramangala",
    category: "restaurant",
    estimatedCost: 550,
    durationMinutes: 75,
    crowdLevel: "low",
    vegetarianFriendly: true,
    indoor: true,
    moodTags: ["tired", "solo_slow"],
    interestTags: ["food", "cafes", "wellness", "vegetarian"],
    description:
      "Mindful vegetarian kitchen with herbal infusions, warm acoustic playlists, and spacious seating.",
    mapUrl: mapsUrl("Enerjuvate Studio Cafe", "Bangalore"),
    source: "curated",
  },
  {
    id: "blr-ctr-dosa",
    name: "CTR Classic Filter Coffee & Dosa",
    neighborhood: "Malleshwaram",
    category: "restaurant",
    estimatedCost: 180,
    durationMinutes: 45,
    crowdLevel: "high",
    vegetarianFriendly: true,
    indoor: true,
    moodTags: ["social_electric", "solo_slow"],
    interestTags: ["food", "budget", "vegetarian"],
    description:
      "Iconic heritage vegetarian spot known for crisp Benne Masala Dosa and strong filter coffee.",
    mapUrl: mapsUrl("Shri Sagar CTR Malleshwaram", "Bangalore"),
    source: "curated",
  },
  {
    id: "blr-courtyard-acoustic",
    name: "Courtyard Intimate Acoustic Set",
    neighborhood: "Shanti Nagar",
    category: "music",
    estimatedCost: 650,
    durationMinutes: 90,
    crowdLevel: "low",
    vegetarianFriendly: true,
    indoor: true,
    moodTags: ["tired", "solo_slow"],
    interestTags: ["music", "indie", "chill", "art"],
    description:
      "Small-capacity live acoustic evening with warm lighting and seated listening vibes.",
    mapUrl: mapsUrl("The Courtyard Shanti Nagar", "Bangalore"),
    source: "curated",
  },
  {
    id: "blr-fable-music",
    name: "Fable Vinyl & Listening Room",
    neighborhood: "Church Street",
    category: "music",
    estimatedCost: 550,
    durationMinutes: 75,
    crowdLevel: "low",
    vegetarianFriendly: true,
    indoor: true,
    moodTags: ["tired", "solo_slow", "social_electric"],
    interestTags: ["music", "vinyl", "food", "chill"],
    description:
      "Cozy indie vinyl listening lounge with vegetarian small plates and low-volume sets.",
    mapUrl: mapsUrl("Church Street Listening Lounge", "Bangalore"),
    source: "curated",
  },
  {
    id: "blr-blossoms-books",
    name: "Blossoms Book House Browse",
    neighborhood: "Church Street",
    category: "bookstore",
    estimatedCost: 300,
    durationMinutes: 60,
    crowdLevel: "medium",
    vegetarianFriendly: true,
    indoor: true,
    moodTags: ["solo_slow", "otaku_anime", "dev_builder"],
    interestTags: ["books", "anime", "manga", "art", "quiet"],
    description:
      "Multi-floor indie bookstore stocked with manga shelves, sci-fi paperbacks, and technical classics.",
    mapUrl: mapsUrl("Blossoms Book House", "Bangalore"),
    source: "curated",
  },
  {
    id: "blr-ngma-gallery",
    name: "National Gallery of Modern Art",
    neighborhood: "Palace Road",
    category: "gallery",
    estimatedCost: 20,
    durationMinutes: 75,
    crowdLevel: "low",
    vegetarianFriendly: true,
    indoor: true,
    moodTags: ["tired", "solo_slow"],
    interestTags: ["art", "walks", "quiet", "indoor"],
    description:
      "Peaceful heritage mansion showcasing contemporary Indian art with shaded lawn benches.",
    mapUrl: mapsUrl("National Gallery of Modern Art Bangalore", "Bangalore"),
    source: "curated",
  },
  {
    id: "blr-matcha-noodle",
    name: "Matsuri Ramen & Matcha Bar",
    neighborhood: "Indiranagar",
    category: "restaurant",
    estimatedCost: 750,
    durationMinutes: 75,
    crowdLevel: "medium",
    vegetarianFriendly: true,
    indoor: true,
    moodTags: ["otaku_anime", "social_electric"],
    interestTags: ["food", "anime", "japanese", "ramen"],
    description:
      "Cozy Japanese eatery offering rich vegetarian miso ramen, gyoza, and ceremonial matcha.",
    mapUrl: mapsUrl("Japanese Ramen Indiranagar", "Bangalore"),
    source: "curated",
  },
  {
    id: "blr-retro-arcade",
    name: "Pixel Forge Retro Arcade",
    neighborhood: "Koramangala 4th Block",
    category: "arcade",
    estimatedCost: 450,
    durationMinutes: 60,
    crowdLevel: "medium",
    vegetarianFriendly: true,
    indoor: true,
    moodTags: ["otaku_anime", "social_electric", "dev_builder"],
    interestTags: ["anime", "gaming", "fun", "indoor"],
    description:
      "Indie fighting cabinets, rhythm games, and tabletop corners popular with local pop-culture fans.",
    mapUrl: mapsUrl("Retro Arcade Koramangala", "Bangalore"),
    source: "curated",
  },
  {
    id: "blr-dev-meetup",
    name: "Saturday AI & Systems Builder Meetup",
    neighborhood: "HSR Layout",
    category: "event",
    estimatedCost: 0,
    durationMinutes: 105,
    crowdLevel: "medium",
    vegetarianFriendly: true,
    indoor: true,
    moodTags: ["dev_builder"],
    interestTags: ["tech", "ai", "dev", "networking"],
    description:
      "Hands-on lightning talks on LLM agents, Go/Python pipelines, and open demos with local builders.",
    mapUrl: mapsUrl("HSR Layout Startup Hub", "Bangalore"),
    eventUrl: "https://lu.ma/bangalore",
    source: "curated",
  },
  {
    id: "blr-anime-screening",
    name: "Bengaluru Anime & Manga Club Screening",
    neighborhood: "Ashok Nagar",
    category: "event",
    estimatedCost: 350,
    durationMinutes: 110,
    crowdLevel: "low",
    vegetarianFriendly: true,
    indoor: true,
    moodTags: ["otaku_anime"],
    interestTags: ["anime", "manga", "film", "cosplay"],
    description:
      "Community indie anime screening with artist-alley zine swap and relaxed post-film discussion.",
    mapUrl: mapsUrl("MG Road Cultural Space", "Bangalore"),
    eventUrl: "https://www.district.in/",
    source: "curated",
  },
  {
    id: "blr-indie-comedy",
    name: "Indiranagar Stand-Up & Indie Night",
    neighborhood: "Indiranagar",
    category: "event",
    estimatedCost: 499,
    durationMinutes: 90,
    crowdLevel: "high",
    vegetarianFriendly: true,
    indoor: true,
    moodTags: ["social_electric"],
    interestTags: ["comedy", "music", "social"],
    description:
      "High-energy Saturday showcase featuring touring stand-up comics and an opening acoustic duo.",
    mapUrl: mapsUrl("Indiranagar 100 Feet Road", "Bangalore"),
    eventUrl: "https://in.bookmyshow.com/",
    source: "curated",
  },
  {
    id: "blr-pottery-slow",
    name: "Quiet Clay & Pour-Over Session",
    neighborhood: "Whitefield / Indiranagar",
    category: "event",
    estimatedCost: 600,
    durationMinutes: 90,
    crowdLevel: "low",
    vegetarianFriendly: true,
    indoor: true,
    moodTags: ["solo_slow", "tired"],
    interestTags: ["art", "craft", "chill", "indoor"],
    description:
      "Beginner-friendly wheel-throwing session capped at 8 guests for a calm creative afternoon.",
    mapUrl: mapsUrl("Pottery Studio Indiranagar", "Bangalore"),
    source: "curated",
  },
];

const GENERIC_TEMPLATES: Array<
  Omit<CandidateVenue, "id" | "mapUrl" | "estimatedCost"> & {
    costFactor: number;
  }
> = [
  {
    name: "Botanical Park Morning Trail",
    neighborhood: "Central District",
    category: "walk",
    costFactor: 0,
    durationMinutes: 60,
    crowdLevel: "low",
    vegetarianFriendly: true,
    indoor: false,
    moodTags: ["tired", "solo_slow"],
    interestTags: ["walks", "nature", "quiet"],
    description:
      "Tree-lined park loop ideal for unwinding outdoors without heavy weekend crowds.",
    source: "curated",
  },
  {
    name: "Corner Courtyard Vegetarian Cafe",
    neighborhood: "Arts Quarter",
    category: "restaurant",
    costFactor: 0.3,
    durationMinutes: 75,
    crowdLevel: "low",
    vegetarianFriendly: true,
    indoor: true,
    moodTags: ["tired", "solo_slow", "dev_builder"],
    interestTags: ["food", "cafes", "vegetarian", "coffee"],
    description:
      "Calm specialty coffee and seasonal vegetarian kitchen with spacious seating.",
    source: "curated",
  },
  {
    name: "Civic Art Gallery & Reading Room",
    neighborhood: "Heritage Core",
    category: "gallery",
    costFactor: 0.05,
    durationMinutes: 75,
    crowdLevel: "low",
    vegetarianFriendly: true,
    indoor: true,
    moodTags: ["tired", "solo_slow"],
    interestTags: ["art", "indoor", "quiet", "walks"],
    description:
      "Quiet climate-controlled gallery ideal for slow pacing or rainy Saturday weather.",
    source: "curated",
  },
  {
    name: "Vinyl & Acoustic Listening Lounge",
    neighborhood: "Old Town",
    category: "music",
    costFactor: 0.35,
    durationMinutes: 90,
    crowdLevel: "low",
    vegetarianFriendly: true,
    indoor: true,
    moodTags: ["tired", "solo_slow", "social_electric"],
    interestTags: ["music", "indie", "chill"],
    description:
      "Intimate seated acoustic showcase with warm lighting and crisp acoustics.",
    source: "curated",
  },
  {
    name: "Independent Bookshop & Manga Corner",
    neighborhood: "Midtown",
    category: "bookstore",
    costFactor: 0.15,
    durationMinutes: 60,
    crowdLevel: "low",
    vegetarianFriendly: true,
    indoor: true,
    moodTags: ["solo_slow", "otaku_anime", "dev_builder"],
    interestTags: ["books", "anime", "manga", "quiet"],
    description:
      "Curated independent bookstore featuring graphic novels, manga, and design monographs.",
    source: "curated",
  },
  {
    name: "Local AI & Builder Community Meetup",
    neighborhood: "Tech Hub",
    category: "event",
    costFactor: 0,
    durationMinutes: 105,
    crowdLevel: "medium",
    vegetarianFriendly: true,
    indoor: true,
    moodTags: ["dev_builder"],
    interestTags: ["tech", "ai", "dev", "networking"],
    description:
      "Weekend developer demo session focused on AI agents, tooling, and startup engineering.",
    eventUrl: "https://dev.events/",
    source: "curated",
  },
  {
    name: "Pop-Culture Anime & Zine Showcase",
    neighborhood: "Cultural Center",
    category: "event",
    costFactor: 0.2,
    durationMinutes: 100,
    crowdLevel: "medium",
    vegetarianFriendly: true,
    indoor: true,
    moodTags: ["otaku_anime"],
    interestTags: ["anime", "manga", "cosplay", "art"],
    description:
      "Community anime screening, artist prints, and indie cosplay swap.",
    eventUrl: "https://animecons.com/",
    source: "curated",
  },
  {
    name: "Saturday Rooftop Comedy & Indie Gig",
    neighborhood: "Downtown",
    category: "event",
    costFactor: 0.3,
    durationMinutes: 90,
    crowdLevel: "high",
    vegetarianFriendly: true,
    indoor: true,
    moodTags: ["social_electric"],
    interestTags: ["comedy", "music", "social"],
    description:
      "Lively weekend lineup with local stand-up comics and an indie band set.",
    source: "curated",
  },
];

const CITY_FLAVORS: Record<
  string,
  { neighborhoods: string[]; walkName: string; cafeName: string; musicName: string }
> = {
  mumbai: {
    neighborhoods: ["Bandra West", "Kala Ghoda", "Fort"],
    walkName: "Carter Road Quiet Promenade",
    cafeName: "Yogisattva Plant-Based Cafe",
    musicName: "Kala Ghoda Acoustic Courtyard",
  },
  delhi: {
    neighborhoods: ["Lodhi Colony", "Khan Market", "Mehrauli"],
    walkName: "Lodhi Garden Shaded Walk",
    cafeName: "Perch Quiet Coffee & Plates",
    musicName: "Piano Man Jazz & Acoustic Corner",
  },
  hyderabad: {
    neighborhoods: ["Jubilee Hills", "Banjara Hills", "Gachibowli"],
    walkName: "KBR Park Morning Trail",
    cafeName: "Roast CCX Specialty Cafe",
    musicName: "Lamakaan Cultural Evening",
  },
  pune: {
    neighborhoods: ["Koregaon Park", "Viman Nagar", "Deccan"],
    walkName: "Osho Teerth Quiet Park",
    cafeName: "One O Eight Lifestyle Cafe",
    musicName: "Deccan Acoustic Listening Room",
  },
  tokyo: {
    neighborhoods: ["Shimokitazawa", "Yoyogi", "Nakameguro"],
    walkName: "Yoyogi Park Inner Grove Walk",
    cafeName: "Ain Soph Vegetarian Matcha Cafe",
    musicName: "Shimokitazawa Vinyl Bar",
  },
  "san francisco": {
    neighborhoods: ["Hayes Valley", "Inner Sunset", "Mission"],
    walkName: "Golden Gate Botanical Walk",
    cafeName: "Ritual & Vegetarian Bakery",
    musicName: "Hayes Valley Acoustic Salon",
  },
  sf: {
    neighborhoods: ["Hayes Valley", "Inner Sunset", "Mission"],
    walkName: "Golden Gate Botanical Walk",
    cafeName: "Ritual & Vegetarian Bakery",
    musicName: "Hayes Valley Acoustic Salon",
  },
  london: {
    neighborhoods: ["Bloomsbury", "Hampstead", "Soho"],
    walkName: "Regent's Park Inner Circle Walk",
    cafeName: "Mildreds Vegetarian Kitchen",
    musicName: "Bloomsbury Acoustic Cellar",
  },
};

export function getCuratedPlaces(
  city: string,
  budget: number,
  currency: string
): CandidateVenue[] {
  const key = city.trim().toLowerCase();
  if (key === "bangalore" || key === "bengaluru") {
    return BANGALORE_PLACES.map((p) => ({ ...p }));
  }

  const baseBudget =
    budget > 0 ? budget : currency === "₹" ? 2000 : currency === "¥" ? 6000 : 60;
  const flavor = CITY_FLAVORS[key];

  return GENERIC_TEMPLATES.map((tpl, idx) => {
    let name = `${city} ${tpl.name}`;
    let neighborhood = tpl.neighborhood;

    if (flavor) {
      neighborhood = flavor.neighborhoods[idx % flavor.neighborhoods.length];
      if (tpl.category === "walk") name = flavor.walkName;
      if (tpl.category === "restaurant") name = flavor.cafeName;
      if (tpl.category === "music") name = flavor.musicName;
    }

    const rawCost = Math.round((baseBudget * tpl.costFactor) / 10) * 10;
    const minFee = tpl.costFactor === 0 ? 0 : currency === "₹" ? 100 : 5;
    const estimatedCost = tpl.costFactor === 0 ? 0 : Math.max(minFee, rawCost);

    return {
      id: `${key.replace(/\s+/g, "-")}-${idx}`,
      name,
      neighborhood,
      category: tpl.category,
      estimatedCost,
      durationMinutes: tpl.durationMinutes,
      crowdLevel: tpl.crowdLevel,
      vegetarianFriendly: tpl.vegetarianFriendly,
      indoor: tpl.indoor,
      moodTags: tpl.moodTags,
      interestTags: tpl.interestTags,
      description: tpl.description,
      mapUrl: mapsUrl(name, city),
      eventUrl: tpl.eventUrl,
      source: "curated",
    };
  });
}

export function getFreeFallbackVenues(city: string): CandidateVenue[] {
  const all = getCuratedPlaces(city, 0, detectCurrency(city));
  return all
    .filter((v) => v.estimatedCost <= 30 || v.category === "walk" || v.category === "gallery" || v.category === "bookstore")
    .map((v) => ({
      ...v,
      estimatedCost: v.category === "walk" || v.category === "event" ? 0 : Math.min(v.estimatedCost, 30),
    }));
}
