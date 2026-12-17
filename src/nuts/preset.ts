import { createNode } from '../constructors.js';
import { DuplicateNodeError, InvariantViolationError, PinIndexError } from '../errors.js';
import { projectContainerChildren } from '../layout-node-adapter.js';
import { publishedTree } from '../layout-tree.js';
import type { Size } from '../layout-types.js';
import { type LockSet, mergeLockSet } from '../lock.js';
import { asNodeId, type NodeHints, type NodeId } from '../node.js';
import { placeRespectingPins } from '../pinning.js';
import { effectiveStackActive, stackFallback } from '../store/fallback.js';
import { Store } from '../store/index.js';
import type { Scenario } from './invariants.js';

/**
 * One node of a preset tree. Mirrors `CreateNodeInput` with ids as plain
 * strings and children nested, so a preset is JSON-safe and reads top-down.
 * A node with `strategy` is a container; one with a parent gets membership.
 */
interface PresetFields {
  id: string;
  kind?: string;
  hints?: NodeHints;
  placement?: Record<string, unknown>;
  meta?: Record<string, unknown>;
  lock?: boolean | LockSet;
  /** Shown, then hidden, so layout skips it. */
  hidden?: boolean;
}

interface PresetContainerFields {
  config?: Record<string, unknown>;
  /** On a container: `false` refuses `setPinned` on its children. Default `true`. */
  allowsPinning?: boolean;
  /** On a container: collapse it into its parent when a removal leaves one child. */
  autoUnsplit?: boolean;
  /** On a container: remove it when a removal leaves no children. */
  autoPrune?: boolean;
  /** The container's persisted strategy state (saved positions, anchors…), as `setContainerState` takes it. */
  state?: unknown;
}

export interface ContainerPresetNode extends PresetFields, PresetContainerFields {
  strategy: string;
  children?: PresetNode[];
  /**
   * On a container: the mechanics every child `data.children` adds to it gets —
   * floors, spans, drag. The child's own values win, key by key, so a data
   * child need carry only what its content decides.
   */
  item?: PresetItemTemplate;
}

export interface PanePresetNode extends PresetFields {
  strategy?: never;
  config?: never;
  allowsPinning?: never;
  autoUnsplit?: never;
  autoPrune?: never;
  state?: never;
  children?: never;
  item?: never;
}

export type PresetNode = ContainerPresetNode | PanePresetNode;
export type PresetItemTemplate = Omit<PresetFields, 'id'> &
  PresetContainerFields & { strategy?: string };
export type PresetDataChild =
  | PresetNode
  | (PresetItemTemplate & {
      id: string;
      children?: PresetNode[];
      item?: PresetItemTemplate;
    });

const MERGED = ['config', 'hints', 'placement', 'meta'] as const;
const CONTAINER_FIELDS = [
  'state',
  'config',
  'allowsPinning',
  'autoPrune',
  'autoUnsplit',
  'item',
] as const;

/** `child` over `template`: object fields merge key by key, anything else falls back. */
function withTemplate(template: PresetItemTemplate, child: PresetDataChild): PresetDataChild {
  const out: Record<string, unknown> = { ...template, ...child };
  for (const key of MERGED) {
    const t = template[key] as Record<string, unknown> | undefined;
    const c = child[key] as Record<string, unknown> | undefined;
    if (t !== undefined && c !== undefined) {
      const merged = { ...t, ...c };
      if (key === 'config' && c.reorder === undefined && t.reorder !== undefined)
        merged.reorder = t.reorder;
      out[key] = merged;
    }
  }
  if (template.lock !== undefined && typeof child.lock === 'object') {
    out.lock = mergeLockSet(template.lock, child.lock);
  }
  return out as unknown as PresetDataChild;
}

/**
 * A layout reproduced from real software, as a canned tree: what it is, what
 * it stresses, the viewport it was designed for, and the tree itself. One
 * preset feeds a store (stories, e2e, tree tests) and, per container, a flat
 * {@link Scenario} (strategy tests).
 */
