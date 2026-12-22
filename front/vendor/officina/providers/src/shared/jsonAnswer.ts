// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
const OPENERS: Record<string, string> = { "{": "}", "[": "]" };

/**
 * The longest prefix of `text` that ends on a closed object or array, with what is still open closed
 * after it: a truncated `{"items":[{…},{…},{"na` becomes `{"items":[{…},{…}]}`. Undefined when nothing
 * was closed yet. Brackets inside strings are text, not structure.
 */
function closeTruncated(text: string) {
  const open: string[] = [];
  let inString = false;
  let escaped = false;
  let kept: string | undefined;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i] ?? "";
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
    } else if (char === '"') inString = true;
    else if (OPENERS[char]) open.push(OPENERS[char]);
    else if (char === open.at(-1)) {
      open.pop();
      kept = text.slice(0, i + 1) + open.toReversed().join("");
    }
  }
  return kept;
}

function parsed(text: string | undefined): unknown {
  if (text === undefined) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * A model's answer read as JSON, never throwing: a local model's answer is cut where its token limit
 * falls, mid-object. Complete JSON is `json`; a cut answer is `incomplete`, with in `json` the part
 * that was complete (whole objects and arrays only) when there is one. The caller decides what an
 * incomplete answer is worth; the provider does not fail the step over it.
 */
export function readJsonAnswer(text: string) {
  const whole = parsed(text);
  if (whole !== undefined) return { json: whole };
  const partial = parsed(closeTruncated(text));
  return partial === undefined ? { incomplete: true } : { json: partial, incomplete: true };
}
