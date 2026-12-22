// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { GPU_VERDICT } from "@providers/gpu/constants";

import type { GpuLike, GpuReport } from "@providers/gpu/interfaces/gpuTypes";

// What the "Go live" screen shows about the machine: the adapter `requestAdapter()` returns, its
// limits, and a plain verdict. Weak means it cannot hold even the smallest chat model's buffers.
const MIN_BUFFER_BYTES = 256 * 1024 * 1024;

export async function probeGpu(gpu: GpuLike | undefined): Promise<GpuReport> {
  if (!gpu) {
    return {
      verdict: GPU_VERDICT.absent,
      message: "This browser has no WebGPU. Replay still shows the whole demo; Local works if Ollama runs here.",
    };
  }
  const adapter = await gpu.requestAdapter({ powerPreference: "high-performance" });
  if (!adapter) {
    return {
      verdict: GPU_VERDICT.absent,
      message: "WebGPU is present but no adapter is available (disabled, or blocklisted). Replay still works.",
    };
  }
  const limits = {
    maxBufferSize: adapter.limits.maxBufferSize,
    maxStorageBufferBindingSize: adapter.limits.maxStorageBufferBindingSize,
  };
  const info = { vendor: adapter.info?.vendor ?? "", architecture: adapter.info?.architecture ?? "", limits };
  const shaderF16 = adapter.features.has("shader-f16");
  if (limits.maxStorageBufferBindingSize < MIN_BUFFER_BYTES) {
    return {
      verdict: GPU_VERDICT.weak,
      adapter: info,
      shaderF16,
      message: "This GPU's buffers are too small for the local models. Replay shows the full demo.",
    };
  }
  return { verdict: GPU_VERDICT.ready, adapter: info, shaderF16, message: "WebGPU ready." };
}