export interface Preset {
  id: string;
  /** The real product or corpus, e.g. "Blender 4.x default workspace". */
  source: string;
  /** What about it stresses the library, in one line. */
  stress: string;
  /**
   * What the real layout is and how people use it, for a reader who has never
   * seen the product: the regions, what a user drags or clicks, and what the
   * product does when space runs out. Two to four sentences.
   */
  description: string;
  viewport: Size;
  /** What the product's layout engine decides, whatever the content: strategies, config, floors, pins, spans, locks, state. */
  mechanics: PresetNode;
  /** What the content decides: titles, content-driven sizes, and the children a content container holds. */
  data?: PresetData;
}

/** The content half of a {@link Preset}, merged onto its mechanics by {@link presetTree}. */
export interface PresetData {
  /** Per node: what the content contributes. `className` lands in `meta.className`. */
  nodes?: Record<
    string,
    { meta?: Record<string, unknown>; hints?: { preferredSize?: Size }; className?: string }
  >;
  /** Children the content supplies to a container the mechanics declare, appended after its own. */
  children?: Record<string, PresetDataChild[]>;
  /** Leaf node to focus after the tree has been registered and shown. */
  initialFocus?: string;
  /** Styles scoped under the preset's root class, to look like the product. */
  css?: string;
}

/** `data.nodes` that give each id a display title. */
export function titles(map: Record<string, string>): NonNullable<PresetData['nodes']> {
  return Object.fromEntries(Object.entries(map).map(([id, title]) => [id, { meta: { title } }]));
}

/**
 * `preset` dressed as its product: `css` as its `data.css`, and `classes`
 * (node id → class name) merged into `data.nodes`. For presets a builder
 * returns; a literal preset writes both in its `data` directly.
 */
export function styled(preset: Preset, css: string, classes: Record<string, string> = {}): Preset {
  const existing = preset.data?.nodes ?? {};
  const overrides = Object.fromEntries(
    Object.entries(classes).map(([id, className]) => [
      id,
      { ...(Object.hasOwn(existing, id) ? existing[id] : undefined), className },
    ]),
  );
  const nodes = { ...existing, ...overrides };
  return {
    ...preset,
    data: { ...preset.data, ...(Object.keys(nodes).length > 0 ? { nodes } : {}), css },
  };
}

/**
 * `preset` with `config.reorder: mode` on every container
 * that does not set `reorder` itself, for a product whose panes all move the
 * same way. Set `config.reorder: false` on a container to opt out.
 */
export function withReorder(preset: Preset, mode: true | 'handle'): Preset {
  const configure = <T extends Pick<PresetNode, 'strategy' | 'config'>>(node: T): T => {
    const out = { ...node };
    if (node.strategy) {
      const config = node.config;
      if (config?.reorder === undefined) out.config = { ...config, reorder: mode };
      const drop = config?.drop;
      if (drop && typeof drop === 'object' && 'wrap' in drop) {
        const wrap = drop.wrap;
        if (wrap && typeof wrap === 'object' && 'strategyId' in wrap) {
          const inner = 'config' in wrap ? wrap.config : undefined;
          const innerConfig =
            inner && typeof inner === 'object' ? (inner as Record<string, unknown>) : {};
          if (innerConfig.reorder === undefined) {
            out.config = {
              ...out.config,
              drop: { ...drop, wrap: { ...wrap, config: { ...innerConfig, reorder: mode } } },
            };
          }
        }
      }
    }
    return out;
  };
  const dataChildren = preset.data?.children;
  const updated = dataChildren ? { ...dataChildren } : undefined;
  const visited = new Set<string>();
  const walk = <T extends PresetDataChild>(node: T, template?: PresetItemTemplate): T => {
    const effective = template ? withTemplate(template, node) : node;
    const configured = configure(effective);
    const out = { ...node };
    if (configured.config !== undefined && configured.config !== effective.config)
      out.config = configured.config;
    if (node.item) out.item = configure(node.item);
    if (node.children) out.children = node.children.map((child) => walk(child));
    if (updated && Object.hasOwn(updated, node.id) && !visited.has(node.id)) {
      visited.add(node.id);
      updated[node.id] = updated[node.id]!.map((child) => walk(child, out.item));
    }
    return out;
  };
  const mechanics = walk(preset.mechanics);
  return {
    ...preset,
    mechanics,
    ...(updated ? { data: { ...preset.data, children: updated } } : {}),
  };
}

