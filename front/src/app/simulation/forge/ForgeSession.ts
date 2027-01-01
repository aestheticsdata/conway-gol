import { FORGE_OUTCOME } from "@forge/constants";
import { findExample } from "@forge/examples";
import { NO_LOAD } from "@forge/runtime/modelLoad";
import { placeOnGrid } from "@simulation/forge/placeOnGrid";
import { APP_TEXTS } from "@texts";
import { LIVE_STATE } from "@ui/controls/forge/constants";
import ForgePanel from "@ui/controls/forge/ForgePanel";

import type { LiveModelChoice } from "@forge/interfaces/liveTypes";
import type { ForgeProgress } from "@forge/interfaces/progressTypes";
import type { ForgeRuntime } from "@forge/runtime/ForgeRuntime";
import type { GpuLike } from "@officina/providers";
import type { ForgeSessionOptions } from "@simulation/forge/interfaces/forgeSessionTypes";

/** TypeScript's DOM library does not know WebGPU yet. */
type WebGpuNavigator = Navigator & { gpu?: GpuLike };

const TEXTS = APP_TEXTS.forge;

/**
 * What happens on the Forge screen: a request becomes a run, its attempts are played on the canvas as they
 * are judged. The engine, the sandbox and the recordings are fetched with the first run, so the other
 * modes never pay for them.
 */
export class ForgeSession {
  private readonly _options: ForgeSessionOptions;
  private readonly _panel: ForgePanel;
  private _runtime: Promise<ForgeRuntime> | undefined;
  private _progress: ForgeProgress | undefined;
  private _selected: number | undefined;
  private _recorded = true;
  private _models: LiveModelChoice[] = [];
  /** Changes with every request, Stop and exit: whatever was still loading for an older one gives up. */
  private _turn = 0;

  constructor(options: ForgeSessionOptions) {
    this._options = options;
    this._panel = new ForgePanel({
      root: options.root,
      onForge: (request) => void this._forge(request),
      onStop: this._stop,
      onSelectAttempt: this._select,
      onSendToDrawing: this._sendToDrawing,
      onGoLive: () => void this._goLive(),
      onLoadModel: (id) => void this._loadModel(id),
      onGoReplay: () => void this._goReplay(),
    });
    this._panel.show();
    void this._probe();
  }

  public destroy() {
    this._turn++;
    void this._runtime?.then((runtime) => runtime.dispose());
    this._runtime = undefined;
  }

  private _loadRuntime() {
    this._runtime ??= import("@forge/runtime/createForgeRuntime").then(({ createForgeRuntime }) =>
      createForgeRuntime(),
    );
    return this._runtime;
  }

  private async _forge(request: string) {
    const turn = ++this._turn;
    this._progress = undefined;
    this._selected = undefined;
    this._render();
    this._panel.setBusy(true);
    this._panel.setMessage("");
    try {
      const runtime = await this._loadRuntime();
      if (turn !== this._turn) return;
      const recorded = findExample(request);
      if (!runtime.isLive && !recorded) {
        this._panel.setBusy(false);
        this._panel.setMessage(TEXTS.notRecorded);
        return;
      }
      this._recorded = !runtime.isLive;
      runtime.start(runtime.isLive ? request : (recorded ?? request), (progress) => {
        if (turn === this._turn) this._onProgress(progress);
      });
    } catch (error) {
      if (turn === this._turn) this._fail(error);
    }
  }

  private _onProgress(progress: ForgeProgress) {
    const judged = progress.attempts.at(-1);
    const before = this._progress?.attempts.find(({ number }) => number === judged?.number);
    this._progress = progress;
    // A new verdict takes the canvas; until then the visitor's own choice stays.
    if (judged?.passed !== undefined && before?.passed === undefined) {
      this._selected = judged.number;
      this._play(judged.number);
    } else if (judged && !before) {
      this._selected = undefined;
    }
    this._render();
    if (progress.outcome !== FORGE_OUTCOME.running) {
      const { failed, ...messages } = TEXTS.outcomes;
      this._panel.setMessage(
        progress.outcome === FORGE_OUTCOME.failed ? failed(progress.error ?? "") : messages[progress.outcome],
      );
    }
  }

  private _render() {
    this._panel.render({ progress: this._progress, recorded: this._recorded, selected: this._selected });
  }

  private _patternOf(number: number | undefined) {
    const attempts = this._progress?.attempts ?? [];
    return (number === undefined ? attempts.at(-1) : attempts.find((attempt) => attempt.number === number))?.pattern;
  }

  private _play(number: number) {
    const pattern = this._patternOf(number);
    if (pattern) this._options.onPlay(placeOnGrid(pattern.cells));
  }

  private _select = (number: number) => {
    this._selected = number;
    this._render();
    this._play(number);
  };

  private _sendToDrawing = () => {
    const pattern = this._patternOf(this._selected);
    if (pattern) this._options.onSendToDrawing(placeOnGrid(pattern.cells));
  };

  private _stop = () => {
    this._turn++;
    void this._runtime?.then((runtime) => runtime.stop());
    if (this._progress) this._progress = { ...this._progress, outcome: FORGE_OUTCOME.stopped };
    this._render();
    this._panel.setMessage(TEXTS.outcomes.stopped);
  };

  private _fail(error: unknown) {
    this._panel.setBusy(false);
    this._panel.setMessage(TEXTS.outcomes.failed(error instanceof Error ? error.message : String(error)));
  }

  /** Whether this machine could go live, asked without fetching any model code. */
  private async _probe() {
    const { liveRefusal } = await import("@forge/runtime/liveModel");
    const refusal = await liveRefusal((navigator as WebGpuNavigator).gpu);
    this._panel.setLive(
      refusal ? { kind: LIVE_STATE.unavailable, reason: TEXTS.live.refusals[refusal] } : { kind: LIVE_STATE.replay },
    );
  }

  private async _goLive() {
    const turn = this._turn;
    this._panel.setLive({ kind: LIVE_STATE.checking });
    try {
      const { liveModels } = await import("@forge/runtime/liveModel");
      this._models = await liveModels();
      if (turn === this._turn) this._panel.setLive({ kind: LIVE_STATE.choosing, models: this._models });
      else this._panel.setLive({ kind: LIVE_STATE.replay });
    } catch (error) {
      this._panel.setLive({ kind: LIVE_STATE.replay });
      this._fail(error);
    }
  }

  private async _loadModel(id: string) {
    const model = this._models.find((choice) => choice.id === id);
    if (!model) return;
    if (this._progress?.outcome === FORGE_OUTCOME.running) this._stop();
    const turn = ++this._turn;
    this._panel.setLive({ kind: LIVE_STATE.loading, load: NO_LOAD });
    try {
      const runtime = await this._loadRuntime();
      if (turn !== this._turn) return;
      await runtime.goLive(model, (load) => {
        if (turn === this._turn) this._panel.setLive({ kind: LIVE_STATE.loading, load });
      });
      if (turn !== this._turn) return;
      this._panel.setLive({ kind: LIVE_STATE.live, name: model.name });
      this._panel.setMessage("");
    } catch (error) {
      if (turn !== this._turn) return;
      this._panel.setLive({ kind: LIVE_STATE.replay });
      this._fail(error);
    }
  }

  /** Back to the recordings; while a model loads, this is what cancels it. */
  private async _goReplay() {
    if (this._progress?.outcome === FORGE_OUTCOME.running) this._stop();
    this._turn++;
    this._panel.setLive({ kind: LIVE_STATE.replay });
    (await this._loadRuntime()).goReplay();
  }
}
