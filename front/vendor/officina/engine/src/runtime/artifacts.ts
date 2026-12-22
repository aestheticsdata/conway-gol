// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import { hashOf } from "@engine/cache/canonical";

import type { Artifact } from "@engine/events/interfaces/eventTypes";
import type { ArtifactRequest } from "@engine/runtime/interfaces/runtimeTypes";

/** Content-addressed: the hash covers type and value; the id also covers who produced it. */
export async function makeArtifact(request: ArtifactRequest): Promise<Artifact> {
  const { draft, producedBy, inputsHashes } = request;
  const contentHash = await hashOf({ type: draft.type, value: draft.value });
  const id = await hashOf({ contentHash, producedBy });
  return { id, contentHash, type: draft.type, value: draft.value, producedBy, inputsHashes };
}

export function refOf(artifact: Artifact) {
  return { id: artifact.id, contentHash: artifact.contentHash, type: artifact.type };
}