/**
 * The preset's full node tree: its mechanics with `data.nodes` merged onto the
 * matching nodes and `data.children` appended to the matching containers.
 * Throws when a data key names no node, or `data.children` names a non-container.
 */
export function presetTree(preset: Preset): PresetNode {
  if (preset.mechanics.placement !== undefined) {
    throw new Error(`preset ${preset.id}: placement on ${preset.mechanics.id} requires a parent`);
  }
  const nodes = preset.data?.nodes ?? {};
  const extra = preset.data?.children ?? {};
  const seen = new Set<string>();
  const build = (node: PresetDataChild): PresetNode => {
    if (seen.has(node.id)) throw new Error(`preset ${preset.id}: duplicate node id ${node.id}`);
    seen.add(node.id);
    const out = { ...node } as PresetNode;
    const d = Object.hasOwn(nodes, node.id) ? nodes[node.id] : undefined;
    if (d?.meta !== undefined || d?.className !== undefined) {
      out.meta = {
        ...node.meta,
        ...d.meta,
        ...(d.className === undefined ? {} : { className: d.className }),
      };
    }
    if (d?.hints?.preferredSize !== undefined) {
      out.hints = { ...node.hints, preferredSize: d.hints.preferredSize };
    }
    const added = Object.hasOwn(extra, node.id) ? extra[node.id] : undefined;
    if (added !== undefined && !node.strategy) {
      throw new Error(
        `preset ${preset.id}: data.children names ${node.id}, which is not a container`,
      );
    }
    if (node.children?.length && !node.strategy) {
      throw new Error(`preset ${preset.id}: ${node.id} has children but is not a container`);
    }
    if (!node.strategy) {
      const field = CONTAINER_FIELDS.find((key) => node[key] !== undefined);
      if (field) {
        throw new Error(`preset ${preset.id}: ${node.id} sets ${field} but is not a container`);
      }
    }
    if (node.children !== undefined || added !== undefined) {
      const template = node.item;
      const fromData = template ? (added ?? []).map((c) => withTemplate(template, c)) : added;
      out.children = [...(node.children ?? []), ...(fromData ?? [])].map(build);
    }
    return out;
  };
  const tree = build(preset.mechanics);
  for (const [key, record] of [
    ['nodes', nodes],
    ['children', extra],
  ] as const) {
    for (const id of Object.keys(record)) {
      if (!seen.has(id))
        throw new Error(`preset ${preset.id}: data.${key} names unknown node ${id}`);
    }
  }
  return tree;
}

/** Every node in `preset`'s merged tree, parents before children. */
export function presetNodes(
  preset: Preset,
  tree = presetTree(preset),
): { node: PresetNode; parentId?: string }[] {
  const out: { node: PresetNode; parentId?: string }[] = [];
  const walk = (node: PresetNode, parentId?: string) => {
    out.push(parentId === undefined ? { node } : { node, parentId });
    for (const child of node.children ?? []) walk(child, node.id);
  };
  walk(tree);
  return out;
}

/** Construct the same capabilities for loading and property reporting. */
function createPresetNode(
  node: PresetNode,
  parentId: string | undefined,
  placement?: Record<string, unknown>,
) {
  return createNode({
    id: asNodeId(node.id),
    kind: node.kind ?? (node.strategy ? 'group' : 'panel'),
    ...(parentId === undefined
      ? { parentId: undefined, placement: undefined }
      : { parentId: asNodeId(parentId), placement }),
    container: node.strategy
      ? {
          strategyId: node.strategy,
          config: node.config ?? {},
          allowsPinning: node.allowsPinning,
          autoUnsplit: node.autoUnsplit,
          autoPrune: node.autoPrune,
        }
      : undefined,
    focus: !node.strategy,
    meta: node.meta,
    hints: node.hints,
    lock: node.lock,
  });
}

