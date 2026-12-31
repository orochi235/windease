import { type CollapseDrag, resolveCollapse } from '../../collapse.js';
import { Gesture } from '../../gesture.js';
import type { Node, NodeId } from '../../node.js';
import type { PreviewOutcome } from '../../preview-outcome.js';
import { sameConfig } from '../../same-config.js';
import { onScreen, type ScreenPoint, type ScreenPointInput } from '../../space.js';
import { coreOf } from '../../store/core.js';
import type { Store } from '../../store/index.js';
import { registrationPending, whenTransactionSettles } from '../../store/transaction.js';
import { recordTrialInput } from '../../store/trial.js';
import {
  type DragMeasurements,
  ordinaryMeasuredSize,
  preferDragMeasurements,
  withDragMeasurements,
} from '../../tear/hosts.js';
import { trace, traceChanges } from '../../trace.js';
import { type ChildOrderCommit, isStoreOrderCommit, storeOrderCommit } from '../controlledOrder.js';
/**
 * Tracks the active drag and dispatches `store.moveNode` on drop. Ownership,
 * acceptance and hit-testing only — no pointers, no elements, no listeners.
 * A host samples the cursor into `updateHoverByPoint`, calls `sampleFrame` once
 * a frame while a drag is active, and calls `drop` / `cancel`; `DragController`
 * is the DOM host that does that.
 */
import type { SplitPreviewMode } from '../dropIntent.js';
import { forgetTargetRejections } from '../reject-trace.js';
import { DropTrials } from './accept/outcomes.js';
import { checkAccept, hoverOutcome } from './accept/trial.js';
import { AcceptVerdicts } from './accept/verdicts.js';
import { dropBranchVisible } from './branch.js';
import { commitDrop, createIdMaker, type GroupMakers } from './commit/drop.js';
import { tearSizeReader } from './commit/tear.js';
import { sameCandidate, traceHover, withHover } from './hover.js';
import { landingPreviewFor } from './landing.js';
import { immediate, SampleQueue } from './samples.js';
import {
  candidateFor,
  drawnPoints,
  effectiveTarget,
  hitTargetAt,
  mergedRegistrations,
  type PointIn,
  scrollOwner,
  scrollPoint,
  scrollStepFor,
} from './targets.js';
import { tearStrategyFor } from './tree.js';
import type {
  DragCancelReason,
  DragEngineOptions,
  DragState,
  DropCandidate,
  DropTarget,
  DropTargetRegistration,
  DropWorld,
  Listener,
} from './types.js';
import { withDropScope } from './types.js';

function withoutTrials({ trials: _trials, ...world }: DropWorld): DropWorld {
  return world;
}

type SourceTarget = NonNullable<DropWorld['readSourceTarget']>;

interface DragSession {
  readonly world: DropWorld;
  readonly wrapperIds: Map<'stack' | 'split', NodeId>;
  candidate?: DropCandidate | undefined;
  lastSample: ScreenPoint | null;
  drag: CollapseDrag | null;
}

export class DragEngine {
  private active: DragState | null = null;
  private gesture: Gesture<DropCandidate> | null = null;
  private session: DragSession | undefined;
  private readonly listeners = new Set<Listener>();
  private readonly dropTargets = new Map<NodeId, DropTarget>();
  private offeredTarget: DropTarget | undefined;
  private offeredLayer: DropTarget | undefined;
  private publishedCandidate: DropCandidate | undefined;
  private releaseSample: { gesture: Gesture<DropCandidate>; revision: number } | undefined;
  private sourceTarget: { read?: SourceTarget } | undefined;
  private targetLayers = new Map<NodeId, { target: DropTarget }[]>();
  private readonly previewModes = new Map<NodeId, { mode: SplitPreviewMode }[]>();
  private storeOrderControlCount = 0;
  private readonly orderControls = new Map<NodeId, ChildOrderCommit>();
  private readonly orderControlLayers = new Map<NodeId, ChildOrderCommit[]>();
  private readonly samples: SampleQueue;
  private readonly idleWorld: DropWorld;
  private readonly withScope: DragEngineOptions[typeof withDropScope];
  private readonly makers: GroupMakers;
  private readonly trials: DropTrials;
  private verdictVersion = -1;
  private verdicts: AcceptVerdicts | undefined;
  private autoScrolling = false;
  private committing = false;
  private scrollTarget:
    | { id: NodeId; owner: object; scroll: NonNullable<DropTarget['scroll']> }
    | undefined;
  private emission = 0;
  private refreshGeometry = false;
  private sampledPreview: PreviewOutcome | undefined;
  private publishedPreview: PreviewOutcome | undefined;
  private sampledThisFrame = false;
  private publishedGeometry: ReturnType<typeof readGeometry>;
  private unbindNodeRemoval: (() => void) | undefined;
  /** The view this engine's own drag left, whatever other drags are in flight on the store. */
  private sourceView: { view?: DragMeasurements } | undefined;

  private stackConfig: Record<string, unknown> | undefined;

