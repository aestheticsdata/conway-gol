// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
export const LOCAL_FLAVOR = { ollama: "ollama", llamacpp: "llamacpp" } as const;

/** The only hosts a local provider may talk to (brief: "never any other host"). */
export const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export const DEFAULT_LOCAL_SERVERS = [
  { flavor: LOCAL_FLAVOR.ollama, baseUrl: "http://localhost:11434" },
  { flavor: LOCAL_FLAVOR.llamacpp, baseUrl: "http://localhost:8080" },
] as const;
