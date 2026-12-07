import { normalizeAuraSessionContext, type AuraSessionContext } from './auraMemory';
import { outfitExclusionClauses, overridesUsualStylePreferences } from './auraConversationIntent';

/** A reducer for the existing chat-scoped session context. Messages remain the
 * source of truth for garment versions; no second outfit/history store. */
export function reduceAuraSessionContext(current: AuraSessionContext | null | undefined, prompt: string, now = 0): AuraSessionContext {
  const text = prompt.toLowerCase().replace(/[’]/g, "'");
  const fresh = /\b(?:start (?:over|again)|new (?:brief|occasion)|forget (?:everything|this conversation))\b/.test(text);
  const next: AuraSessionContext = { ...(fresh ? {} : normalizeAuraSessionContext(current) ?? {}), updatedAt: now };
  delete next.oneTurnOverride;
  if (/\bforget that\b/.test(text)) return next;
  const occasion = /\b(dinner|date|office|work|wedding|interview|gym|concert|museum|travel|vacation|brunch|party|campus)\b/.exec(text)?.[1];
  if (occasion) next.currentOccasion = occasion === 'date' ? 'dinner' : occasion === 'work' ? 'office' : occasion;
  if (/\b(?:outfit|look|style|wear|dress)\b/.test(text)) next.objective = 'style an outfit';
  const day = /\b(today|tonight|tomorrow|this weekend)\b|\b\d{4}-\d{2}-\d{2}\b/.exec(text)?.[0];
  if (day) { next.eventDay = day; if (current?.eventDay && current.eventDay !== day) delete next.weather; }
  const location = /\b(?:in|for a trip to) ([A-Z][a-z]+(?: [A-Z][a-z]+)?)(?=[,.!?]| tonight| tomorrow| today|$)/.exec(prompt)?.[1];
  if (location) next.location = location;
  const temperature = /(-?\d+(?:\.\d+)?)\s*°?\s*(f|c|fahrenheit|celsius)\b/.exec(text);
  const condition = /\b(snow(?:ing)?|rain(?:ing|y)?|freezing|cold|hot|heat|sunny|dry)\b/.exec(text)?.[1];
  if (temperature || condition) next.weather = { ...next.weather,
    ...(temperature ? { tempF: /^c/.test(temperature[2]) ? Number(temperature[1]) * 1.8 + 32 : Number(temperature[1]) } : {}),
    ...(condition ? {condition: condition.startsWith('snow') ? 'snow' : condition.startsWith('rain') ? 'rain' : condition} : {}),
  };
  if (/\b(?:walk|walking|commute|hike|hiking)\b/.test(text)) next.activity = /\bhik/.test(text) ? 'hiking' : 'walking';
  const minutes = /\b(\d{1,3})\s*(?:minutes?|mins?)\b/.exec(text)?.[1];
  if (minutes) next.walkingMinutes = Number(minutes);
  if (/\b(?:outside|outdoors?)\b/.test(text)) next.environment = 'outdoor';
  if (/\b(?:inside|indoors?)\b/.test(text)) next.environment = /\b(?:outside|outdoors?)\b/.test(text) ? 'mixed' : 'indoor';
  const vibe = /\b(streetwear|minimal|bold|classic|feminine|edgy|preppy|sporty)\b/.exec(text)?.[1];
  if (vibe) next.vibeForThisSession = vibe;
  if (/\b(?:less formal|more casual|dress down)\b/.test(text)) next.formality = 'casual';
  else if (/\b(?:classy|smart casual|polished|dressier|more formal)\b/.test(text)) next.formality = 'smart_casual';
  const fit = /\b(relaxed|oversized|slim|fitted|regular|wide[ -]leg)\b/.exec(text)?.[1];
  if (fit) next.preferredFit = fit;
  const exclusions = outfitExclusionClauses(text);
  next.rejectedTerms = [...new Set([...(next.rejectedTerms ?? []), ...exclusions])].slice(-12);
  if (/\b(?:owned only|only (?:my closet|what i own)|(?:use|with) (?:only )?what i (?:already )?own|forget shopping|no shopping)\b/.test(text)) next.wardrobeScope = 'owned';
  // The shopping parser still owns consent/budget; this field cannot authorize a catalog call.
  if (overridesUsualStylePreferences(text) || /\b(?:just this once|for (?:this|one) (?:evening|occasion|time))\b/.test(text)) next.oneTurnOverride = prompt.slice(0, 180);
  const colors = ['black','white','brown','blue','orange','red','green','navy','cream','pink','purple','yellow'].filter(color =>
    new RegExp(`\\b${color}\\b`).test(text) && !exclusions.some(clause => clause.includes(color)));
  if (colors.length && !next.oneTurnOverride) next.colorConstraints = colors;
  return normalizeAuraSessionContext(next) ?? {updatedAt: now};
}

export function sessionFromConversation(turns: {role: string; text: string}[]): AuraSessionContext {
  const prompts: string[] = [];
  for (const turn of turns) if (turn.role === 'user') {
    if (/^\s*forget that[.!]?\s*$/i.test(turn.text)) prompts.pop();
    else prompts.push(turn.text);
  }
  return prompts.reduce((state, prompt) => reduceAuraSessionContext(state, prompt), {updatedAt: 0} as AuraSessionContext);
}
