// The prompts are written for models of half a billion to two billion parameters: short, one job each, and
// the format shown rather than described. A change here is a new `version` in the pipeline.

export const PLANNER_SYSTEM =
  "You turn a request for a Conway's Game of Life pattern into a JSON plan. You do not draw the pattern.";

export const PLANNER_TEMPLATE = `Kinds:
- still-life: never changes (block, beehive, loaf, boat)
- oscillator: comes back after a period (blinker, toad and beacon: period 2, pulsar: period 3)
- spaceship: moves (glider: period 4, displacement [1,1])
- dies: disappears

Give maxWidth, maxHeight and maxCells a little larger than the pattern needs. Give period only for an oscillator or a spaceship. In notes, name a known pattern that fits.

Request: {{request}}`;

export const GENERATOR_SYSTEM = "You write one JavaScript function that draws a Conway's Game of Life pattern.";

export const GENERATOR_TEMPLATE = `Write function pattern(). It returns the live cells as a list of [x, y]: x is the column, y is the row, both whole numbers from 0.

Example of the format, a pattern of three cells in a corner:
\`\`\`js
function pattern() {
  return [[0, 0], [1, 0], [0, 1]];
}
\`\`\`

Draw: {{plan.kind}}, {{plan.notes}}
{{#if plan.period}}Period: {{plan.period}}
{{/if}}At most {{plan.maxWidth}} wide, {{plan.maxHeight}} high, {{plan.maxCells}} cells.
{{#if feedback}}
Your answer number {{feedback.attempt}} was simulated and refused:
{{feedback.reasons}}
Draw a different pattern.
{{/if}}
Answer with the function only.`;
