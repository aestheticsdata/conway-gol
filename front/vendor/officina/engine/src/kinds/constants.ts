// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
export const HUMAN_DECISION = { approve: "approve", edit: "edit", reject: "reject" } as const;

/** Built-in kinds. Gates and code-exec arrive with the sandbox (P3); domain packs add their own. */
export const BUILTIN_KIND = {
  input: "input",
  llm: "llm",
  embed: "embed",
  classify: "classify",
  tool: "tool",
  router: "router",
  loop: "loop",
  human: "human",
  fanout: "fanout",
  merge: "merge",
  output: "output",
} as const;

export const NODE_FLAG = {
  approximateReplay: "approximate-replay",
  /** A model's JSON answer stayed incomplete after every ask: the step went on with the complete part. */
  incompleteAnswer: "incomplete-answer",
} as const;

export const ARTIFACT_TYPE = {
  text: "text",
  json: "json",
  vectors: "vectors",
  label: "label",
  verdict: "verdict",
  feedback: "feedback",
  list: "list",
} as const;

/** Gate kinds. All emit GateVerdict and output a `verdict` port. The test gate lives in @officina/sandbox. */
export const GATE_KIND = {
  schema: "schemaGate",
  test: "testGate",
  rule: "ruleGate",
  judge: "judgeGate",
  consensus: "consensusGate",
  human: "humanGate",
} as const;

export const RULE_KIND = {
  regex: "regex",
  forbidden: "forbidden",
  range: "range",
  required: "required",
  /** The value is a regex: it must match every `matches` example and none of the `rejects`. */
  examples: "examples",
} as const;

export const COMPARE = { json: "json", text: "text" } as const;

/** What an llm node keeps of its answer: all of it, or the code (the first fenced block, fences off). */
export const LLM_EXTRACT = { text: "text", code: "code" } as const;
