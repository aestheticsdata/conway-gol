/** The requests offered under the field. Each one has a recording: `recordings/`, checked by its test. */
export const FORGE_EXAMPLES = [
  "a still life",
  "a small oscillator with period 2",
  "a small still life with 4 cells",
  "a glider",
] as const;

function normalized(text: string) {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

/** The example a text is, spelled as it was recorded; undefined for a request only a live model can answer. */
export function findExample(text: string) {
  return FORGE_EXAMPLES.find((example) => normalized(example) === normalized(text));
}
