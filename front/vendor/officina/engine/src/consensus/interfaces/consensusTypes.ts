// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
/** [start, end) character offsets into a source text: where a value was read from. */
export type Span = [number, number];

/** A value an AI read, with its receipt: the characters it came from. */
export interface Quoted<T> {
  value: T;
  span: Span;
}

/** How one field of a reading is compared: its path, and its value as comparable text (normalised). */
export interface FieldReader<T> {
  path: string;
  read: (reading: T | null) => string;
  /** How the compared text is shown to a person (an instant as ISO, say); the comparison itself is unchanged. */
  show?: (text: string) => string;
}

export interface FieldDiff {
  path: string;
  run1: string;
  run2: string;
  agree: boolean;
}

export interface FieldComparison<T> {
  run1: T | null;
  run2: T | null;
  readers: FieldReader<T>[];
}
