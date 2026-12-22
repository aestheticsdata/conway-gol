// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { CHAT_EVENT } from "@officina/engine";

import type {
  CallOptions,
  ChatEvent,
  ChatRequest,
  ClassifyRequest,
  EmbedRequest,
  ModelGateway,
} from "@officina/engine";
import type { ModelMap, ProviderKind, ProviderMap, RouterOptions } from "@providers/router/interfaces/routerTypes";

/** The gateway the engine gets: one provider globally, any node may be pointed at another. */
export class ProviderRouter implements ModelGateway {
  private readonly providers: ProviderMap;
  private readonly overrides = new Map<string, ProviderKind>();
  private readonly models = new Map<ProviderKind, ModelMap>();
  private readonly onToken: ((provider: ProviderKind) => void) | undefined;
  private current: ProviderKind;

  constructor(options: RouterOptions) {
    this.providers = { ...options.providers };
    this.current = options.active;
    this.onToken = options.onToken;
  }

  public get active() {
    return this.current;
  }

  public setActive(kind: ProviderKind) {
    if (!this.providers[kind]) throw new Error(`no ${kind} provider is available`);
    this.current = kind;
  }

  public setProvider(kind: ProviderKind, provider: ModelGateway) {
    this.providers[kind] = provider;
  }

  /**
   * Runs another model than the one a node names, on one provider: the small model for every node on a
   * modest GPU, or whatever Ollama has for the WebLLM ids. Undefined puts the named models back.
   */
  public setModelMap(kind: ProviderKind, map: ModelMap | undefined) {
    if (map === undefined) this.models.delete(kind);
    else this.models.set(kind, map);
  }

  public setOverride(nodeId: string, kind: ProviderKind | undefined) {
    if (kind === undefined) this.overrides.delete(nodeId);
    else this.overrides.set(nodeId, kind);
  }

  public providerFor(nodeId: string | undefined): ProviderKind {
    return (nodeId ? this.overrides.get(nodeId) : undefined) ?? this.current;
  }

  public async *chat(request: ChatRequest, options: CallOptions): AsyncIterable<ChatEvent> {
    const kind = this.providerFor(options.tag?.nodeId);
    const model = this.modelFor(kind, request.model);
    const sent = model === request.model ? request : { ...request, model };
    for await (const event of this.pick(kind).chat(sent, options)) {
      if (event.type === CHAT_EVENT.token) this.onToken?.(kind);
      if (event.type !== CHAT_EVENT.final) yield event;
      else yield model === request.model ? { ...event, provider: kind } : { ...event, provider: kind, model };
    }
  }

  public embed(request: EmbedRequest, options: CallOptions) {
    const kind = this.providerFor(options.tag?.nodeId);
    return this.pick(kind).embed({ ...request, model: this.modelFor(kind, request.model) }, options);
  }

  public classify(request: ClassifyRequest, options: CallOptions) {
    const kind = this.providerFor(options.tag?.nodeId);
    return this.pick(kind).classify({ ...request, model: this.modelFor(kind, request.model) }, options);
  }

  private modelFor(kind: ProviderKind, model: string) {
    return this.models.get(kind)?.[model] ?? model;
  }

  private pick(kind: ProviderKind) {
    const provider = this.providers[kind];
    if (!provider) throw new Error(`no ${kind} provider is available`);
    return provider;
  }
}