  constructor(
    private readonly store: Store,
    options: DragEngineOptions = {},
  ) {
    this.trials = new DropTrials(store);
    this.samples = new SampleQueue(options.schedule ?? immediate, (p) => this.takeSample(p));
    this.stackConfig = options.stackConfig;
    const readStackConfig = () => this.stackConfig;
    const readSplitConfig = () => this.makers.splitConfig;
    this.withScope = options[withDropScope];
    this.idleWorld = {
      rejectTraces: new Set(),
      traceOver: traceChanges('dnd'),
      traceCede: traceChanges('dnd'),
      trials: this.trials,
      store,
      getStrategy: options.getStrategy,
      naturalSizeOf: (parent, id) => ordinaryMeasuredSize(store, parent, id, options.naturalSizeOf),
      dropTargets: this.dropTargets,
      orderControls: this.orderControls,
      hasStoreOrderControl: () => this.storeOrderControlCount > 0,
      splitPreviewOf: (id) => this.previewModes.get(id)?.at(-1)?.mode,
      get newStackConfig() {
        return readStackConfig();
      },
      get newSplitConfig() {
        return readSplitConfig();
      },
      readTearSize: () => undefined,
      topmost: options.topmost,
    };
    this.makers = {
      makeStackId: options.makeStackId ?? createIdMaker(store, 'stack'),
      makeSplitId: options.makeSplitId ?? createIdMaker(store, 'split'),
      splitConfig: options.splitConfig,
    };
  }

  private get world(): DropWorld {
    return this.session?.world ?? this.idleWorld;
  }

  private get lastSample(): ScreenPoint | null {
    return this.session?.lastSample ?? null;
  }

  private get collapseCandidate(): DropCandidate | undefined {
    return this.session?.candidate;
  }

  /** @internal Use the initiating drop-target layer for tear body geometry. */
  preferSourceTarget(parent: NodeId, read: () => DropTarget | null | undefined): () => void {
    const fromSource = (id: NodeId) => {
      if (id !== parent) return undefined;
      const target = read();
      return target?.present?.() === false ? null : target;
    };
    const binding: { read?: SourceTarget } = { read: fromSource };
    this.sourceTarget = binding;
    return () => {
      delete binding.read;
      if (this.sourceTarget === binding) this.sourceTarget = undefined;
    };
  }

  /** @internal Measure a drag's siblings in the view it leaves, until released. */
  preferSourceMeasurements(view: DragMeasurements): () => void {
    const binding: { view?: DragMeasurements } = { view };
    this.sourceView = binding;
    const release = preferDragMeasurements(this.store, view);
    return () => {
      delete binding.view;
      if (this.sourceView === binding) this.sourceView = undefined;
      release();
    };
  }

  /** @internal Update the creation defaults used by the next hover and drop. */
  setCreationConfig(
    stackConfig: Record<string, unknown> | undefined,
    splitConfig: Record<string, unknown> | undefined,
  ): void {
    this.stackConfig = stackConfig;
    this.makers.splitConfig = splitConfig;
    this.refreshHoverGeometry();
  }

  get splitConfig(): Record<string, unknown> | undefined {
    return this.makers.splitConfig;
  }

  /** @internal A split preview can use the same placement key as its commit. */
  get splitWrapperId(): NodeId | undefined {
    return this.session?.wrapperIds.get('split');
  }

  /** @internal The accepted hover's trial outcome, for the destination's hosts. */
  get previewOutcome(): PreviewOutcome | undefined {
    const { active, world, collapseCandidate, verdicts } = this;
    this.checkVerdictVersion();
    if (!active || !verdicts || collapseCandidate !== this.publishedCandidate) return undefined;
    const gesture = this.gesture;
    const offered = this.offeredTarget;
    const layer = this.offeredLayer;
    if (!collapseCandidate || !offered || !layer) return undefined;
    const targetId = collapseCandidate.targetId;
    const registered = () =>
      this.gesture === gesture &&
      this.offeredTarget === offered &&
      this.offeredLayer === layer &&
      world.dropTargets.get(targetId) === offered &&
      effectiveTarget(offered) === layer;
    if (!registered()) return undefined;
    const outcome = hoverOutcome(world, active, collapseCandidate, verdicts);
    if (!outcome || !registered() || this.publishedCandidate !== collapseCandidate)
      return undefined;
    return {
      ...outcome,
      refresh: () => (registered() ? this.previewOutcome : undefined),
    };
  }

  state(): DragState | null {
    return this.active;
  }

