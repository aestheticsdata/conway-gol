// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { ModelGateway } from "@officina/engine";
import type { PROVIDER } from "@providers/router/constants";

export type ProviderKind = (typeof PROVIDER)[keyof typeof PROVIDER];

export type ProviderMap = Partial<Record<ProviderKind, ModelGateway>>;

export interface RouterOptions {
  providers: ProviderMap;
  active: ProviderKind;
  /** Called for every streamed token (the ProviderBar's tokens/s). */
  onToken?: (provider: ProviderKind) => void;
}

/** Model ids as the pipeline names them → the model that runs instead, for one provider. */
export type ModelMap = Readonly<Record<string, string>>;
