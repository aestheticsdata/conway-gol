// @ts-nocheck — vendored from Officina by scripts/sync-officina.mjs; do not edit here.
import type { TOUR_ANCHOR, TOUR_OVER, TOUR_PLACE } from "@engine/domain/constants";
import type { RunExport } from "@engine/events/interfaces/eventTypes";
import type { NodeKind, Tool } from "@engine/kinds/interfaces/kindTypes";
import type { JsonSchema, PipelineSpec } from "@engine/spec/interfaces/specTypes";

export type TourAnchor = (typeof TOUR_ANCHOR)[keyof typeof TOUR_ANCHOR];
export type TourOver = (typeof TOUR_OVER)[keyof typeof TOUR_OVER];
export type TourPlace = (typeof TOUR_PLACE)[keyof typeof TOUR_PLACE];

/** What a tour step selects before it measures its control: a kind the app knows ("variant") and its id. */
export interface TourSelect {
  kind: string;
  id: string;
}

/** A domain's artifact: what flows between its nodes, described for people and checked by schema. */
export interface ArtifactTypeSpec {
  type: string;
  description: string;
  schema: JsonSchema;
}

/** A domain's hard constraints as data: the config of one gate kind, no code. */
export interface RuleSet {
  /** The gate kind that reads this config (`ruleGate`, or a pack's own sweep gate). */
  gateKind: string;
  config: Record<string, unknown>;
}

/** A recorded demo: which pipeline it runs, how the library names it, and how to fetch the recording. */
export interface DemoFixture {
  id: string;
  pipelineId: string;
  label: string;
  /** A short tag beside the label: a ticket number, what the demo shows. */
  detail: string;
  load: () => Promise<RunExport>;
}

export interface DomainFixtures {
  demos: DemoFixture[];
  /** The demo a first visit opens on. */
  first: string;
  /** Finished runs shown in the run list from the start (a parent and its fork, for Compare). */
  history?: () => Promise<RunExport[]>;
}

/**
 * One step of the first-run tour, pointing at the control marked `data-tour="<anchor>"`: one of the shell's
 * (`TOUR_ANCHOR`) or one the app marks on its own screens.
 */
export interface TourStepCopy {
  /** None: the card stands in the middle of the screen, nothing ringed. */
  anchor?: string | undefined;
  title: string;
  body: string;
  /**
   * The chapter the step belongs to, by its title ("From reads to variants"). Consecutive steps that name the same
   * chapter make it; the card then counts chapters and steps and offers an index of the chapters.
   */
  chapter?: string | undefined;
  /** One line under the body on why the step matters, apart from what it shows. */
  why?: string | undefined;
  /** One thing to do on screen now, shown apart from the body ("Drag the bar back, then press F"). */
  try?: string | undefined;
  /** Where the card goes when no side of the control has room; over the top unless it says otherwise. */
  over?: TourOver | undefined;
  /** Where the card goes, when the app's design names it (`TOUR_PLACE`); the shell's own order otherwise. */
  place?: TourPlace | undefined;
  /** The screen the step opens before it measures its control (a pack screen's id). */
  screen?: string | undefined;
  /** What the step selects on that screen, through the app's `tourSelect`. */
  select?: TourSelect | undefined;
  next?: string | undefined;
}

/** The domain's words, where the shell would otherwise be generic. */
export interface DomainCopy {
  /** The node a first visit selects, so the inspector opens on the story. */
  focusNode?: string;
  /** What the human gate calls the work it shows ("Function under review"). */
  workLabel?: string;
  /** Who a rejection goes back to, as the human gate's button names it ("Coder", "draftBrief"). */
  sendBackTo?: string;
  tour?: TourStepCopy[];
}

/**
 * What a domain lets its telemetry export. `contentNodes`: the only nodes whose prompts and answers may leave at the
 * `full` level; every other node's calls go as metadata only. Every node when there is no such list.
 */
export interface DomainTelemetry {
  contentNodes: string[];
}

/**
 * A domain on Officina: what an app adds to the shared engine, as data. An app is a shell plus one pack;
 * the engine, providers, sandbox, trace and ui-kit stay the same for every domain.
 */
export interface DomainPack {
  id: string;
  title: string;
  nodeKinds: NodeKind[];
  artifactTypes: ArtifactTypeSpec[];
  ruleSets: Record<string, RuleSet>;
  pipelines: PipelineSpec[];
  fixtures: DomainFixtures;
  copy: DomainCopy;
  /**
   * Tools its kinds call by name (`tool("airsideField")`): a way to hand a kind large reference data
   * (an airfield graph) that is not a run input, so it is neither copied into every recording nor hashed
   * into every cache key. The kind keys its cache on a small descriptor input instead.
   */
  tools?: Record<string, Tool>;
  /** What its telemetry may export (`DomainTelemetry`); everything the level allows when absent. */
  telemetry?: DomainTelemetry;
}

/** What validateDomainPack says: nothing wrong, or every problem found. */
export type PackValidation = { ok: true } | { ok: false; issues: string[] };
