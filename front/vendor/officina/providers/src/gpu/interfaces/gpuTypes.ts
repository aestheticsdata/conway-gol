// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { GPU_VERDICT } from "@providers/gpu/constants";

export type GpuVerdict = (typeof GPU_VERDICT)[keyof typeof GPU_VERDICT];

/** The slice of navigator.gpu the probe uses (so it runs, and is tested, without a browser). */
export interface GpuLike {
  requestAdapter(options?: AdapterRequest): Promise<AdapterLike | null>;
}

export interface AdapterRequest {
  powerPreference?: string;
}

export interface AdapterLike {
  info?: { vendor?: string; architecture?: string } | undefined;
  limits: { maxBufferSize: number; maxStorageBufferBindingSize: number };
  features: { has(feature: string): boolean };
}

export interface AdapterInfo {
  vendor: string;
  architecture: string;
  limits: { maxBufferSize: number; maxStorageBufferBindingSize: number };
}

export interface GpuReport {
  verdict: GpuVerdict;
  message: string;
  adapter?: AdapterInfo;
  shaderF16?: boolean;
}
