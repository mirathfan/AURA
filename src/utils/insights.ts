import { analyzeWardrobe } from "../../shared/wardrobeAnalysis";
import type { ClosetItem } from "../../src/lib/items";

export type InsightCandidate = {
  id: string;
  title: string;
  body: string;
  reasons: string[];
  priority: number;
};

type Context = {
  items: ClosetItem[];
  weather?: { label?: string; tempC?: number } | null;
  calendar?: { eventTitle?: string; eventTime?: string } | null;
};

export function buildInsightCandidates(context: Context): InsightCandidate[] {
  const { items, weather, calendar } = context;
  const analysis = analyzeWardrobe({ items });
  const candidates: InsightCandidate[] = [];
  const recent = analysis.items.find((i) => analysis.inventory.recent.includes(i.id) && !i.laundry);
  if (recent) candidates.push({ id: "new-item", title: "A recent addition", body: `${recent.name} was recently added to your closet. Try styling it with your owned pieces.`, reasons: ["Based on the recorded acquisition or added date; wear history may be incomplete."], priority: 100 });
  const rediscover = analysis.wear.rediscover[0];
  if (rediscover) candidates.push({ id: "underused", title: "Rediscover a piece", body: `${analysis.items.find((i) => i.id === rediscover.itemId)?.name}. ${rediscover.reason}`, reasons: ["Based on recorded wear; recent, off-season and laundry pieces are excluded."], priority: 90 });

  if (weather && typeof weather.tempC === "number") {
    const temp = Math.round(weather.tempC);
    candidates.push({
      id: "weather",
      title: "Weather-aware pick",
      body: `${temp}°C and ${weather.label || "current conditions"}. Choose layers that match today's weather.`,
      reasons: [
        `Current local weather is ${temp}°C (${weather.label || "conditions"}).`,
        "Outfit comfort is improved by adapting to weather.",
      ],
      priority: 80,
    });
  }

  if (calendar?.eventTitle) {
    candidates.push({
      id: "calendar",
      title: "Plan around today",
      body: `You have ${calendar.eventTime ? `${calendar.eventTime} ` : ""}${calendar.eventTitle}. Build a look for that event.`,
      reasons: [
        "Today's calendar has an upcoming event.",
        "Aligning outfit choices with your schedule reduces decision fatigue.",
      ],
      priority: 70,
    });
  }

  if (candidates.length === 0) {
    candidates.push({
      id: "fallback",
      title: "Try a fresh outfit",
      body: "Build an outfit from your newest pieces and let AI do the heavy lifting.",
      reasons: [
        "No strong single signal right now.",
        "A fresh combination keeps rotation balanced.",
      ],
      priority: 10,
    });
  }

  return candidates.sort((a, b) => b.priority - a.priority);
}

export function chooseDailyInsightId(candidates: InsightCandidate[], previousId?: string | null) {
  if (candidates.length === 0) return null;
  if (!previousId) return candidates[0].id;
  const index = candidates.findIndex((c) => c.id === previousId);
  if (index === -1) return candidates[0].id;
  return candidates[(index + 1) % candidates.length].id;
}
