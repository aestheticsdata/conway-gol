// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { CHAT_EVENT, CHAT_ROLE } from "@engine/gateway/constants";
import { ARTIFACT_TYPE, BUILTIN_KIND, LLM_EXTRACT, NODE_FLAG } from "@engine/kinds/constants";
import { renderTemplate } from "@engine/kinds/template";
import { jsonSchemaSchema } from "@engine/spec/schemas";
import { z } from "zod";

import type { ChatFinal, ChatMessage } from "@engine/gateway/interfaces/gatewayTypes";
import type { NodeKind } from "@engine/kinds/interfaces/kindTypes";

// Temperature and seed are explicit config (determinism): same inputs + same seed = same cache key.
const configSchema = z.object({
  model: z.string().min(1),
  prompt: z.object({ template: z.string(), version: z.number().int().nonnegative() }),
  system: z.string().optional(),
  temperature: z.number().min(0).max(2),
  seed: z.number().int(),
  maxTokens: z.number().int().positive(),
  /** When set, the answer is JSON constrained to this schema. */
  schema: jsonSchemaSchema.optional(),
  priority: z.number().int().optional(),
  /** "code": keep the first fenced block's content (small models wrap code in markdown). */
  extract: z.enum([LLM_EXTRACT.text, LLM_EXTRACT.code]).optional(),
});

const FENCE = /```[\w-]*[^\S\n]*\n([\s\S]*?)\n?```/;
/** A fence opened and never closed: the answer ran out of tokens inside it. */
const OPEN_FENCE = /```[\w-]*[^\S\n]*\n([\s\S]*)$/;

/** The first fenced block's content (closed or not), or the whole answer when it has none. */
export function extractCode(text: string) {
  return (text.match(FENCE)?.[1] ?? text.match(OPEN_FENCE)?.[1] ?? text).trim();
}

export const llmKind: NodeKind<z.infer<typeof configSchema>> = {
  kind: BUILTIN_KIND.llm,
  description: "A language-model call with a prompt template over the node's inputs",
  configSchema,
  defaultPorts: (config) => ({
    in: [{ name: "in", schema: {} }],
    out: [{ name: "out", schema: config.schema ?? { type: "string" } }],
  }),
  cacheable: true,
  async execute({ config, inputs, gateway, emitToken, flag }) {
    const messages: ChatMessage[] = [];
    if (config.system) messages.push({ role: CHAT_ROLE.system, content: config.system });
    messages.push({ role: CHAT_ROLE.user, content: renderTemplate(config.prompt.template, inputs) });
    let final: ChatFinal | undefined;
    for await (const event of gateway.chat({
      model: config.model,
      messages,
      temperature: config.temperature,
      seed: config.seed,
      maxTokens: config.maxTokens,
      ...(config.schema ? { schema: config.schema } : {}),
    })) {
      if (event.type === CHAT_EVENT.token) emitToken(event.text);
      else final = event;
    }
    if (!final) throw new Error("the model stream ended without a final answer");
    if (final.approximate) flag(NODE_FLAG.approximateReplay);
    if (config.schema) {
      if (final.json === undefined) throw new Error("expected a JSON answer and got none");
      return { outputs: { out: { type: ARTIFACT_TYPE.json, value: final.json } } };
    }
    const value = config.extract === LLM_EXTRACT.code ? extractCode(final.text) : final.text;
    return { outputs: { out: { type: ARTIFACT_TYPE.text, value } } };
  },
  summarize: ({ out }) => (typeof out === "string" ? `${out.length} chars` : "json"),
};
