import { compoundOccasion } from "./auraOccasions";

/** Shared recognition for short follow-ups after an outfit has been selected. */
function normalized(value: string): string {
  return String(value ?? "").toLowerCase().replace(/[’‘]/g, "'").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
}

export function isNegativeOutfitFeedback(value: string): boolean {
  return /\b(?:do not|don't|did not|didn't|never)\s+(?:really\s+)?(?:liked?|loved?)\b|\b(?:dislike|disliked|hate|hated|not my vibe)\b/.test(normalized(value));
}

export function overridesUsualStylePreferences(value: string): boolean {
  return /\bignore (?:my )?(?:usual|normal|saved|regular) (?:neutral )?(?:style|preferences?|palette|colou?rs?)\b/.test(normalized(value));
}

// Narrow auto-routing to a garment pairing or a request for one look that serves both stops.
export function requestsTransitionLook(value: string): boolean {
  const text = normalized(value);
  if (/\b(?:do not|don't|never) (?:give|make|suggest|put together)\b/.test(text)) return false;
  const garmentPair = /\bi (?:want|need|would like) (?:(?:an?|my|some|the) (?:[\w-]+ ){0,3})?(?:skirt|jeans|trousers|pants|shirt|blouse|sweater) (?:with|and) (?:an? |my )?(?:[\w-]+ ){0,3}(?:shoes?|flats?|boots?|loafers?|sneakers?)\b/;
  return garmentPair.test(text) ||
    /\b(?:give me|suggest|put together) something (?:suitable for|that works for) both\b/.test(text);
}

/** Explicit requests for clothes, including conversational wording without "outfit". */
export function isExplicitOutfitRequest(value: string): boolean {
  const text = normalized(value);
  if (compoundOccasion(text)) {
    if (/\b(?:give me|put together|make me|suggest|dress|wear|style|outfit|look)\b/.test(text)) return true;
    if (requestsTransitionLook(text)) return true;
  }
  return /\b(?:dress|skirt|trouser|denim|outfit|layering) ideas?\b|\bcomplete (?:version|combination|look)\b.*\b(?:own|closet|wardrobe)\b|\b(?:want|need|like)\b.*\b(?:tee|shirt|jeans|skirt|jacket)\b.*\b(?:lead|anchor|focus|proportions)\b|\b(?:two|three|four|five) (?:\w+ ){0,3}(?:looks|outfits|directions)\b/.test(text) ||
    overridesUsualStylePreferences(text) ||
    /\b(?:style|dress)\s+(?:me|my|this|that|something|these|those)\b/.test(text) ||
    /\b(?:give|build|make|create|put together|suggest|recommend|need|want)\b(?:\s+[\w']+){0,9}\s+(?:outfit|look)\b/.test(text) ||
    /\bsomething (?:i|we)(?:'d| would| can| could)? (?:actually )?wear\b/.test(text) ||
    /\buse (?:only |just )?(?:my (?:closet|wardrobe)|what i (?:already )?own)\b/.test(text);
}

export function isPreviousFootwearRequest(value: string): boolean {
  return /\b(?:go back|revert|restore|return|use|bring)\b.*\b(?:previous|earlier|original)\s+(?:shoes?|footwear|boots?|sneakers?|loafers?)\b/.test(normalized(value));
}

export function isContextualStylingFollowup(value: string): boolean {
  const text = normalized(value);
  return /\b(?:show|give)(?: me)? (?:one|two|three|four|five|[1-5]|more) alternatives?\b/.test(text) || isPreviousFootwearRequest(text) || overridesUsualStylePreferences(text) || /\b(?:keep|retain|preserve|remove|leave out|ditch|swap|replace|change|switch)\b.*\b(?:everything|else|top|shirt|tee|sweater|hoodie|pants|trousers|jeans|skirt|dress|shoes?|sneakers?|boots?|loafers?|jacket|coat|overshirt|layer|accessor(?:y|ies))\b/.test(text) ||
    /\b(?:make (?:it|this|that)|something|a bit|slightly|too|less|more)\s+(?:a bit |slightly |more |less )?(?:warm(?:er)?|cool(?:er)?|clean(?:er)?|mature|basic|relaxed|formal|casual|bold|simple|polished)\b/.test(text) ||
    /\b(?:i(?:'ll| will| am|'m)?|we(?:'ll| will| are|'re)?)\b.*\b(?:walk(?:ing)?|outdoors?|outside)\b|\b(?:restaurant|dinner|event|concert)\b.*\b(?:indoors?|outdoors?|outside|inside)\b/.test(text) ||
    /\b(?:don't|do not) want to (?:carry|wear)\b.*\b(?:jacket|coat|layer|shoes?|boots?|sneakers?)\b/.test(text) ||
    /\b(?:avoid|without|no|don't use|do not use|stop recommending)\b.*\b(?:black|white|blue|navy|gray|grey|brown|tan|beige|cream|green|red|orange|yellow|pink|purple|wool|leather|skinny|slim|sneakers?|boots?|shoes?|jacket|coat)\b/.test(text);
}

/** Keep the object of a negative instruction scoped to its own clause. */
export function outfitExclusionClauses(value: string): string[] {
  const text = normalized(value);
  return [...text.matchAll(/\b(?:don't use|do not use|avoid|without|no|stop recommending)\s+([^.!?;]+)/g)]
    .map(match => match[1].split(/\b(?:but|instead|however|with)\b/)[0].trim());
}
