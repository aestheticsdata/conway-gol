export const PATTERN_KIND = {
  stillLife: "still-life",
  oscillator: "oscillator",
  spaceship: "spaceship",
  dies: "dies",
  chaotic: "chaotic",
} as const;

/** How far `measure` looks before it calls a pattern chaotic. */
export const DEFAULT_MAX_GENERATIONS = 512;
