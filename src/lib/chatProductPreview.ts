import type { AuraCandidateItem, AuraResponse } from "@/src/types/aura";

function forHistory(item: AuraCandidateItem): AuraCandidateItem {
  const provider = item.productIdentity;
  const media = [item.primaryImageUrl, ...(item.imageUrls ?? []), ...(item.secondaryImageUrls ?? [])];
  if (provider?.provider !== "channel3" &&
      !media.some(url => url && /^https?:\/\/cdn\.trychannel3\.com(?:[/:?#]|$)/i.test(url))) return item;

  // A chat can outlive the provider preview. Keep the merchant URL and
  // editable fields, never the transient images or their nested provenance.
  const copy = { ...item, imageUrls: [], primaryImageUrl: null, secondaryImageUrls: [] };
  delete copy.productIdentity;
  return copy;
}

export function chatProductHistory(response: AuraResponse): AuraResponse {
  if (!response.candidateItems && !response.candidates) return response;
  return {
    ...response,
    ...(response.candidateItems && { candidateItems: response.candidateItems.map(forHistory) }),
    ...(response.candidates && { candidates: response.candidates.map(forHistory) }),
  };
}
