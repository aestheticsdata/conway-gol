// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { ClassifyResult } from "@officina/engine";

export function cosine(a: number[], b: number[]) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let index = 0; index < Math.min(a.length, b.length); index += 1) {
    const x = a[index] ?? 0;
    const y = b[index] ?? 0;
    dot += x * y;
    normA += x * x;
    normB += y * y;
  }
  return normA === 0 || normB === 0 ? 0 : dot / Math.sqrt(normA * normB);
}

/**
 * Zero-shot classification by embedding similarity: the text against each label, softmax over the
 * cosines (temperature 0.05, so a clear winner reads as one). `vectors[0]` is the text.
 */
export function classifyByEmbedding(vectors: number[][], labels: string[]): ClassifyResult {
  const [text = [], ...labelVectors] = vectors;
  const similarities = labelVectors.map((vector) => cosine(text, vector) / 0.05);
  const max = Math.max(...similarities);
  const weights = similarities.map((value) => Math.exp(value - max));
  const total = weights.reduce((sum, value) => sum + value, 0);
  const scores = Object.fromEntries(labels.map((label, index) => [label, (weights[index] ?? 0) / total]));
  const best = labels[similarities.indexOf(max)] ?? labels[0] ?? "";
  return { label: best, scores };
}
