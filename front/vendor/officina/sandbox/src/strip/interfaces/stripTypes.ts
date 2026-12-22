// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { TOKEN } from "@sandbox/strip/constants";

export type TokenKind = (typeof TOKEN)[keyof typeof TOKEN];

export interface Token {
  kind: TokenKind;
  text: string;
  start: number;
}
