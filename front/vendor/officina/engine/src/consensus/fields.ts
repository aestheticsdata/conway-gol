// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { FieldComparison, FieldDiff, Quoted, Span } from "@engine/consensus/interfaces/consensusTypes";

// Receipts and field-by-field consensus, for every pack whose model reads values out of a text (ASP-7):
// a value must sit in the characters it points to, and two independent readings are compared field by
// field with the pack's own normalisation. A difference is reported, never resolved here.

/** The characters a span points to, or null when it does not fit the text. */
export function quoteOf(text: string, [start, end]: Span) {
  return start < end && start >= 0 && end <= text.length ? text.slice(start, end) : null;
}

/** Whether a quoted value holds: its span fits, and `check` accepts the quoted characters for the value. */
export function holds<T>(text: string, field: Quoted<T>, check: (value: T, quoted: string) => boolean) {
  const quoted = quoteOf(text, field.span);
  return quoted !== null && check(field.value, quoted);
}

/** Two readings compared field by field: one row per reader, agreed or not. */
export function compareFields<T>({ run1, run2, readers }: FieldComparison<T>): FieldDiff[] {
  return readers.map((reader) => {
    const one = reader.read(run1);
    const two = reader.read(run2);
    const show = reader.show ?? ((text: string) => text);
    return { path: reader.path, run1: show(one), run2: show(two), agree: one === two };
  });
}
