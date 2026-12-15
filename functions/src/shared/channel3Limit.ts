// Kept separate from the extractor so both catalog and REST can signal a
// reservation failure without classifying it as a retailer HTTP response.
export class Channel3Limit extends Error {
  constructor() { super("Product lookup limit reached. Try later or add a screenshot."); }
}
