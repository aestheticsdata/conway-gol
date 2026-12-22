export const SESSION_COOKIE_NAME = "cgl.sid";
/** The header a write behind the session carries its CSRF token in (Express lowercases names). */
export const CSRF_HEADER = "x-csrf-token";
export const SESSION_COOKIE_MAX_AGE_MS = 20 * 60 * 1000;

export interface SessionCookieOptions {
  httpOnly: true;
  path: "/";
  secure: boolean;
  sameSite: "lax";
}

export function getSessionCookieOptions(isProduction: boolean): SessionCookieOptions {
  return {
    httpOnly: true,
    path: "/",
    secure: isProduction,
    sameSite: "lax",
  };
}
