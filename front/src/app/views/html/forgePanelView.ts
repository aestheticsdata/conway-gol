import { FORGE_NODE, STEP_STATUS } from "@forge/constants";
import { FORGE_EXAMPLES } from "@forge/examples";
import { APP_TEXTS } from "@texts";
import { createButton } from "@ui/components/button/createButton";
import { MAX_REQUEST_LENGTH } from "@ui/controls/forge/constants";

const TEXTS = APP_TEXTS.forge;
const STEPS = [FORGE_NODE.planner, FORGE_NODE.generator, FORGE_NODE.rules, FORGE_NODE.simulate] as const;

function createExamples(): string {
  return FORGE_EXAMPLES.map(
    (example) =>
      `<button type="button" class="forge-example" data-request="${example}" data-testid="forge-example">${example}</button>`,
  ).join("");
}

function createRequestSection(): string {
  return `
    <form class="forge-request">
      <label for="forge-request">${TEXTS.requestLabel}</label>
      <input
        id="forge-request"
        type="text"
        maxlength="${MAX_REQUEST_LENGTH}"
        autocomplete="off"
        placeholder="${TEXTS.requestPlaceholder}"
        data-testid="forge-request"
      >
      <div class="forge-examples" role="group" aria-label="${TEXTS.examplesLabel}">${createExamples()}</div>
      <div class="forge-actions">
        ${createButton({ className: "forge-run", label: TEXTS.run, testId: "forge-run", type: "submit" })}
        ${createButton({ className: "forge-stop", disabled: true, label: TEXTS.stop, testId: "forge-stop" })}
      </div>
      <p class="forge-message" role="status" data-testid="forge-message"></p>
    </form>
  `;
}

function createSteps(): string {
  return STEPS.map(
    (step) => `
      <li class="forge-step" data-step="${step}" data-status="${STEP_STATUS.waiting}" data-testid="forge-step">
        <span class="forge-step__mark" aria-hidden="true"></span>
        <span class="forge-step__name">${TEXTS.steps[step]}</span>
        <span class="forge-step__status">${TEXTS.statuses[STEP_STATUS.waiting]}</span>
      </li>
    `,
  ).join("");
}

function createLiveSection(): string {
  return `
    <div class="forge-live">
      <p class="forge-live__source" data-testid="forge-source"></p>
      <p class="forge-live__detail"></p>
      <div class="forge-live__choice" hidden>
        <label for="forge-model">${TEXTS.live.modelLabel}</label>
        <select id="forge-model" data-testid="forge-model"></select>
      </div>
      <progress class="forge-live__progress" max="1" value="0" hidden></progress>
      ${createButton({ className: "forge-live__action", label: TEXTS.live.goLive, testId: "forge-live" })}
    </div>
  `;
}

export function createForgePanel(): string {
  return `
    <div class="forge-pane" data-testid="forge-pane" style="display: none">
      ${createRequestSection()}
      <ol class="forge-steps">${createSteps()}</ol>
      <div class="forge-result" hidden>
        <div class="forge-result__header">
          <h2 class="forge-heading">${TEXTS.attemptsLabel}</h2>
          <span class="forge-origin" data-testid="forge-origin"></span>
        </div>
        <ol class="forge-attempts" data-testid="forge-attempts"></ol>
        <pre class="forge-code" tabindex="0" aria-label="${TEXTS.codeLabel}"></pre>
        ${createButton({ className: "forge-send", disabled: true, label: TEXTS.sendToDrawing, testId: "forge-send" })}
      </div>
      ${createLiveSection()}
    </div>
  `;
}
