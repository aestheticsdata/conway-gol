// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { WEIGHT_URL } from "@providers/browser/constants";

import type { MeteredCache, WeightMeter } from "@providers/browser/interfaces/browserTypes";

const urlOf = (request: RequestInfo | URL) =>
  typeof request === "string" ? request : request instanceof URL ? request.href : request.url;

/** The same response, its body counted chunk by chunk as it is read. */
export function countedResponse(response: Response, onChunk: (bytes: number) => void) {
  if (!response.body) return response;
  const reader = response.body.getReader();
  const counted = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) {
        controller.close();
        return;
      }
      onChunk(value.byteLength);
      controller.enqueue(value);
    },
    cancel: (reason) => reader.cancel(reason),
  });
  return new Response(counted, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

/** Adds up the chunks and hands the sum over at most once per `flushMs`: a count, never a guess. */
export function batchedBytes(onBytes: (bytes: number) => void, flushMs: number) {
  let waiting = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (bytes: number) => {
    waiting += bytes;
    timer ??= setTimeout(() => {
      timer = undefined;
      const counted = waiting;
      waiting = 0;
      onBytes(counted);
    }, flushMs);
  };
}

/**
 * WebLLM downloads a weight shard with `cache.add(url)`, and reports only once the whole shard is in
 * (tens of megabytes): between two reports nothing says the download is alive. This stands in front of
 * `add` for the shards: the same fetch, the same entry in the same cache, with the body counted as it
 * streams. Anything else, and a shard that fails, goes through as before.
 */
export function meterCacheAdds(cache: MeteredCache, meter: WeightMeter) {
  const add = cache.add;
  cache.add = async function meteredAdd(this: MeteredCache, request: RequestInfo | URL) {
    if (!WEIGHT_URL.test(urlOf(request))) return add.call(this, request);
    const response = await meter.fetch(request);
    // `cache.add` refuses a response that is not ok: so does this.
    if (!response.ok) throw new TypeError(`Failed to fetch ${urlOf(request)}: ${response.status}`);
    await this.put(request, countedResponse(response, meter.onChunk));
  };
}
