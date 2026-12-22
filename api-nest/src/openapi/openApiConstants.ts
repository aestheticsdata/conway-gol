/** The security schemes of the document, by the names `DocumentBuilder` registers them under. */
export const OPENAPI_SECURITY = { session: "session", csrf: "csrf" } as const;

/** Who may call a route. A route that says nothing is public: the API has no global guard. */
export const ROUTE_ACCESS = {
  /** Behind `SessionAuthGuard`; an unsafe verb also checks the CSRF token. */
  session: "session",
  /** Open to a guest; a signed-in session gets more. */
  optionalSession: "optionalSession",
  /** Reads the session cookie before anyone is signed in: the pending password recovery. */
  recoverySession: "recoverySession",
} as const;

/** How a route's access travels from its decorator to `applySecurity`, which removes it. */
export const ACCESS_EXTENSION = "x-gol-access";

/** One tag per controller. */
export const OPENAPI_TAG = {
  health: "health",
  auth: "auth",
  patterns: "patterns",
} as const;

/** Nest's mount point: the JSON is at `/docs-json`, public as `/api/docs-json` behind nginx. */
export const DOCS_PATH = "docs";

/** nginx serves the API under `/api/` and strips the prefix: the document's paths are the API's own. */
export const PUBLIC_API_BASE = "/api";

/** The reference and console for this document. */
export const ITINERA_REFERENCE_URL = "https://itinera.1991computer.com/reference/conway-gol";
