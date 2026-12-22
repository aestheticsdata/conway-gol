// The prompts are written for models of half a billion to two billion parameters: short, one job each, and
// the format shown rather than described. A change here is a new `version` in the pipeline.

export const PLANNER_SYSTEM =
  "You turn a request for a Conway's Game of Life pattern into a JSON plan. You do not draw the pattern.";

export const PLANNER_TEMPLATE = `Kinds:
- still-life: never changes
- oscillator: repeats in place, with a period
- spaceship: repeats while it moves
- dies: disappears

Examples:
Request: something that stays exactly as it is
{"kind":"still-life","maxWidth":6,"maxHeight":6,"maxCells":12,"notes":"stays exactly as it is"}
Request: a small thing flipping between two shapes
{"kind":"oscillator","period":2,"maxWidth":6,"maxHeight":6,"maxCells":12,"notes":"small, flips between two shapes"}
Request: a big oscillator with period 3
{"kind":"oscillator","period":3,"maxWidth":15,"maxHeight":15,"maxCells":60,"notes":"big, period 3"}
Request: something that flies away in a diagonal
{"kind":"spaceship","period":4,"displacement":[1,1],"maxWidth":5,"maxHeight":5,"maxCells":8,"notes":"flies away in a diagonal"}

In notes, repeat the request in a few words.
Request: {{request}}`;

export const GENERATOR_SYSTEM =
  "You draw patterns of Conway's Game of Life as rows of text: # is a live cell, . is a dead one.";

export const GENERATOR_TEMPLATE = `Write function pattern(). It returns the drawing, one string per row, all the same length.

A block, which is a still-life:
\`\`\`js
function pattern() {
  return [
    "##",
    "##",
  ];
}
\`\`\`
A blinker, which is an oscillator of period 2:
\`\`\`js
function pattern() {
  return [
    "###",
  ];
}
\`\`\`

Now draw this: {{plan.notes}}. It is a {{plan.kind}}{{#if plan.period}} of period {{plan.period}}{{/if}}: at most {{plan.maxWidth}} wide, {{plan.maxHeight}} high and {{plan.maxCells}} live cells.
Only the rows: no loop, no comment.
{{#if feedback}}
Your answer number {{feedback.attempt}} was simulated and refused:
{{feedback.reasons}}
Write function pattern() again, corrected.
{{/if}}`;