  subscribe(fn: Listener): () => void {
    if (!this.listeners.size && this.active?.hover && this.lastSample) {
      this.publishedGeometry = readGeometry(this.offeredTarget, this.lastSample);
    }
    const listener: Listener = (state) => fn(state);
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  acceptPolicyFor(id: NodeId): DropTarget['acceptPolicy'] {
    return this.dropTargets.get(id)?.acceptPolicy;
  }

  /** Register preview policy independently of whether the host accepts drops. */
  registerSplitPreview(id: NodeId, mode: SplitPreviewMode): () => void {
    const modes = this.previewModes.get(id) ?? [];
    const entry = { mode };
    modes.push(entry);
    this.previewModes.set(id, modes);
    this.resample();
    return () => {
      const index = modes.indexOf(entry);
      if (index < 0) return;
      modes.splice(index, 1);
      if (!modes.length) this.previewModes.delete(id);
      this.resample();
    };
  }

  /** The host callback currently responsible for committing the parent's order. */
  orderControlFor(id: NodeId): ChildOrderCommit | undefined {
    return this.orderControls.get(id);
  }

  /**
   * Registrations for one id stack: the target the engine asks is the latest,
   * with each field it leaves out answered by the one before. So a host that
   * registers only an `acceptPolicy` for a container keeps the insertion index
   * that container's own registration computes. `getInsertionIndex` and
   * `getDropIntent` go together: giving either replaces both. Removing a
   * registration leaves the rest.
   */
  addDropTarget(id: NodeId, target: DropTarget): DropTargetRegistration<DropTarget> {
    const layers = this.targetLayers.get(id) ?? [];
    this.targetLayers.set(id, layers);
    const registration = { target };
    layers.push(registration);
    this.mergeTarget(id);
    trace(
      'dnd',
      `registerDropTarget: ${id}${layers.length > 1 ? ` (over ${layers.length - 1} earlier)` : ''} (total: ${this.dropTargets.size})`,
    );
    this.resample();
    const dispose = () => {
      const at = layers.indexOf(registration);
      if (at === -1) return;
      layers.splice(at, 1);
      this.mergeTarget(id);
      trace('dnd', `unregisterDropTarget: ${id} (total: ${this.dropTargets.size})`);
      this.resample();
    };
    return Object.assign(dispose, {
      update: (next: DropTarget) => {
        if (!layers.includes(registration)) return;
        registration.target = next;
        this.mergeTarget(id);
        this.resample();
      },
    });
  }

  private mergeTarget(id: NodeId): void {
    const merged = mergedRegistrations(
      this.targetLayers.get(id)?.map((identity) => ({ target: identity.target, identity })) ?? [],
    );
    if (merged) {
      this.dropTargets.set(id, merged);
      return;
    }
    this.targetLayers.delete(id);
    this.dropTargets.delete(id);
    this.verdicts?.forget(id);
  }

  /**
   * Declare that `id`'s child order is owned by the host. A drop that would
   * change it calls `commit` with the prospective order instead of mutating
   * the store — the controlled half of `preserveStoreOrder`.
   *
   * Kept in its own registry rather than on `addDropTarget`: it is declared
   * by a different component, on its own lifetime. Register again if a
   * store-writing owner reads changed external inputs. Hover otherwise reuses
   * its result while the planned drop and tracked inputs agree. Release checks afresh.
   */
  registerOrderControl(id: NodeId, commit: ChildOrderCommit): () => void {
    const wrapped: ChildOrderCommit = (...args) => commit(...args);
    // A commit that writes only the store still runs in trials once wrapped.
    const registration = isStoreOrderCommit(commit) ? storeOrderCommit(wrapped) : wrapped;
    const owners = this.orderControlLayers.get(id) ?? [];
    owners.push(registration);
    this.orderControlLayers.set(id, owners);
    this.setOrderControl(id, registration);
    trace('dnd', `registerOrderControl: ${id} (total: ${this.orderControls.size})`);
    this.resample();
    return () => {
      const index = owners.indexOf(registration);
      if (index < 0) return;
      owners.splice(index, 1);
      if (this.orderControls.get(id) !== registration) return;
      const previous = owners.at(-1);
      this.setOrderControl(id, previous);
      if (!previous) this.orderControlLayers.delete(id);
      trace('dnd', `unregisterOrderControl: ${id} (total: ${this.orderControls.size})`);
      this.resample();
    };
  }

  /**
   * The drag in flight as a collapse policy is told about it, or `null` when
   * nothing is being dragged. One object per drag, so `ContainerHost.setDrag`
   * can be handed it on every hover sample and re-run nothing.
   */
  collapseDrag(): CollapseDrag | null {
    return this.session?.drag ?? null;
  }

  /** Whether the policy closes a target with no rendered area. */
  private shut(id: NodeId, bounds = this.dropTargets.get(id)?.bounds()): boolean {
    if (!this.store.collapsePolicy) return false;
    if (bounds && bounds.w > 0 && bounds.h > 0) return false;
    const drag = this.collapseDrag();
    const held = resolveCollapse(this.store.published, { id, ...(drag ? { drag } : {}) });
    return held?.extent === 0;
  }

  private setOrderControl(id: NodeId, next: ChildOrderCommit | undefined): void {
    const previous = this.orderControls.get(id);
    if (previous && isStoreOrderCommit(previous)) this.storeOrderControlCount--;
    if (next) {
      this.orderControls.set(id, next);
      if (isStoreOrderCommit(next)) this.storeOrderControlCount++;
    } else this.orderControls.delete(id);
  }

  tryBegin(sourceId: NodeId, cursor?: ScreenPointInput): boolean {
    if (this.active) {
      trace(
        'dnd',
        `tryBegin ${sourceId}: REJECTED (drag already active for ${this.active.draggingId})`,
      );
      return false;
    }
    const node = this.store.truth.getNode(sourceId);
    const parentId = node?.membership?.parentId;
    const gesture = new Gesture<DropCandidate>({
      name: `drag ${sourceId}`,
      refuse: () =>
        parentId === undefined
          ? 'no membership'
          : node && registrationPending(this.store, node)
            ? 'source registration is pending'
            : !dropBranchVisible(this.store, sourceId)
              ? 'source hidden or destroyed'
              : this.store.truth.isLocked(sourceId, 'move')
                ? 'lock.move'
                : this.store.truth.isLocked(parentId, 'dragOut')
                  ? 'parent lock.dragOut'
                  : null,
      permits: (c) => {
        const offered = this.offeredTarget;
        return (
          offered !== undefined &&
          offered === this.dropTargets.get(c.targetId) &&
          this.store.truth.getNode(sourceId)?.lifecycle === node?.lifecycle &&
          this.checkAccept(c) &&
          offered === this.dropTargets.get(c.targetId)
        );
      },
      interruptibleCommit: true,
      commit: (c, admit) => this.commitDrop(c, node?.lifecycle, admit),
      undo: {
        transact: (fn, label) => {
          this.store.transact(fn, label);
        },
        // A cell drop is a move and a placement patch; every other drop is one
        // store call that is its own undo step already.
        label: (c) => (c.intent?.kind === 'cell' ? 'drop to cell' : undefined),
      },
      settle: (done) => whenTransactionSettles(this.store, done),
      same: sameCandidate,
      show: (c) => `${c.targetId}@${c.insertIndex ?? c.intent?.kind ?? (c.tear ? 'tear' : '-')}`,
      onEnd: () => this.clear(),
    });
    if (!gesture.begin()) return false;
    const sourceView = this.sourceView;
    const sourceTarget = this.sourceTarget;
    const readSourceSize = (parent: NodeId, id: NodeId) => {
      const view = sourceView?.view;
      return view?.parentId === parent ? view.read(id) : undefined;
    };
    const base = this.idleWorld;
    const wrapperIds: DragSession['wrapperIds'] = new Map();
    const world: DropWorld = {
      ...base,
      get newStackConfig() {
        return base.newStackConfig;
      },
      get newSplitConfig() {
        return base.newSplitConfig;
      },
      naturalSizeOf: (parent, id) => readSourceSize(parent, id) ?? base.naturalSizeOf?.(parent, id),
      readSourceTarget: (id) => sourceTarget?.read?.(id),
      readSourceNaturalSize: readSourceSize,
      readTearSize: () => readTearSize(),
      readCollapseDrag: () => session.drag,
      readWrapperId: (kind, other) => {
        const reserved = wrapperIds.get(kind);
        if (reserved !== undefined && reserved !== other && !this.store.truth.getNode(reserved))
          return reserved;
        const make = kind === 'stack' ? this.makers.makeStackId : this.makers.makeSplitId;
        const proposed = other === undefined ? make() : make(other);
        const id =
          kind === 'split' && proposed === other
            ? createIdMaker(this.store, kind)(other)
            : proposed;
        if (this.session === session) wrapperIds.set(kind, id);
        return id;
      },
    };
    const session: DragSession = {
      world,
      wrapperIds,
      lastSample: cursor ? onScreen({ ...cursor }) : null,
      drag: null,
    };
    const readTearSize = tearSizeReader(world, sourceId);
    world.rejectTraces.clear();
    this.session = session;
    this.gesture = gesture;
    this.active = {
      draggingId: sourceId,
      cursor: onScreen(cursor ? { ...cursor } : { x: 0, y: 0 }),
      hover: null,
    };
    const isCurrent = () => this.gesture === gesture;
    const accepts = (targetId: NodeId) => {
      if (isCurrent()) this.checkVerdictVersion();
      return verdicts.answer(targetId, () => acceptsDuringDrag(targetId));
    };
    const verdicts = new AcceptVerdicts(
      this.store,
      () => (isCurrent() ? this.inOwnOperation() : coreOf(this.store).trial),
      accepts,
      () => {
        if (isCurrent()) this.trials.clear();
      },
    );
    this.verdicts = verdicts;
    this.unbindNodeRemoval = this.store.events.on('node.unregistered', ({ id }) => {
      verdicts.forget(id);
      if (
        id === sourceId &&
        this.gesture === gesture &&
        this.store.truth.getNode(sourceId)?.lifecycle !== node?.lifecycle
      )
        this.cancel('unregistered');
    });
    session.drag = { ids: [sourceId], accepts };
    const acceptsDuringDrag = (targetId: NodeId): boolean => {
      if (this.store.truth.getNode(sourceId)?.lifecycle !== node?.lifecycle) return false;
      const current = isCurrent();
      const candidate = session.candidate;
      const offered = candidate?.targetId === targetId ? candidate : undefined;
      if (current)
        recordTrialInput(this.store, () => {
          const next = session.candidate;
          return sameCollapseCandidate(offered, next?.targetId === targetId ? next : undefined);
        });
      return withDragMeasurements(this.store, sourceView?.view, () => {
        if (offered) return checkAccept(world, sourceId, offered);
        const probe = current ? world : withoutTrials(world);
        if (!tearStrategyFor(probe, sourceId, targetId))
          return checkAccept(probe, sourceId, { targetId });
        const cursor = session.lastSample;
        const at = cursor && drawnPoints(probe, cursor).target(targetId);
        if (current)
          recordTrialInput(this.store, () => {
            const sample = session.lastSample;
            const next = sample && drawnPoints(probe, sample).target(targetId);
            return next?.x === at?.x && next?.y === at?.y;
          });
        return checkAccept(probe, sourceId, {
          targetId,
          tear: true,
          ...(at ? { cursor: at } : {}),
        });
      });
    };
    trace(
      'dnd',
      `drag start: ${sourceId} (from parent ${parentId}; ${this.dropTargets.size} drop targets registered)`,
    );
    this.emit();
    return this.gesture === gesture;
  }

  updateHoverByPoint(x: number, y: number): void {
    if (!this.active || this.gesture?.awaitingSettlement) return;
    this.samples.push(onScreen({ x, y }));
  }

  /**
   * Ask again what the resting pointer is over. A host calls this once a frame
   * for as long as `state()` is set, since a target can move, resize, scroll, or
   * change its answer with no event to say so. An unchanged answer publishes and
   * traces nothing, and a frame that took a pointer sample is not sampled twice.
   * Policy answers are reused, as {@link AcceptPolicy} says.
   */
  sampleFrame(): void {
    const sampled = this.sampledThisFrame;
    this.sampledThisFrame = false;
    if (
      sampled ||
      !this.active ||
      !this.lastSample ||
      this.releaseSample ||
      this.samples.queued() ||
      coreOf(this.store).transaction
    )
      return;
    this.takeSample(this.lastSample);
    this.sampledThisFrame = false;
  }

  /** Sample at `p`, publishing again if the offer’s geometry or outcome changed. */
  private takeSample(p: ScreenPoint): void {
    if (this.gesture?.awaitingSettlement) return;
    const { gesture, emission } = this;
    const unchanged = () =>
      gesture === this.gesture && emission === this.emission && this.active?.hover;
    const refresh = this.refreshGeometry;
    this.refreshGeometry = false;

    this.sampledThisFrame = true;
    try {
      this.sample({ ...p });
      if (!unchanged()) return;
      const geometry = this.listeners.size ? readGeometry(this.offeredTarget, p) : undefined;
      const changedPreview =
        this.listeners.size && !samePreview(this.publishedPreview, this.sampledPreview);
      if (
        this.active &&
        unchanged() &&
        (refresh || changedPreview || (geometry && !sameConfig(this.publishedGeometry, geometry)))
      ) {
        // The same screen-space offer can map to a new layout-space point.
        this.active = { ...this.active };
        this.emit(geometry);
      }
    } catch (error) {
      if (this.gesture === gesture) this.cancel('rejected');
      trace('dnd', `drag hover sample failed: ${error}`);
    }
  }

  /** Publish the existing offer again after its host geometry moves under a
   *  stationary pointer. A host that calls {@link sampleFrame} has no need to. */
  refreshHoverGeometry(): void {
    if (!this.active || !this.lastSample) return;
    this.refreshGeometry = true;
    this.resample();
  }

  /** Sample again where the cursor last was, unless a newer point is queued.
   *  Deferred like any sample, so a target that unregisters and re-registers
   *  in one render is back before it runs. Clears the cached trials: a
   *  registration change alters the policies they asked. */
  private resample(): void {
    this.verdicts?.invalidate();
    this.trials.clear();
    if (this.active && this.lastSample) this.samples.pushUnlessQueued(this.lastSample);
  }

  private sample(cursor: ScreenPoint, scrolling = true): void {
    if (this.withScope) this.withScope(cursor, () => this.sampleInScope(cursor, scrolling));
    else this.sampleInScope(cursor, scrolling);
  }

  private sampleInScope(cursor: ScreenPoint, scrolling: boolean): void {
    const gesture = this.gesture;
    const session = this.session;
    if (!this.active || !gesture || !session) return;
    this.checkVerdictVersion();
    session.lastSample = cursor;
    const current = () => this.gesture === gesture && this.lastSample === cursor;
    const source = this.active.draggingId;
    let pointIn = drawnPoints(this.world, cursor);
    const hitAtPoint = () =>
      hitTargetAt(this.world, cursor, (id, bounds) => this.shut(id, bounds), pointIn);
    let hit = hitAtPoint();
    if (!current()) return;
    const scrolled = scrolling && this.autoScroll(hit?.id, cursor, pointIn, current);
    if (!current()) return;
    // A scroll step can move both the target edge and the seam inside it.
    if (scrolled) {
      pointIn = drawnPoints(this.world, cursor);
      hit = hitAtPoint();
    }
    if (!current()) return;
    const before = this.emission;
    const previousTarget = this.active?.hover?.targetId;
    if (previousTarget !== undefined && previousTarget !== hit?.id) {
      forgetTargetRejections(this.world.rejectTraces, previousTarget);
    }
    if (hit) {
      const target = this.dropTargets.get(hit.id);
      const layer = effectiveTarget(target);
      const candidate = candidateFor(this.world, source, hit, layer);
      if (current()) {
        this.offeredTarget = target;
        this.offeredLayer = layer;
        session.candidate = candidate;
        this.offer(candidate, cursor);
      }
    } else {
      this.offeredTarget = undefined;
      this.offeredLayer = undefined;
      session.candidate = undefined;
      this.publishedCandidate = undefined;
      this.sampledPreview = undefined;
      gesture.offer(null);
      this.setHover(null, cursor);
    }

    // Publish this frame before scheduling another. An inline scheduler gets
    // one scroll step for each real sample, while a RAF can keep scrolling.
    if (scrolled && current() && before === this.emission && this.active?.hover) {
      this.active = { ...this.active };
      this.emit();
    }
    if (scrolled && current()) {
      this.autoScrolling = true;
      try {
        this.samples.pushUnlessQueued(cursor);
      } finally {
        this.autoScrolling = false;
      }
    }
  }

  /** Hover `candidate`, armed if the accept checks let it be dropped there. */
  private offer(candidate: DropCandidate, cursor: ScreenPoint): void {
    const gesture = this.gesture;
    const accepted = gesture?.offer(candidate) ?? false;
    const active = this.active;
    if (!active || this.gesture !== gesture || this.lastSample !== cursor) return;
    if (!accepted || candidate.tear) this.sampledPreview = undefined;
    const landing = accepted
      ? landingPreviewFor(this.world, active.draggingId, candidate)
      : candidate;
    if (this.gesture !== gesture || this.lastSample !== cursor) return;
    this.publishedCandidate = candidate;
    this.setHover({ ...landing, accepted }, cursor);
  }

  /** Take one scroll step and report whether fresh geometry is needed. */
  private autoScroll(
    hit: NodeId | undefined,
    point: ScreenPoint,
    pointIn: PointIn,
    current: () => boolean,
  ): boolean {
    if (this.autoScrolling) return false;
    const previous = this.scrollTarget;
    const first = hit ?? previous?.id;
    let continued: NonNullable<DropTarget['scroll']> | undefined;
    try {
      this.scrollTarget = undefined;
      if (first === undefined || !dropBranchVisible(this.store, first, this.world)) return false;
      for (
        let id: NodeId | undefined = first;
        id !== undefined && current();
        id = hit === undefined ? undefined : this.store.truth.getNode(id)?.membership?.parentId
      ) {
        const lifecycle = this.store.truth.getNode(id)?.lifecycle.state;
        const registered = this.dropTargets.get(id);
        if (!lifecycle || lifecycle === 'hidden' || lifecycle === 'destroyed') continue;
        const target = this.shut(id) ? undefined : effectiveTarget(registered);
        const owner = target && scrollOwner(target);
        if (hit === undefined && (!owner || owner !== previous?.owner)) return false;
        const step = scrollStepFor(
          target,
          scrollPoint(id, target, point, pointIn),
          hit === undefined,
        );
        if (!current()) return false;
        const scroll = step?.scroll ?? target?.scroll;
        if (
          this.scrollTarget === undefined &&
          owner &&
          scroll &&
          (step || scroll.bounds()) &&
          current()
        ) {
          this.scrollTarget = { id, owner, scroll };
        }
        if (!step || !owner || !current()) continue;
        this.autoScrolling = true;
        try {
          if (step.scroll.by(step.dx, step.dy) === false) continue;
          if (current()) {
            continued = step.scroll;
            this.scrollTarget = { id, owner, scroll: step.scroll };
          }
          return true;
        } finally {
          this.autoScrolling = false;
        }
      }
      return false;
    } finally {
      if (previous && previous.scroll !== continued) previous.scroll.reset?.();
    }
  }

  /**
   * Whether the store is inside a trial, or the writes of this drag's own drop.
   * A transaction the host has open is neither: its writes so far are the tree
   * the drag is asked about, and a trial runs on top of them.
   */
  private inOwnOperation(): boolean {
    const { trial, transaction } = coreOf(this.store);
    return trial || (this.committing && transaction !== null);
  }

  // A rolled-back transaction leaves answers under a version no later write takes.
  private checkVerdictVersion(): void {
    const { version } = coreOf(this.store);
    if (version === this.verdictVersion || this.inOwnOperation()) return;
    this.verdictVersion = version;
    this.verdicts?.invalidate();
  }

  private readonly rememberPreview: NonNullable<Parameters<typeof checkAccept>[4]> = (
    reader,
    touched,
    version,
    { targetId, hoveredId },
  ) => {
    const previous = this.sampledPreview;
    if (
      previous?.reader === reader &&
      previous.targetId === targetId &&
      previous.hoveredId === hoveredId
    )
      return;
    this.sampledPreview = { reader, touched, version, targetId, hoveredId };
  };

  private checkAccept(drop: DropCandidate): boolean {
    this.checkVerdictVersion();
    return (
      this.verdicts?.settle(() =>
        checkAccept(this.world, this.active?.draggingId, drop, undefined, this.rememberPreview),
      ) ?? false
    );
  }

  private setHover(hover: NonNullable<DragState['hover']> | null, cursor: ScreenPoint): void {
    if (!this.active) return;
    const next = withHover(this.active, hover, cursor);
    if (!next) return;
    const previous = this.active.hover;
    this.active = next;
    traceHover(previous, next.hover, cursor);
    this.emit();
  }

  drop(point?: ScreenPointInput): void {
    const gesture = this.gesture;
    if (!this.active || !gesture || gesture.awaitingSettlement) return;
    const before = this.active.hover?.targetId;
    // Resolve the release even if the cursor stayed still: targets and their
    // intents can change between the last move and the release.
    const latest = point ?? this.samples.queued() ?? this.lastSample;
    const revision = this.samples.revision;
    this.samples.clear();
    this.trials.clear();
    this.verdicts?.clear();
    const release = latest && onScreen({ ...latest });
    try {
      if (release) this.sample(release, false);
    } catch (error) {
      if (this.gesture === gesture) this.cancel('rejected');
      trace('dnd', `drag release sample failed: ${error}`);
      return;
    }
    if (!this.active || this.gesture !== gesture) return;
    if (
      this.samples.revision !== revision ||
      (release && (this.lastSample?.x !== release.x || this.lastSample?.y !== release.y))
    ) {
      this.cancel('rejected');
      return;
    }
    const hover = this.active.hover;
    if (!hover || !this.dropTargets.has(hover.targetId)) {
      const previous = hover?.targetId ?? before;
      this.cancel(
        previous !== undefined && !this.dropTargets.has(previous) ? 'unregistered' : 'outside',
      );
      return;
    }
    if (this.offeredTarget !== this.dropTargets.get(hover.targetId)) {
      this.cancel('unregistered');
      return;
    }
    if (!hover.accepted) {
      this.cancel('rejected');
      return;
    }
    const sample = { gesture, revision };
    this.releaseSample = sample;
    try {
      gesture.release();
    } catch (error) {
      if (this.gesture === gesture) this.cancel('rejected');
      trace('dnd', `drag release failed: ${error}`);
    } finally {
      if (this.releaseSample === sample) this.releaseSample = undefined;
    }
  }

  private commitDrop(
    hover: DropCandidate,
    lifecycle: Node['lifecycle'] | undefined,
    admit: () => boolean,
  ): boolean {
    if (!this.active) return false;
    const gesture = this.gesture;
    const release = this.releaseSample;
    if (!release || release.gesture !== gesture) return false;
    const { revision } = release;
    const offered = this.offeredTarget;
    const cursor = this.lastSample;
    const source = this.active.draggingId;
    let releaseLayer: DropTarget | undefined;
    const sameRelease = () => {
      if (
        this.gesture !== gesture ||
        this.active === null ||
        this.store.truth.getNode(source)?.lifecycle !== lifecycle ||
        offered === undefined ||
        offered !== this.offeredTarget ||
        this.dropTargets.get(hover.targetId) !== offered ||
        this.samples.revision !== revision ||
        this.lastSample?.x !== cursor?.x ||
        this.lastSample?.y !== cursor?.y ||
        !this.collapseCandidate
      )
        return false;
      return sameCandidate(this.collapseCandidate, hover);
    };
    const live = () => {
      if (!sameRelease()) return false;
      const current = effectiveTarget(offered);
      return (
        current !== undefined &&
        (releaseLayer === undefined || current === releaseLayer) &&
        sameRelease()
      );
    };
    const checkPointer = (cursor: ScreenPoint, layer: DropTarget | undefined) => {
      const hit = hitTargetAt(this.world, cursor, (id, bounds) => this.shut(id, bounds));
      if (hit?.id !== hover.targetId || layer !== effectiveTarget(offered) || !sameRelease())
        return undefined;
      releaseLayer = layer;
      const current = candidateFor(this.world, source, hit, layer);
      return sameCandidate(current, hover) && live() ? current : undefined;
    };
    const releaseCandidate = () => {
      if (!cursor) return hover;
      // The release may land on an equivalent offer from a replacement layer.
      // Once re-hit, that layer owns the release through admission.
      const layer = releaseLayer ?? effectiveTarget(offered);
      return this.withScope
        ? this.withScope(cursor, () => checkPointer(cursor, layer))
        : checkPointer(cursor, layer);
    };
    this.committing = true;
    try {
      return commitDrop(
        this.world,
        this.makers,
        source,
        releaseCandidate,
        live,
        admit,
        sameRelease,
      );
    } finally {
      this.committing = false;
    }
  }

  cancel(reason: DragCancelReason = 'outside'): void {
    if (this.active) this.gesture?.cancel(reason);
  }

  private clear(): void {
    this.samples.clear();
    this.verdicts?.detach();
    this.verdicts = undefined;
    this.trials.clear();
    this.world.rejectTraces.clear();
    if (this.session) {
      this.session.wrapperIds.clear();
      this.session.lastSample = null;
      this.session.candidate = undefined;
      this.session.drag = null;
      this.session = undefined;
    }
    this.world.traceOver?.();
    this.world.traceCede?.();
    this.refreshGeometry = false;
    this.sampledThisFrame = false;
    this.unbindNodeRemoval?.();
    this.unbindNodeRemoval = undefined;
    this.active = null;
    this.sampledPreview = undefined;
    this.offeredTarget = undefined;
    this.offeredLayer = undefined;
    this.publishedCandidate = undefined;
    this.gesture = null;
    const scroller = this.scrollTarget?.scroll;
    this.scrollTarget = undefined;
    try {
      scroller?.reset?.();
    } finally {
      this.emit();
    }
  }

  private emit(geometry?: ReturnType<typeof readGeometry>): void {
    const emission = ++this.emission;
    const state = this.active;
    const cursor = this.lastSample;
    const published =
      geometry ??
      (this.listeners.size && state?.hover && cursor
        ? readGeometry(this.offeredTarget, cursor)
        : undefined);
    if (emission !== this.emission) return;
    this.publishedGeometry = published;
    this.publishedPreview = this.sampledPreview;
    for (const fn of [...this.listeners]) {
      if (emission !== this.emission) return;
      if (!this.listeners.has(fn)) continue;
      try {
        const pending = fn(state);
        if (pending !== undefined) {
          void Promise.resolve(pending).catch((err) =>
            trace('dnd', `drag state subscriber failed: ${err}`),
          );
        }
      } catch (err) {
        trace('dnd', `drag state subscriber failed: ${err}`);
      }
    }
  }
}

/** Hold the geometry a subscriber saw even if a registration reuses its callbacks. */
function readGeometry(target: DropTarget | undefined, cursor: ScreenPoint) {
  if (!target) return undefined;
  try {
    const point = target.contentPoint?.(cursor);
    const frame = target.frame ? target.frame() : target.bounds();
    const extent = target.layoutExtent?.();
    const scale = target.scale?.();
    return [
      point?.x,
      point?.y,
      frame?.x,
      frame?.y,
      frame?.z,
      frame?.w,
      frame?.h,
      extent?.w,
      extent?.h,
      scale?.x,
      scale?.y,
    ];
  } catch (error) {
    trace('dnd', `drag preview geometry failed: ${error}`);
    return undefined;
  }
}

/** Compare the drawn state of the records either trial affects. */
function samePreview(a: PreviewOutcome | undefined, b: PreviewOutcome | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  if (a.version !== b.version || a.targetId !== b.targetId || a.hoveredId !== b.hoveredId)
    return false;
  const matches = (id: NodeId) => {
    const before = a.reader.getNode(id);
    const after = b.reader.getNode(id);
    if (!before || !after) return before === after;
    return (
      before.membership?.parentId === after.membership?.parentId &&
      sameConfig(before.membership?.placement, after.membership?.placement) &&
      a.reader.stateOf(before.lifecycle) === b.reader.stateOf(after.lifecycle) &&
      (before.membership && a.reader.stateOf(before.membership.transit)) ===
        (after.membership && b.reader.stateOf(after.membership.transit)) &&
      (before.focus && a.reader.stateOf(before.focus)) ===
        (after.focus && b.reader.stateOf(after.focus)) &&
      before.kind === after.kind &&
      before.order === after.order &&
      sameConfig(before.hints, after.hints) &&
      sameConfig(before.meta, after.meta) &&
      sameConfig(before.activity, after.activity) &&
      sameConfig(before.lock, after.lock) &&
      sameConfig(before.container, after.container)
    );
  };
  for (const id of a.touched) if (!matches(id)) return false;
  for (const id of b.touched) if (!a.touched.has(id) && !matches(id)) return false;
  return true;
}

/** Whether one target would still get the same collapse admission probe. */
function sameCollapseCandidate(
  a: DropCandidate | undefined,
  b: DropCandidate | undefined,
): boolean {
  return (
    a === b ||
    Boolean(
      a &&
        b &&
        sameCandidate(a, b) &&
        a.asked === b.asked &&
        (!a.tear || (a.cursor?.x === b.cursor?.x && a.cursor?.y === b.cursor?.y)),
    )
  );
}
