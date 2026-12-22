// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { AnyNodeKind, NodeKind } from "@engine/kinds/interfaces/kindTypes";

// Kinds are registered, not hard-wired: domain packs add theirs next to the built-ins.
export class NodeKindRegistry {
  private readonly kinds = new Map<string, AnyNodeKind>();

  public register<Config>(kind: NodeKind<Config>) {
    if (this.kinds.has(kind.kind)) throw new Error(`node kind "${kind.kind}" is already registered`);
    this.kinds.set(kind.kind, kind as unknown as AnyNodeKind);
    return this;
  }

  public has(name: string) {
    return this.kinds.has(name);
  }

  public get(name: string) {
    const kind = this.kinds.get(name);
    if (!kind) throw new Error(`unknown node kind "${name}"`);
    return kind as unknown as NodeKind<Record<string, unknown>>;
  }

  public list() {
    return [...this.kinds.values()];
  }
}
