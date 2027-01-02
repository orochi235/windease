import { containerStrategy } from '../focus/strategy-visibility.js';
import { machineIdentity } from '../fsm.js';
import type { Affordance, Node, NodeId, StrategyRegistry } from '../index.js';
import { wrappedStrategy } from '../layout/inner-config.js';
import { pageInnerStrategy } from '../layout/page/config.js';
import { warpPasses } from '../layout/warp/compose.js';
import type { LifecycleCap } from '../node.js';
import type { Store } from '../store/index.js';
import { strategyInstallation } from '../store/installation.js';
import type { StoreView } from '../store/view.js';

const bindingIds = new WeakMap<object, number>();
let nextBindingId = 0;

/** A number standing for one object, so a press can compare it inside a string. */
export function bindingId(binding: object | undefined): number | undefined {
  if (!binding) return undefined;
  const id = bindingIds.get(binding) ?? ++nextBindingId;
  bindingIds.set(binding, id);
  return id;
}

/** Held by every live strategy with one definition, so its number lasts as long as they do. */
interface Definition {
  readonly id: number;
}

const definitions = new Map<string, WeakRef<Definition>>();
export interface PressStrategy {
  readonly definition: Definition;
  readonly signatures: readonly (string | undefined)[];
  readonly layers: readonly PressStrategy[];
}
const definitionOf = new WeakMap<object, PressStrategy>();

export function samePressStrategy(
  a: PressStrategy | undefined,
  b: PressStrategy | undefined,
): boolean {
  return (
    a === b ||
    (!!a &&
      !!b &&
      a.definition === b.definition &&
      a.signatures.every((signature, i) => signaturesMatch(signature, b.signatures[i])))
  );
}
export function signaturesMatch<T>(a: T | undefined, b: T | undefined): boolean {
  return a === undefined || b === undefined || a === b;
}

let nextDefinitionId = 0;
const released = new FinalizationRegistry<string>((source) => {
  if (!definitions.get(source)?.deref()) definitions.delete(source);
});

/**
 * A number standing for what a strategy does rather than for its object. A host
 * may call `desktopStrategy()` in its render, and that new object lays out as the
 * last one did, so a held press outlives it. A strategy with another name or
 * another hook is a replacement.
 */
function strategyDefinition(
  strategy: object | undefined,
  isPass = false,
): PressStrategy | undefined {
  if (!strategy) return undefined;
  const cached = definitionOf.get(strategy);
  if (cached) return cached;

  const hooks = new Map<PropertyKey, string[]>();
  let name: string | undefined;
  let pressSignature: string | undefined;
  let declaresName = false;
  let declaresSignature = false;
  for (
    let layer = strategy;
    layer && layer !== Object.prototype;
    layer = Object.getPrototypeOf(layer)
  ) {
    for (const key of isPass ? Reflect.ownKeys(layer) : Object.getOwnPropertyNames(layer)) {
      const descriptor = Object.getOwnPropertyDescriptor(layer, key)!;
      if (key === 'pressSignature') {
        if (!declaresSignature) pressSignature = Reflect.get(strategy, key);
        declaresSignature = true;
        continue;
      }
      if (key === 'name' && !declaresName) {
        name = descriptor.value;
        declaresName = true;
      }
      if (key === 'constructor' || hooks.has(key)) continue;
      if (descriptor.get || descriptor.set) {
        hooks.set(key, ['accessor', String(descriptor.get), String(descriptor.set)]);
      } else {
        const value = descriptor.value;
        hooks.set(key, typeof value === 'function' ? ['function', String(value)] : [typeof value]);
      }
    }
  }
  const inner = strategyDefinition(wrappedStrategy(strategy)?.inner ?? pageInnerStrategy(strategy));
  const layers = (warpPasses(strategy) ?? []).map((pass) => strategyDefinition(pass, true)!);
  if (inner) layers.unshift(inner);
  const source = JSON.stringify([
    name,
    [...hooks]
      .map(([key, hook]) => [typeof key === 'symbol' ? String(key) : key, hook] as const)
      .sort(([a], [b]) => (a < b ? -1 : 1)),
    layers.map((layer) => layer.definition.id),
  ]);
  let definition = definitions.get(source)?.deref();
  if (!definition) {
    definition = { id: ++nextDefinitionId };
    definitions.set(source, new WeakRef(definition));
    released.register(definition, source);
  }
  const binding = {
    definition,
    signatures: [pressSignature, ...layers.flatMap((layer) => layer.signatures)],
    layers,
  };
  definitionOf.set(strategy, binding);
  return binding;
}

