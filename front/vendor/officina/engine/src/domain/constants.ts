// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
/**
 * The controls a pack's tour can point at: the shell marks each with a `data-tour` attribute. The names
 * carry the shell's own words ("canvas-view", "trace-views") so an app's anchors never collide with them.
 */
export const TOUR_ANCHOR = {
  overview: "overview",
  screens: "screens",
  replay: "replay",
  canvas: "canvas",
  legend: "legend",
  canvasView: "canvas-view",
  library: "library",
  inspector: "inspector",
  prompt: "prompt",
  inspectorTabs: "inspector-tabs",
  runControls: "run-controls",
  runReadout: "run-readout",
  traceViews: "trace-views",
  fork: "fork",
  runMenu: "run-menu",
  telemetry: "telemetry",
  palette: "palette",
  goLive: "go-live",
} as const;

/**
 * Where a step's card goes when no side of its control has room (a canvas that fills the screen): over
 * the top of the screen, the default, or at the bottom, beside the control's right edge.
 */
export const TOUR_OVER = { top: "top", bottom: "bottom" } as const;

/**
 * Where a step asks its card to go (an app's handoff names one per step): beside the control on its open side,
 * below it, inside it at the bottom right (a control that fills the screen), or in the middle with no control.
 * A step that names none keeps the shell's own order (beside on the left, below, above, over).
 */
export const TOUR_PLACE = { beside: "beside", below: "below", bottom: "bottom", centre: "centre" } as const;