/** Child order after explicit pins reserve their slots. @internal */
export function presetPinnedOrder(node: PresetNode): NodeId[] {
  const children = node.children ?? [];
  let order = children.map(({ id }) => asNodeId(id));
  const pins = new Map<NodeId, number>();
  if (node.allowsPinning !== false) {
    for (const child of children) {
      const pin = child.placement?.pinned;
      if (typeof pin !== 'number' || !Number.isInteger(pin) || pin < 0 || pin >= order.length)
        continue;
      const id = asNodeId(child.id);
      if (order[pin] !== id)
        order = placeRespectingPins(order, id, pin, (id) => pins.get(id) ?? null);
      pins.set(id, order.indexOf(id));
    }
  }
  return order;
}

/** The tab or zoomed pane the preset initially displays. @internal */
export function initialPresetStack(node: PresetNode) {
  const children = node.children ?? [];
  const order = presetPinnedOrder(node);
  const visible = new Set(order);
  let config = node.config ?? {};
  for (const child of children) {
    if (!child.hidden) continue;
    const id = asNodeId(child.id);
    const before = effectiveStackActive(
      config,
      order,
      (id) => visible.has(id),
      () => true,
    );
    visible.delete(id);
    if (id !== before) continue;
    const fallback = stackFallback(config, id, order, visible, before);
    if (fallback) config = { ...config, activeId: fallback.activeId };
  }
  const active = effectiveStackActive(config, order, (id) => visible.has(id));
  const zoom = typeof config.zoom === 'string' ? asNodeId(config.zoom) : undefined;
  return { active, shown: zoom !== undefined && visible.has(zoom) ? zoom : active };
}

/** Validate initial focus before either a declarative or imperative preset registers nodes. */
export function assertPresetInitialFocus(
  preset: Preset,
  declared: ReadonlyMap<string, ReturnType<typeof presetNodes>[number]>,
): void {
  const focus = preset.data?.initialFocus;
  if (focus !== undefined) {
    const target = declared.get(focus);
    if (!target || target.node.strategy) {
      throw new Error(`preset ${preset.id}: initialFocus ${focus} must name a leaf in the preset`);
    }
    let current: ReturnType<typeof presetNodes>[number] | undefined = target;
    while (current) {
      if (current.node.hidden) {
        throw new Error(`preset ${preset.id}: initialFocus ${focus} is hidden`);
      }
      current = current.parentId === undefined ? undefined : declared.get(current.parentId);
    }
    current = target;
    while (current?.parentId !== undefined) {
      const parent: ReturnType<typeof presetNodes>[number] = declared.get(current.parentId)!;
      if (parent.node.strategy === 'stack') {
        const { shown } = initialPresetStack(parent.node);
        if (shown !== undefined && shown !== current.node.id) {
          throw new Error(
            `preset ${preset.id}: initialFocus ${focus} is behind ${parent.node.id}'s active tab ${shown}`,
          );
        }
      }
      current = parent;
    }
  }
}