function layoutStrategy(
  store: Store,
  parent: Node | undefined,
  registry: StrategyRegistry | null,
): PressStrategy | undefined {
  if (!parent?.container || !registry) return undefined;
  return strategyDefinition(containerStrategy(store, parent, { drawnBy: registry }));
}

/** The strategy that lays `parentId` out now, as {@link strategyDefinition} numbers it. */
export function resolvedStrategy(
  store: Store,
  parentId: NodeId | undefined,
  registry: StrategyRegistry | null,
): PressStrategy | undefined {
  const parent = parentId === undefined ? undefined : store.truth.getNode(parentId);
  return layoutStrategy(store, parent, registry);
}

/** What every press is bound to in its container, as `view` has it. It changes when
 *  the store, the parent's registration or the strategy laying it out does. */
export function containerBinding(
  store: Store,
  view: StoreView,
  parentId: NodeId | undefined,
  registry: StrategyRegistry | null,
): readonly unknown[] {
  const parent = parentId === undefined ? undefined : view.getNode(parentId);
  return [
    bindingId(store),
    parentId,
    parent?.container?.strategyId,
    ...(parent
      ? strategyInstallation(machineIdentity(parent.lifecycle) as LifecycleCap).map(bindingId)
      : []),
    layoutStrategy(store, parent, registry),
  ];
}

/** One pane a control acts on. `registration` is one object in every view of the store. */
export interface BoundPane {
  id: string;
  registration: object | undefined;
  state: string | undefined;
  parentId: NodeId | undefined;
}

export function samePane(a: BoundPane, b: BoundPane): boolean {
  return (
    a.id === b.id &&
    a.registration === b.registration &&
    a.state === b.state &&
    a.parentId === b.parentId
  );
}

export function boundPane(view: StoreView, id: string): BoundPane {
  const node = view.getNode(id as NodeId);
  return {
    id,
    registration: node && machineIdentity(node.lifecycle),
    state: node?.lifecycle.state,
    parentId: node?.membership?.parentId,
  };
}

function participantIds(affordance: Affordance): readonly string[] | undefined {
  return affordance.resizeParticipants ?? affordance.affects;
}

export function paneIsLive(pane: BoundPane, view: StoreView): boolean {
  const node = view.getNode(pane.id as NodeId);
  return (
    (node && machineIdentity(node.lifecycle)) === pane.registration &&
    node?.lifecycle.state === pane.state &&
    node?.membership?.parentId === pane.parentId
  );
}

/** Compare the live seam in order, without building a new participant list for a sample. */
export function matchesParticipants(
  view: StoreView,
  affordance: Affordance,
  panes: readonly BoundPane[],
  count = panes.length,
): boolean {
  const ids = participantIds(affordance);
  const child = affordance.childId;
  return (
    count === (ids?.length ?? (child === undefined ? 0 : 1)) &&
    panes.every(
      (pane, index) =>
        (index >= count || pane.id === (ids ? ids[index] : child)) && paneIsLive(pane, view),
    )
  );
}

/** The panes a resize moves, or the one child a control belongs to. */
export function affectedPanes(view: StoreView, affordance: Affordance): BoundPane[] {
  const ids =
    participantIds(affordance) ?? (affordance.childId !== undefined ? [affordance.childId] : []);
  return ids.map((id) => boundPane(view, id));
}

/**
 * What a control does, as rendered in one container: which control it is, and the
 * registration of everything it acts on. A press belongs to the binding it began
 * under. It ends when a render replaces that, and does nothing while the store
 * already holds something else ({@link isBound}).
 */
