// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { BUILTIN_KIND } from "@engine/kinds/constants";
import { conditionHolds } from "@engine/spec/condition";
import { conditionSchema } from "@engine/spec/schemas";
import { z } from "zod";

import type { NodeKind } from "@engine/kinds/interfaces/kindTypes";

const configSchema = z.object({
  routes: z.array(z.object({ port: z.string().min(1), when: conditionSchema })).min(1),
  otherwise: z.string().optional(),
});

/** A conditional branch: the input goes out on the first route whose condition holds. */
export const routerKind: NodeKind<z.infer<typeof configSchema>> = {
  kind: BUILTIN_KIND.router,
  description: "Sends its input down the first matching route",
  configSchema,
  defaultPorts: (config) => ({
    in: [{ name: "in", schema: {} }],
    out: [...config.routes.map((route) => route.port), ...(config.otherwise ? [config.otherwise] : [])].map((name) => ({
      name,
      schema: {},
    })),
  }),
  cacheable: true,
  async execute({ config, inputs }) {
    const port = config.routes.find((route) => conditionHolds(route.when, inputs.in))?.port ?? config.otherwise;
    if (!port) throw new Error("no route matched and the router has no `otherwise`");
    return { outputs: { [port]: { type: "routed", value: inputs.in } } };
  },
  summarize: (outputs) => `→ ${Object.keys(outputs)[0] ?? "—"}`,
};
