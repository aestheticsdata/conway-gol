import { FORGE_NODE, FORGE_OUTCOME, STEP_STATUS } from "@forge/constants";
import { queryAll, queryRequired } from "@lib/dom/dom";
import { APP_TEXTS, formatForgePlan, formatModelLoad } from "@texts";
import { LIVE_STATE } from "@ui/controls/forge/constants";

import type { ForgeAttempt, ForgeProgress, ForgeStep } from "@forge/interfaces/progressTypes";
import type { ForgePanelOptions, ForgePanelView, LiveState } from "@ui/controls/forge/interfaces/forgePanelTypes";

const TEXTS = APP_TEXTS.forge;

/** The Markdown fence models put around code. */
const CODE_FENCE = /^```\w*\n?|\n?```\s*$/g;

/** The Forge's right pane: it draws what it is given and reports clicks; the session decides. */
class ForgePanel {
  private readonly _options: ForgePanelOptions;
  private readonly _pane: HTMLElement;
  private readonly _form: HTMLFormElement;
  private readonly _request: HTMLInputElement;
  private readonly _run: HTMLButtonElement;
  private readonly _stop: HTMLButtonElement;
  private readonly _message: HTMLElement;
  private readonly _steps: HTMLElement[];
  private readonly _result: HTMLElement;
  private readonly _origin: HTMLElement;
  private readonly _attempts: HTMLElement;
  private readonly _code: HTMLElement;
  private readonly _send: HTMLButtonElement;
  private readonly _source: HTMLElement;
  private readonly _detail: HTMLElement;
  private readonly _choice: HTMLElement;
  private readonly _model: HTMLSelectElement;
  private readonly _progress: HTMLProgressElement;
  private readonly _liveAction: HTMLButtonElement;
  private _live: LiveState = { kind: LIVE_STATE.checking };

  constructor(options: ForgePanelOptions) {
    this._options = options;
    this._pane = queryRequired<HTMLElement>(".forge-pane", options.root);
    this._form = queryRequired<HTMLFormElement>(".forge-request", this._pane);
    this._request = queryRequired<HTMLInputElement>("#forge-request", this._pane);
    this._run = queryRequired<HTMLButtonElement>(".forge-run", this._pane);
    this._stop = queryRequired<HTMLButtonElement>(".forge-stop", this._pane);
    this._message = queryRequired<HTMLElement>(".forge-message", this._pane);
    this._steps = queryAll<HTMLElement>(".forge-step", this._pane);
    this._result = queryRequired<HTMLElement>(".forge-result", this._pane);
    this._origin = queryRequired<HTMLElement>(".forge-origin", this._pane);
    this._attempts = queryRequired<HTMLElement>(".forge-attempts", this._pane);
    this._code = queryRequired<HTMLElement>(".forge-code", this._pane);
    this._send = queryRequired<HTMLButtonElement>(".forge-send", this._pane);
    this._source = queryRequired<HTMLElement>(".forge-live__source", this._pane);
    this._detail = queryRequired<HTMLElement>(".forge-live__detail", this._pane);
    this._choice = queryRequired<HTMLElement>(".forge-live__choice", this._pane);
    this._model = queryRequired<HTMLSelectElement>("#forge-model", this._pane);
    this._progress = queryRequired<HTMLProgressElement>(".forge-live__progress", this._pane);
    this._liveAction = queryRequired<HTMLButtonElement>(".forge-live__action", this._pane);

    // The pane is thrown away with its screen, and these listeners with it.
    this._form.addEventListener("submit", this._onSubmit);
    this._stop.addEventListener("click", options.onStop);
    this._send.addEventListener("click", options.onSendToDrawing);
    this._liveAction.addEventListener("click", this._onLiveAction);
    this._attempts.addEventListener("click", this._onAttemptClick);
    for (const example of queryAll<HTMLButtonElement>(".forge-example", this._pane)) {
      example.addEventListener("click", () => {
        this._request.value = example.dataset.request ?? "";
        this._submit();
      });
    }
    this.setLive(this._live);
  }

  public show() {
    this._pane.style.display = "flex";
  }

  public setMessage(message: string) {
    this._message.textContent = message;
  }

  /** Between the click and the first event: the engine and the recordings are being fetched. */
  public setBusy(busy: boolean) {
    this._run.disabled = busy;
    this._stop.disabled = !busy;
  }

