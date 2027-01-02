import { createElement, type ReactNode } from 'react';
import type { Node, NodeId, Store } from '../index.js';
import { useChildren, useNode, useRootNodes } from './hooks.js';
import { registrationKey } from './node-registration-key.js';
import { StoreScope, useStore } from './Provider.js';

/** What a {@link ChromeHandler} receives: the node to render, and its
 *  already-rendered subtree when it is a container. */
export interface ChromeArgs {
  node: Node;
  /** Recursively-rendered subtree if `node` has a container capability,
   *  null otherwise. Chrome handlers decide where in their template to
   *  mount the subtree (e.g. inside a tray region). */
  children: ReactNode | null;
}

/**
 * Renders one node's surrounding UI — title bar, borders, whatever the app
 * needs — and decides where `args.children` is mounted inside it. Returning
 * without mounting them hides the whole subtree. Swapping hook-using handlers
 * within one chrome slot remounts it when their function names differ.
 * React components created with memo or forwardRef can also serve as handlers.
 */
export type ChromeHandler = (args: ChromeArgs) => ReactNode;

/**
 * Map of role-string → chrome handler. Keys come from `node.kind` (a
 * free-form consumer-defined string). When a node has no `kind`, or no
 * handler matches, the renderer looks for a `'default'` handler; failing
 * that, the node renders nothing.
 */
export type ChromeMap = Record<string, ChromeHandler>;

/**
 * Accepts either a single chrome handler or a kind-keyed map.
 * The function form dispatches on whatever the consumer wants; the map
 * form keys on `node.kind` (with `'default'` as a fallback).
 */
export type Chrome = ChromeHandler | ChromeMap;

function isChromeHandler(value: unknown): value is ChromeHandler {
  return (
    typeof value === 'function' ||
    (typeof value === 'object' &&
      value !== null &&
      '$$typeof' in value &&
      typeof value.$$typeof === 'symbol')
  );
}

export function resolveChrome(
  chrome: Chrome,
  node: Node,
): { key: string; handler: ChromeHandler } | null {
  const slot = (key: string, handler: ChromeHandler) => ({
    key: JSON.stringify([key, typeof handler === 'function' ? handler.name : undefined]),
    handler,
  });
  if (isChromeHandler(chrome)) return slot('function', chrome);
  const kind = node.kind;
  if (kind !== undefined && Object.hasOwn(chrome, kind) && isChromeHandler(chrome[kind])) {
    return slot(`kind:${kind}`, chrome[kind]);
  }
  return Object.hasOwn(chrome, 'default') && isChromeHandler(chrome.default)
    ? slot('kind:default', chrome.default)
    : null;
}

// A handler can use hooks. Its slot owns them and keeps the returned component
// mounted as a parent supplies a fresh inline callback on each render.
function ChromeSlot({ handler, node, children }: ChromeArgs & { handler: ChromeHandler }) {
  return typeof handler === 'function'
    ? handler({ node, children })
    : createElement(handler, { node, children });
}

/** Props for {@link NodeRenderer}. */
export interface NodeRendererProps {
  id: NodeId;
  chrome: Chrome;
}

/**
 * Renders the subtree rooted at `id` by handing each node to `chrome`.
 * A node and its descendants wait for the node to become visible.
 *
 * The imperative counterpart to the `Zone`/`Panel` presets: use this when the
 * tree's shape lives in the store rather than in JSX. Requires a `Provider`
 * above it — {@link Root} supplies one.
 * @group Components
 */
export function NodeRenderer({ id, chrome }: NodeRendererProps) {
  const store = useStore();
  const node = useNode(id);
  const children = useChildren(id);
  if (node?.lifecycle.state !== 'visible') return null;
  const subtree: ReactNode | null = node.container
    ? children.map((c) => <NodeRenderer key={c.id} id={c.id} chrome={chrome} />)
    : null;
  const resolved = resolveChrome(chrome, node);
  return resolved ? (
    <ChromeSlot
      key={JSON.stringify([keyOf(store), registrationKey(node), resolved.key])}
      handler={resolved.handler}
      node={node}
    >
      {subtree}
    </ChromeSlot>
  ) : null;
}

// Chrome keys are unique inside one document. Give each store its own root key
// so matching node IDs in replacement documents receive fresh chrome.
const storeKeys = new WeakMap<Store, number>();
let nextStoreKey = 0;

function keyOf(store: Store): number {
  const key = storeKeys.get(store);
  if (key !== undefined) return key;
  const created = nextStoreKey++;
  storeKeys.set(store, created);
  return created;
}

/** Props for {@link Root}. */
export interface RootProps {
  store: Store;
  chrome: Chrome;
}

/**
 * Mounts a `Provider` for `store` and renders its visible roots through
 * `chrome`. The one-line entry point for a store-driven tree.
 * @group Components
 */
export function Root({ store, chrome }: RootProps) {
  return (
    <StoreScope store={store}>
      <RootList key={keyOf(store)} chrome={chrome} />
    </StoreScope>
  );
}

function RootList({ chrome }: { chrome: Chrome }) {
  const roots = useRootNodes();
  return (
    <>
      {roots.map((r) => (
        <NodeRenderer key={r.id} id={r.id} chrome={chrome} />
      ))}
    </>
  );
}
