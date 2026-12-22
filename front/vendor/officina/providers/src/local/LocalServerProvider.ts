// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { CHAT_EVENT } from "@officina/engine";
import { DEFAULT_LOCAL_SERVERS, LOCAL_FLAVOR, LOCAL_HOSTS } from "@providers/local/constants";
import { lines } from "@providers/local/streams";
import { readJsonAnswer } from "@providers/shared/jsonAnswer";
import { classifyByEmbedding } from "@providers/shared/similarity";

import type {
  CallOptions,
  ChatEvent,
  ChatRequest,
  ClassifyRequest,
  ClassifyResult,
  EmbedRequest,
  ModelGateway,
} from "@officina/engine";
import type {
  DetectOptions,
  FetchLike,
  LocalDetection,
  LocalFlavor,
  LocalServerOptions,
} from "@providers/local/interfaces/localTypes";

const DETECT_TIMEOUT_MS = 1500;

function assertLocal(baseUrl: string, allowedHosts: ReadonlySet<string>) {
  const { hostname } = new URL(baseUrl);
  if (!allowedHosts.has(hostname)) throw new Error(`a local provider only talks to localhost, not ${hostname}`);
}

async function json(response: Response) {
  if (!response.ok)
    throw new Error(`local server answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
  return response.json() as Promise<Record<string, unknown>>;
}

// Ollama or llama.cpp's server on this machine. Nothing leaves it: the constructor refuses any host
// that is not localhost (a headless caller may widen the list with `allowedHosts`, the browser never
// does). The browser cannot distinguish "not running" from "running, but not allowing
// this page's origin" (CORS): the detection hint names both and the fix for each.
export class LocalServerProvider implements ModelGateway {
  public readonly flavor: LocalFlavor;
  public readonly baseUrl: string;
  private readonly fetch: FetchLike;
  private readonly contextTokens: number | undefined;

  constructor(options: LocalServerOptions) {
    assertLocal(options.baseUrl, options.allowedHosts ?? LOCAL_HOSTS);
    this.flavor = options.flavor;
    this.baseUrl = options.baseUrl.replace(/\/$/, "");
    this.fetch = options.fetch ?? ((url, init) => fetch(url, init));
    this.contextTokens = options.contextTokens;
  }

  public static async detect(options: DetectOptions = {}): Promise<LocalDetection> {
    const doFetch = options.fetch ?? ((url, init) => fetch(url, init));
    const servers = options.servers ?? DEFAULT_LOCAL_SERVERS;
    const found = (
      await Promise.all(
        servers.map(async (server) => {
          try {
            const provider = new LocalServerProvider({ ...server, fetch: doFetch });
            const models = await provider.listModels(AbortSignal.timeout(options.timeoutMs ?? DETECT_TIMEOUT_MS));
            return [{ ...server, models }];
          } catch {
            return [];
          }
        }),
      )
    ).flat();
    const origin = options.origin ?? "this page's origin";
    const hint =
      found.length > 0
        ? ""
        : `No local model server answered. If Ollama is running, allow this page: OLLAMA_ORIGINS=${origin} ollama serve. ` +
          "For llama.cpp, start llama-server (it allows cross-origin requests by default) on port 8080.";
    return { found, hint };
  }

  public async listModels(signal?: AbortSignal) {
    const init = signal ? { signal } : {};
    if (this.flavor === LOCAL_FLAVOR.ollama) {
      const body = await json(await this.fetch(`${this.baseUrl}/api/tags`, init));
      return ((body.models ?? []) as { name: string }[]).map((model) => model.name);
    }
    const body = await json(await this.fetch(`${this.baseUrl}/v1/models`, init));
    return ((body.data ?? []) as { id: string }[]).map((model) => model.id);
  }

  public async *chat(request: ChatRequest, options: CallOptions): AsyncIterable<ChatEvent> {
    const started = performance.now();
    let first: number | undefined;
    let text = "";
    let usage = { promptTokens: 0, completionTokens: 0 };
    const response = await this.fetch(this.chatUrl(), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(this.chatBody(request)),
      signal: options.signal,
    });
    if (!response.ok) await json(response);
    for await (const line of lines(response.body)) {
      const parsed = this.parseLine(line);
      if (!parsed) continue;
      if (parsed.text) {
        first ??= performance.now();
        text += parsed.text;
        yield { type: CHAT_EVENT.token, text: parsed.text };
      }
      if (parsed.usage) usage = parsed.usage;
    }
    const end = performance.now();
    yield {
      type: CHAT_EVENT.final,
      text,
      ...(request.schema ? readJsonAnswer(text) : {}),
      usage,
      timings: { firstTokenMs: (first ?? end) - started, totalMs: end - started },
    };
  }

  public async embed(request: EmbedRequest, options: CallOptions) {
    const ollama = this.flavor === LOCAL_FLAVOR.ollama;
    const response = await this.fetch(`${this.baseUrl}${ollama ? "/api/embed" : "/v1/embeddings"}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: request.model, input: request.texts }),
      signal: options.signal,
    });
    const body = await json(response);
    if (ollama) return body.embeddings as number[][];
    return (body.data as { embedding: number[] }[]).map((item) => item.embedding);
  }

  public async classify(request: ClassifyRequest, options: CallOptions): Promise<ClassifyResult> {
    const vectors = await this.embed({ model: request.model, texts: [request.text, ...request.labels] }, options);
    return classifyByEmbedding(vectors, request.labels);
  }

  private chatUrl() {
    return `${this.baseUrl}${this.flavor === LOCAL_FLAVOR.ollama ? "/api/chat" : "/v1/chat/completions"}`;
  }

  private chatBody(request: ChatRequest) {
    if (this.flavor === LOCAL_FLAVOR.ollama) {
      return {
        model: request.model,
        messages: request.messages,
        stream: true,
        ...(request.schema ? { format: request.schema } : {}),
        options: {
          temperature: request.temperature,
          seed: request.seed,
          num_predict: request.maxTokens,
          ...(this.contextTokens ? { num_ctx: this.contextTokens } : {}),
        },
      };
    }
    return {
      model: request.model,
      messages: request.messages,
      stream: true,
      temperature: request.temperature,
      seed: request.seed,
      max_tokens: request.maxTokens,
      ...(request.schema ? { response_format: { type: "json_schema", json_schema: { schema: request.schema } } } : {}),
    };
  }

  private parseLine(line: string) {
    if (this.flavor === LOCAL_FLAVOR.ollama) {
      const chunk = JSON.parse(line) as {
        message?: { content?: string };
        done?: boolean;
        prompt_eval_count?: number;
        eval_count?: number;
      };
      return {
        text: chunk.message?.content ?? "",
        ...(chunk.done
          ? { usage: { promptTokens: chunk.prompt_eval_count ?? 0, completionTokens: chunk.eval_count ?? 0 } }
          : {}),
      };
    }
    if (!line.startsWith("data:")) return undefined;
    const data = line.slice(5).trim();
    if (data === "[DONE]") return undefined;
    const chunk = JSON.parse(data) as {
      choices?: { delta?: { content?: string | null } }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    return {
      text: chunk.choices?.[0]?.delta?.content ?? "",
      ...(chunk.usage
        ? {
            usage: {
              promptTokens: chunk.usage.prompt_tokens ?? 0,
              completionTokens: chunk.usage.completion_tokens ?? 0,
            },
          }
        : {}),
    };
  }
}