export interface PressBinding {
  readonly container: readonly unknown[];
  readonly id: string;
  readonly kind: string;
  /** What a click does. One id can minimize a window and then restore it. */
  readonly action: string | undefined;
  readonly subject: string | undefined;
  readonly participantCount: number;
  readonly buryAction: ReturnType<typeof buryActionOf>;
  readonly reveal: Affordance['reveal'];
  readonly panes: readonly BoundPane[];
}

/** What pressing a click control does. A drag reads its handle live, so its wording binds nothing. */
export function clickAction(affordance: Affordance): string | undefined {
  return affordance.kind === 'click' ? (affordance.action ?? affordance.label) : undefined;
}

export function buryActionOf({ bury }: Affordance): 'hide' | 'destroy' | undefined {
  return bury && (bury.action ?? 'destroy');
}

export function bindPress(
  container: readonly unknown[],
  view: StoreView,
  affordance: Affordance,
): PressBinding {
  const { id, kind, childId, reveal } = affordance;
  const panes = affectedPanes(view, affordance);
  const participantCount = panes.length;
  const subject = kind === 'click' ? childId : undefined;
  const include = (pane: string) => {
    if (!panes.some((bound) => bound.id === pane)) panes.push(boundPane(view, pane));
  };
  if (subject !== undefined) include(subject);
  if (reveal) include(reveal.id);
  return {
    container,
    id,
    kind,
    action: clickAction(affordance),
    subject,
    participantCount,
    buryAction: buryActionOf(affordance),
    reveal,
    panes,
  };
}

/** Check the invocation against the same identity used to keep a rendered press. */
export function matchesLiveBinding(
  binding: PressBinding,
  view: StoreView,
  affordance: Affordance,
): boolean {
  return (
    binding.kind === affordance.kind &&
    binding.action === clickAction(affordance) &&
    binding.subject === (affordance.kind === 'click' ? affordance.childId : undefined) &&
    signaturesMatch(binding.buryAction, buryActionOf(affordance)) &&
    binding.reveal?.id === affordance.reveal?.id &&
    binding.reveal?.direction === affordance.reveal?.direction &&
    matchesParticipants(view, affordance, binding.panes, binding.participantCount)
  );
}

const sameContainer = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length &&
  a.every((value, index) =>
    index === a.length - 1
      ? samePressStrategy(value as PressStrategy | undefined, b[index] as PressStrategy | undefined)
      : value === b[index],
  );

/** Whether a press begun under `a` is still a press of what `b` renders. */
export function sameBinding(a: PressBinding, b: PressBinding): boolean {
  return (
    a === b ||
    (a.id === b.id &&
      a.kind === b.kind &&
      a.action === b.action &&
      a.subject === b.subject &&
      a.participantCount === b.participantCount &&
      signaturesMatch(a.buryAction, b.buryAction) &&
      a.reveal?.id === b.reveal?.id &&
      a.reveal?.direction === b.reveal?.direction &&
      sameContainer(a.container, b.container) &&
      a.panes.length === b.panes.length &&
      a.panes.every((pane, index) => samePane(pane, b.panes[index]!)))
  );
}

/** Whether `view`, whose container binding is `container`, still holds what `binding` was rendered from. */
export function isBound(
  binding: PressBinding,
  container: readonly unknown[],
  view: StoreView,
): boolean {
  return (
    sameContainer(binding.container, container) &&
    binding.panes.every((pane) => paneIsLive(pane, view))
  );
}

/** Carry the known parts of a binding across a compatible, partially unsigned render. */
export function retainBinding(held: PressBinding, next: PressBinding): PressBinding {
  const a = held.container.at(-1) as PressStrategy | undefined;
  const b = next.container.at(-1) as PressStrategy | undefined;
  const buryAction = held.buryAction ?? next.buryAction;
  if (
    !a ||
    !b ||
    a === b ||
    !a.signatures.some((signature, i) => signature !== undefined && b.signatures[i] === undefined)
  )
    return buryAction === next.buryAction ? next : { ...next, buryAction };
  const signatures = b.signatures.map((signature, i) => signature ?? a.signatures[i]);
  return {
    ...next,
    buryAction,
    container: [...next.container.slice(0, -1), { ...b, signatures }],
  };
}