  public render({ progress, recorded, selected }: ForgePanelView) {
    this.setBusy(progress?.outcome === FORGE_OUTCOME.running);
    this._renderSteps(progress);
    this._result.hidden = !progress || progress.attempts.length === 0;
    if (!progress) return;
    this._origin.textContent = recorded ? TEXTS.origins.recorded : TEXTS.origins.live;
    this._renderAttempts(progress.attempts, selected);
    const attempt = progress.attempts.find(({ number }) => number === selected) ?? progress.attempts.at(-1);
    this._renderCode((attempt?.code ?? "").replace(CODE_FENCE, ""));
    this._send.disabled = !attempt?.pattern;
  }

  public setLive(state: LiveState) {
    this._live = state;
    const { live } = TEXTS;
    this._source.textContent = state.kind === LIVE_STATE.live ? live.sourceLive(state.name) : live.sourceReplay;
    this._choice.hidden = state.kind !== LIVE_STATE.choosing;
    this._progress.hidden = state.kind !== LIVE_STATE.loading;
    this._liveAction.disabled = state.kind === LIVE_STATE.checking || state.kind === LIVE_STATE.unavailable;
    this._liveAction.textContent = live.actions[state.kind];
    this._detail.textContent = state.kind === LIVE_STATE.unavailable ? state.reason : live.details[state.kind];
    if (state.kind === LIVE_STATE.loading) {
      this._progress.value = state.load.fraction;
      this._detail.textContent = formatModelLoad(state.load);
    }
    if (state.kind === LIVE_STATE.choosing) {
      const options = state.models.map(({ id, name, sizeGB }) => new Option(live.model(name, sizeGB), id));
      this._model.replaceChildren(...options);
      // Smallest first: the largest is the one that gets patterns right often enough.
      this._model.selectedIndex = options.length - 1;
    }
  }

  private _onSubmit = (event: Event) => {
    event.preventDefault();
    this._submit();
  };

  private _submit() {
    const request = this._request.value.trim();
    if (request) this._options.onForge(request);
    else this.setMessage(TEXTS.requestMissing);
  }

  private _onLiveAction = () => {
    switch (this._live.kind) {
      case LIVE_STATE.replay:
        this._options.onGoLive();
        break;
      case LIVE_STATE.choosing:
        this._options.onLoadModel(this._model.value);
        break;
      default:
        this._options.onGoReplay();
    }
  };

  private _onAttemptClick = (event: Event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-attempt]") : null;
    if (button) this._options.onSelectAttempt(Number(button.dataset.attempt));
  };

  private _renderSteps(progress: ForgeProgress | undefined) {
    for (const item of this._steps) {
      const step = item.dataset.step as ForgeStep;
      const status = progress?.steps[step] ?? STEP_STATUS.waiting;
      item.dataset.status = status;
      const planned = step === FORGE_NODE.planner && progress?.plan;
      const text = planned ? formatForgePlan(planned) : TEXTS.statuses[status];
      queryRequired<HTMLElement>(".forge-step__status", item).textContent = text;
    }
  }

  /** Rows are kept and updated in place: a token every few milliseconds must not steal the focus or a click. */
  private _renderAttempts(attempts: ForgeAttempt[], selected: number | undefined) {
    while (this._attempts.children.length > attempts.length) this._attempts.lastElementChild?.remove();
    attempts.forEach((attempt, index) => {
      let button = this._attempts.children[index]?.firstElementChild as HTMLButtonElement | undefined;
      if (!button) {
        const item = document.createElement("li");
        button = document.createElement("button");
        button.type = "button";
        button.className = "forge-attempt";
        button.dataset.testid = "forge-attempt";
        item.append(button);
        this._attempts.append(item);
      }
      const verdict = this._verdictText(attempt);
      const label = `${attempt.number}. ${verdict}`;
      if (button.textContent !== label) {
        button.textContent = label;
        this._attempts.scrollTop = this._attempts.scrollHeight;
      }
      button.dataset.attempt = String(attempt.number);
      button.dataset.passed = String(attempt.passed ?? "");
      button.setAttribute("aria-pressed", String(attempt.number === selected));
    });
  }

  private _verdictText({ passed, reasons }: ForgeAttempt) {
    if (passed === undefined) return TEXTS.attemptPending;
    return passed ? TEXTS.attemptPassed : reasons.map((reason) => reason.split("\n", 1)[0]).join(" · ");
  }

  private _renderCode(code: string) {
    if (this._code.textContent === code) return;
    const following = this._code.scrollTop + this._code.clientHeight >= this._code.scrollHeight - 4;
    this._code.textContent = code;
    if (following) this._code.scrollTop = this._code.scrollHeight;
  }
}

export default ForgePanel;