/** Registers `preset` into `store` (a new one by default). Throws on a duplicate id. */
export function presetToStore(preset: Preset, store: Store = new Store()): Store {
  const entries = presetNodes(preset);
  const declared = new Map(entries.map((entry) => [entry.node.id, entry]));
  assertPresetInitialFocus(preset, declared);
  const focus = preset.data?.initialFocus;
  const explicitPins: { id: NodeId; at: number }[] = [];
  const implicitPins: NodeId[] = [];
  const reservedSlots = new Map<string, Map<number, NodeId>>();
  const built = entries.map(({ node, parentId }) => {
    const id = asNodeId(node.id);
    if (store.getNodeTruth(id)) throw new DuplicateNodeError(id);
    const { pinned, ...placement } = node.placement ?? {};
    const owner = parentId === undefined ? undefined : declared.get(parentId)?.node;
    if (owner && owner.allowsPinning !== false) {
      if (pinned === true) implicitPins.push(id);
      else if (typeof pinned === 'number') {
        const count = owner.children?.length ?? 0;
        if (!Number.isInteger(pinned) || pinned < 0 || pinned >= count) {
          throw new PinIndexError(id, pinned, count);
        }
        const slots = reservedSlots.get(owner.id) ?? new Map<number, NodeId>();
        const previous = slots.get(pinned);
        if (previous !== undefined) {
          throw new InvariantViolationError(
            'pin-slot-conflict',
            `preset ${preset.id}: ${previous} and ${id} both pin slot ${pinned} in ${owner.id}`,
            { id, previous, parentId: owner.id, at: pinned },
          );
        }
        slots.set(pinned, id);
        reservedSlots.set(owner.id, slots);
        explicitPins.push({ id, at: pinned });
      }
    }
    return {
      node: createPresetNode(node, parentId, placement),
      state: node.state,
      hidden: node.hidden,
    };
  });
  const lifecycles = new Map(built.map(({ node }) => [node.id, node.lifecycle]));
  const live = (id: NodeId) => {
    const node = store.getNodeTruth(id);
    return node && node.lifecycle === lifecycles.get(id) ? node : undefined;
  };
  for (const { node, state } of built) {
    const parentId = node.membership?.parentId;
    if (parentId !== undefined && !live(parentId)?.container) continue;
    store.registerNode(node);
    if (
      node.container &&
      state !== undefined &&
      live(node.id)?.container?.strategyId === node.container.strategyId
    )
      store.setContainerState(node.id, state, { force: true });
  }
  const pinParent = (id: NodeId) => {
    const declaredParent = declared.get(id)?.parentId;
    const actualParent = live(id)?.membership?.parentId;
    if (actualParent === undefined || actualParent !== declaredParent) return;
    const container = live(actualParent)?.container;
    if (container?.allowsPinning) return container;
  };
  for (const { id, at } of explicitPins) {
    const parent = pinParent(id);
    if (parent && at < parent.childOrder.length)
      store.setPinned(id, at, { force: true, preserveCell: true });
  }
  for (const id of implicitPins) {
    if (pinParent(id)) store.setPinned(id, undefined, { force: true });
  }
  for (const { node } of built) {
    if (live(node.id)) store.showNode(node.id);
  }
  // Stack fallback sees the complete, visible sibling order before hiding its active pane.
  for (const { node, hidden } of built) {
    if (hidden && live(node.id)) store.hideNode(node.id, { force: true });
  }
  if (focus !== undefined && live(asNodeId(focus))) store.focusNode(asNodeId(focus));
  return store;
}

/**
 * The flat {@link Scenario} for one container of `preset` — the root by
 * default — run at `container` (the preset's viewport by default). Items are
 * projected the way the React layer projects them, hidden children skipped.
 */
export function presetScenario(
  preset: Preset,
  containerId: string = preset.mechanics.id,
  container: Size = preset.viewport,
): Scenario {
  const store = presetToStore(preset);
  const parent = store.getNode(asNodeId(containerId) as NodeId);
  if (!parent?.container) throw new Error(`preset ${preset.id}: ${containerId} is not a container`);
  const { items, hidden } = projectContainerChildren(publishedTree(store), parent.id);
  return {
    id: containerId === preset.mechanics.id ? preset.id : `${preset.id}/${containerId}`,
    source: preset.source,
    stress: preset.stress,
    container,
    items,
    ...(hidden.length > 0 ? { hidden } : {}),
    options: (parent.container.config ?? {}) as Record<string, unknown>,
    ...(parent.container.state === undefined ? {} : { state: parent.container.state }),
  };
}

/** One row of {@link presetProperties}: a label and the value it reads. */
export interface PresetProperty {
  label: string;
  value: string;
}

const HINT_KEYS = ['minSize', 'maxSize', 'preferredSize', 'sizing', 'aspect', 'turn'] as const;
const PLACEMENT_KEYS = [
  'size',
  'share',
  'span',
  'cell',
  'sticky',
  'floating',
  'minimized',
  'layer',
  'icon',
] as const;

/**
 * What a preset exercises, read off its tree rather than written by hand, so
 * it cannot drift from the preset it describes. Rows with nothing to report
 * are left out.
 */
