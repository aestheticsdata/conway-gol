// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
/** The lines of a streamed response body (NDJSON from Ollama, SSE from llama.cpp). */
export async function* lines(body: ReadableStream<Uint8Array> | null) {
  if (!body) return;
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let newline = buffer.indexOf("\n");
    while (newline >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (line) yield line;
      newline = buffer.indexOf("\n");
    }
  }
  const rest = (buffer + decoder.decode()).trim();
  if (rest) yield rest;
}
