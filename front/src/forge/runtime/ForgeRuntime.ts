import { FORGE_MODEL } from "@forge/constants";
import { createForgeEngine } from "@forge/createForgeEngine";
import { patternForgePipeline } from "@forge/pipeline";
import { NO_LOAD, withBytes, withReport } from "@forge/runtime/modelLoad";
import { NO_PROGRESS, nextProgress } from "@forge/runtime/progress";
import { trackWorkers } from "@forge/runtime/sandboxWorkers";
import { BrowserProvider, PROVIDER, ProviderRouter, ReplayProvider } from "@officina/providers";
import { SandboxClient } from "@officina/sandbox";

import type { LiveModelChoice } from "@forge/interfaces/liveTypes";
import type { ModelLoad } from "@forge/interfaces/loadTypes";
import type { ForgeProgress } from "@forge/interfaces/progressTypes";
import type { Engine, RunExport } from "@officina/engine";
import type { WorkerPort } from "@officina/providers";
import type { SandboxWorkerFactory } from "@officina/sandbox";

export interface ForgeRuntimeOptions {
  recordings: RunExport[];
  createSandboxWorker: SandboxWorkerFactory;
  /** Called on Go live only: the worker brings WebLLM with it. */
  createInferenceWorker: () => Promise<WorkerPort>;
}

type ActiveRun = { engine: Engine; id: string; detach: () => void };

/**
 * Everything a Forge session keeps alive: the provider in charge (recordings, or a model in this tab),
 * the run in flight and the workers behind both. `dispose` ends it all.
 */
export class ForgeRuntime {
  private readonly _router: ProviderRouter;
  private readonly _workers: ReturnType<typeof trackWorkers>;
  private readonly _sandbox: SandboxClient;
  private readonly _createInferenceWorker: ForgeRuntimeOptions["createInferenceWorker"];
  private _browser: BrowserProvider | undefined;
  private _loadedModel: string | undefined;
  private _run: ActiveRun | undefined;
  private _disposed = false;

  constructor(options: ForgeRuntimeOptions) {
    this._router = new ProviderRouter({
      providers: { [PROVIDER.replay]: new ReplayProvider({ recordings: options.recordings }) },
      active: PROVIDER.replay,
    });
    this._workers = trackWorkers(options.createSandboxWorker);
    this._sandbox = new SandboxClient(this._workers.create);
    this._createInferenceWorker = options.createInferenceWorker;
  }

  public get isLive() {
    return this._router.active === PROVIDER.browser;
  }

  /** Starts a run, ending the one before it. A new engine each time, so a replay plays again in full. */
  public start(request: string, onProgress: (progress: ForgeProgress) => void) {
    this.stop();
    const engine = createForgeEngine(this._router, this._sandbox);
    const id = engine.startRun({ pipeline: patternForgePipeline(FORGE_MODEL), inputs: { request } });
    let progress = NO_PROGRESS;
    const detach = engine.subscribe(id, ({ event }) => {
      progress = nextProgress(progress, event, (ref) => engine.getArtifact(id, ref.id)?.value);
      onProgress(progress);
    });
    this._run = { engine, id, detach };
  }

  /** Ends the run at once; its last events reach nobody. */
  public stop() {
    const run = this._run;
    if (!run) return;
    this._run = undefined;
    run.detach();
    void run.engine.cancel(run.id);
    this._workers.stopAll();
  }

  /** Loads a model in this tab, then runs go to it. Rejects when the load fails or is cancelled. */
  public async goLive({ id, sizeGB }: LiveModelChoice, onLoad: (load: ModelLoad) => void) {
    this.stop();
    if (!this._browser) {
      const worker = await this._createInferenceWorker();
      if (this._disposed) {
        worker.terminate();
        throw new Error("the Forge was closed");
      }
      this._browser = new BrowserProvider({ worker });
      this._router.setProvider(PROVIDER.browser, this._browser);
    }
    if (this._loadedModel !== id) {
      this._loadedModel = undefined;
      let load = NO_LOAD;
      const report = (next: ModelLoad) => {
        load = next;
        onLoad(load);
      };
      await this._browser.load(
        [id],
        (progress) => report(withReport(load, progress)),
        (bytes) => report(withBytes(load, bytes, sizeGB)),
      );
      this._loadedModel = id;
    }
    this._router.setModelMap(PROVIDER.browser, { [FORGE_MODEL]: id });
    this._router.setActive(PROVIDER.browser);
  }

  /** Back to the recordings, freeing the model's memory: its weights stay in the browser's cache. */
  public goReplay() {
    this.stop();
    this._router.setActive(PROVIDER.replay);
    this._browser?.terminate();
    this._browser = undefined;
    this._loadedModel = undefined;
  }

  /** The last run as a portable recording. */
  public exportRun() {
    if (!this._run) throw new Error("no run to export");
    return this._run.engine.exportRun(this._run.id);
  }

  public dispose() {
    this._disposed = true;
    this.goReplay();
  }
}
