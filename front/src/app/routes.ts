import type { AppPath } from "@navigation/NavigationAdapter";
import type { Mode } from "@ui/controls/simulation/ModeSelector";

export const LOGIN_ROUTE = "/login";
export const REGISTER_ROUTE = "/register";
export const ABOUT_ROUTE = "/about";
export const SIMULATION_ROUTE = "/simulation";
export const ZOO_ROUTE = "/zoo";
export const DRAWING_ROUTE = "/drawing";
export const FORGE_ROUTE = "/forge";
export const SETTINGS_ROUTE = "/settings";
export const DOCUMENTATION_ROUTE = "/documentation";
export const LEXICON_ROUTE = "/lexicon";

export type WorkspaceRoute = typeof SIMULATION_ROUTE | typeof ZOO_ROUTE | typeof DRAWING_ROUTE | typeof FORGE_ROUTE;

export const DEFAULT_APP_ROUTE: AppPath = LOGIN_ROUTE;

export const PUBLIC_APP_ROUTES: readonly AppPath[] = [LOGIN_ROUTE, REGISTER_ROUTE, ABOUT_ROUTE];
export const AUTH_ENTRY_APP_ROUTES: readonly AppPath[] = [LOGIN_ROUTE, REGISTER_ROUTE];
export const GUEST_STUDIO_APP_ROUTES: readonly AppPath[] = [
  SIMULATION_ROUTE,
  ZOO_ROUTE,
  DRAWING_ROUTE,
  FORGE_ROUTE,
  DOCUMENTATION_ROUTE,
  LEXICON_ROUTE,
];
export const AUTH_ONLY_APP_ROUTES: readonly AppPath[] = [SETTINGS_ROUTE];

export const WORKSPACE_ROUTE_TO_MODE: Record<WorkspaceRoute, Mode> = {
  [SIMULATION_ROUTE]: "random",
  [ZOO_ROUTE]: "zoo",
  [DRAWING_ROUTE]: "drawing",
  [FORGE_ROUTE]: "forge",
};

export const MODE_TO_WORKSPACE_ROUTE: Record<Mode, WorkspaceRoute> = {
  random: SIMULATION_ROUTE,
  zoo: ZOO_ROUTE,
  drawing: DRAWING_ROUTE,
  forge: FORGE_ROUTE,
};

export function isAuthEntryAppRoute(path: AppPath): boolean {
  return AUTH_ENTRY_APP_ROUTES.includes(path);
}

export function isAuthOnlyAppRoute(path: AppPath): boolean {
  return AUTH_ONLY_APP_ROUTES.includes(path);
}

export function isGuestStudioAppRoute(path: AppPath): boolean {
  return GUEST_STUDIO_APP_ROUTES.includes(path);
}
