import { FORGE_NODE, FORGE_OUTCOME, STEP_STATUS } from "@forge/constants";
import { readPlan } from "@forge/plan";
import { EVENT, RUN_STATUS } from "@officina/engine";

import type { MeasuredPattern } from "@forge/interfaces/forgeTypes";
import type { ForgeAttempt, ForgeProgress, ForgeStep, StepStatus } from "@forge/interfaces/progressTypes";
import type { ArtifactRef, GateVerdict, NodeFailed, RunEvent, RunFinished } from "@officina/engine";

export const FORGE_STEPS: readonly ForgeStep[] = [
  FORGE_NODE.planner,
  FORGE_NODE.generator,
  FORGE_NODE.rules,
  FORGE_NODE.simulate,
];

export const NO_PROGRESS: ForgeProgress = {
  outcome: FORGE_OUTCOME.running,
  steps: {
    [FORGE_NODE.planner]: STEP_STATUS.waiting,
    [FORGE_NODE.generator]: STEP_STATUS.waiting,
    [FORGE_NODE.rules]: STEP_STATUS.waiting,
    [FORGE_NODE.simulate]: STEP_STATUS.waiting,
  },
  attempts: [],
};

function isStep(nodeId: string): nodeId is ForgeStep {
  return FORGE_STEPS.some((step) => step === nodeId);
}

function withStep(progress: ForgeProgress, step: ForgeStep, status: StepStatus): ForgeProgress {
  return { ...progress, steps: { ...progress.steps, [step]: status } };
}

function withLastAttempt(progress: ForgeProgress, change: (attempt: ForgeAttempt) => ForgeAttempt): ForgeProgress {
  const last = progress.attempts.at(-1);
  return last ? { ...progress, attempts: [...progress.attempts.slice(0, -1), change(last)] } : progress;
}

/** A new attempt puts the checks after it back to waiting. */
function startStep(progress: ForgeProgress, step: ForgeStep): ForgeProgress {
  if (step !== FORGE_NODE.generator) return withStep(progress, step, STEP_STATUS.running);
  const attempt = { number: progress.attempts.length + 1, code: "", reasons: [] };
  return {
    ...progress,
    steps: { ...NO_PROGRESS.steps, [FORGE_NODE.planner]: STEP_STATUS.done, [step]: STEP_STATUS.running },
    attempts: [...progress.attempts, attempt],
  };
}

function onVerdict(progress: ForgeProgress, { nodeId, verdict }: GateVerdict): ForgeProgress {
  if (!isStep(nodeId)) return progress;
  const judged = withStep(progress, nodeId, verdict.pass ? STEP_STATUS.done : STEP_STATUS.refused);
  if (nodeId === FORGE_NODE.rules) return judged;
  // Code the rules refused is not simulated: the gate only passes their reasons on.
  const checked =
    progress.steps[FORGE_NODE.rules] === STEP_STATUS.refused ? withStep(judged, nodeId, STEP_STATUS.skipped) : judged;
  const pattern = verdict.evidence as MeasuredPattern | undefined;
  return withLastAttempt(checked, (attempt) => ({
    ...attempt,
    passed: verdict.pass,
    reasons: verdict.reasons,
    ...(pattern ? { pattern } : {}),
  }));
}

function onFailure(progress: ForgeProgress, { nodeId, error, aborted }: NodeFailed): ForgeProgress {
  if (nodeId === FORGE_NODE.giveUp) return { ...progress, outcome: FORGE_OUTCOME.exhausted };
  const failed = isStep(nodeId) ? withStep(progress, nodeId, STEP_STATUS.failed) : progress;
  return aborted ? failed : { ...failed, error };
}

function onFinish(progress: ForgeProgress, { status }: RunFinished): ForgeProgress {
  if (status === RUN_STATUS.cancelled) return { ...progress, outcome: FORGE_OUTCOME.stopped };
  if (status === RUN_STATUS.succeeded) return { ...progress, outcome: FORGE_OUTCOME.succeeded };
  return progress.outcome === FORGE_OUTCOME.exhausted ? progress : { ...progress, outcome: FORGE_OUTCOME.failed };
}

/** The progress after one more event. `read` reads an artifact: events only name them. */
export function nextProgress(
  progress: ForgeProgress,
  event: RunEvent,
  read: (ref: ArtifactRef) => unknown,
): ForgeProgress {
  switch (event.type) {
    case EVENT.nodeStarted:
      return isStep(event.nodeId) ? startStep(progress, event.nodeId) : progress;
    case EVENT.tokenStreamed:
      if (event.nodeId !== FORGE_NODE.generator) return progress;
      return withLastAttempt(progress, (attempt) => ({ ...attempt, code: attempt.code + event.text }));
    case EVENT.nodeSucceeded: {
      if (event.nodeId === FORGE_NODE.planner) {
        const done = withStep(progress, FORGE_NODE.planner, STEP_STATUS.done);
        return event.outputs.out ? { ...done, plan: readPlan(read(event.outputs.out)) } : done;
      }
      return event.nodeId === FORGE_NODE.generator
        ? withStep(progress, FORGE_NODE.generator, STEP_STATUS.done)
        : progress;
    }
    case EVENT.gateVerdict:
      return onVerdict(progress, event);
    case EVENT.nodeFailed:
      return onFailure(progress, event);
    case EVENT.runFinished:
      return onFinish(progress, event);
    default:
      return progress;
  }
}
