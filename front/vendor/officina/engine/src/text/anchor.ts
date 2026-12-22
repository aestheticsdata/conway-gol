// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { TextRange } from "@engine/text/interfaces/anchorTypes";

// Anchoring: a model's quote must be the source's own words. Shared by the packs that anchor what a model extracts to
// its words (Auscult's clinical items, Origo Dx's HPO terms): found character for character, or not at all.

/**
 * Where `quote` first appears in `text`, word for word, searched within `range` when one is given (a section of a
 * note); undefined for an empty quote or one the text (or the range) does not hold.
 */
export function findQuote(text: string, quote: string, range?: TextRange): TextRange | undefined {
  if (!quote) return undefined;
  const from = range?.start ?? 0;
  const at = text.slice(from, range?.end ?? text.length).indexOf(quote);
  if (at < 0) return undefined;
  return { start: from + at, end: from + at + quote.length };
}