export function presetProperties(preset: Preset): PresetProperty[] {
  const tree = presetTree(preset);
  const all: PresetNode[] = [];
  let depth = 0;
  let locked = 0;
  const measure = (node: PresetNode, d: number, parentId?: string) => {
    all.push(node);
    depth = Math.max(depth, d);
    if (node.lock && createPresetNode(node, parentId).lock) locked++;
    for (const c of node.children ?? []) measure(c, d + 1, node.id);
  };
  measure(tree, 0);
  const containers = all.filter((n) => n.strategy);
  const leaves = all.filter((n) => !n.strategy);

  const count = (pred: (n: PresetNode) => boolean) => all.filter(pred).length;
  const rows: PresetProperty[] = [
    { label: 'Viewport', value: `${preset.viewport.w} × ${preset.viewport.h}` },
    {
      label: 'Nodes',
      value: `${all.length} (${containers.length} container${containers.length === 1 ? '' : 's'}, ${leaves.length} pane${leaves.length === 1 ? '' : 's'}), ${depth + 1} level${depth === 0 ? '' : 's'} deep`,
    },
  ];

  const byStrategy = new Map<string, PresetNode[]>();
  for (const c of containers)
    byStrategy.set(c.strategy!, [...(byStrategy.get(c.strategy!) ?? []), c]);
  for (const [strategy, nodes] of byStrategy) {
    const configs = new Map<string, Set<string>>();
    for (const n of nodes) {
      const config = n.config ?? {};
      const effective =
        strategy === 'stack' && config.activeId !== undefined
          ? { ...config, activeId: initialPresetStack(n).active }
          : config;
      for (const [k, v] of Object.entries(effective)) {
        if (v === undefined) continue;
        configs.set(k, (configs.get(k) ?? new Set()).add(formatValue(v)));
      }
    }
    const config = [...configs].map(([k, vs]) => `${k} ${[...vs].join(' / ')}`).join(', ');
    rows.push({
      label: `Strategy: ${strategy}`,
      value: `${nodes.length} container${nodes.length === 1 ? '' : 's'}${config ? ` — ${config}` : ''}`,
    });
  }

  for (const key of HINT_KEYS) {
    const n = count((node) => node.hints?.[key] !== undefined);
    if (n > 0) rows.push({ label: `hints.${key}`, value: `${n} node${n === 1 ? '' : 's'}` });
  }
  for (const key of PLACEMENT_KEYS) {
    const n = count((node) => {
      const value = node.placement?.[key];
      return value !== undefined && value !== false;
    });
    if (n > 0) rows.push({ label: `placement.${key}`, value: `${n} node${n === 1 ? '' : 's'}` });
  }
  const pinCount = containers
    .filter((node) => node.allowsPinning !== false)
    .flatMap((node) => node.children ?? [])
    .filter(
      ({ placement }) => placement?.pinned === true || typeof placement?.pinned === 'number',
    ).length;
  if (pinCount > 0) {
    rows.push({ label: 'placement.pinned', value: `${pinCount} node${pinCount === 1 ? '' : 's'}` });
  }
  if (locked > 0) rows.push({ label: 'Locked', value: `${locked} node${locked === 1 ? '' : 's'}` });
  const extras: [string, (n: PresetNode) => boolean][] = [
    ['Hidden', (n) => n.hidden === true],
    ['Saved strategy state', (n) => n.state !== undefined],
    ['Auto-unsplit', (n) => n !== tree && n.autoUnsplit === true],
    ['Auto-prune', (n) => n !== tree && n.autoPrune === true],
    ['Pinning refused', (n) => n.allowsPinning === false],
  ];
  for (const [label, pred] of extras) {
    const n = count(pred);
    if (n > 0) rows.push({ label, value: `${n} node${n === 1 ? '' : 's'}` });
  }
  return rows;
}

function formatValue(v: unknown): string {
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : v.toFixed(2);
  if (typeof v === 'string' || typeof v === 'boolean') return String(v);
  return JSON.stringify(v);
}
