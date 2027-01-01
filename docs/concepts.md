# windease — concepts and terminology

Canonical reference for the vocabulary windease uses. Skim top-to-bottom for
the mental model; jump to a section when you hit a term you don't recognize.

## Mental model

A windease tree is made of **nodes**. Every node carries `lifecycle`; on top
of that it can hold any combination of three optional capabilities —
`container`, `membership`, `focus` — and the public API mostly cares about
which ones are present. There are no fundamentally distinct "window" and
"zone" types; everything is the same Node shape with different capabilities
set.

There is one node constructor, `createNode`, and `container`, `membership`
(via `parentId`), and `focus` are independent opt-in flags on its input. Some
combinations show up often enough to have names, but the names are just
vocabulary for talking about a capability shape — nothing in the core
distinguishes them:

- **Zone** — `container`, no `membership`. A rootless container; the top of a
  sub-tree. Has a layout strategy that places its visible children.
- **Group** — `container` + `membership`. A widget-shaped container — occupies
  one position in a parent's layout but renders children inside its own
  region.
- **Panel** — `membership` + `focus`. A leaf renderable. Set `container` on a
  panel too and it hosts its own child tree — the "tray inside a window"
  pattern. No separate type for a recursive panel; it's just a panel that
  happens to be a container.

`container` and `membership` are independent axes, and it's worth reading
them separately because they answer opposite questions:

- `container` — **can I have children?** It holds `childOrder`, the canonical
  record of this node's children and their order.
- `membership` — **do I have a parent?** It holds `parentId`, my `placement`
  within that parent, and the transit FSM for moving between parents.

So a zone is not the childless one — it's the one that has children but no
parent, i.e. a **root**. The childless one is a panel. A node with both is a
group: `createNode({ container: {...}, parentId })` is a zone with a parent,
which is structurally just a group — the two are the same call with an
optional field, not two different constructors.

Pass a `kind` to `createNode` for drop policies using `accepts.kinds`, React
`ChromeMap` dispatch, or preset CSS classes. The React components `<Zone>` /
`<Panel>` are presets built over
`createNode`: they call it with `kind: 'zone'` / `kind: 'panel'` by default
(`<Zone>` always builds `container`; `<Panel>` always builds `membership` +
`focus`, with `container` optional for the recursive case), and `<Zone
kind="group">` gets the group shape's `.windease-group` styling.

`node.kind` is a free-form string. A destination with
`accepts: { kinds: ['panel'] }` accepts nodes tagged `'panel'` through that
filter. Set any internally consistent combination of node capabilities.

## Identity

`NodeId = string & { __brand: 'NodeId' }`. Mint via `asNodeId(s)`.

## Capabilities

Every node has `lifecycle` (the FSM is universal). Other capabilities are
optional and reflect role:

| Capability  | What it adds                                    | Present on (default)          |
| ----------- | ----------------------------------------------- | ----------------------------- |
| `lifecycle` | mount → visible ↔ hidden → destroyed FSM         | every node                    |
| `container` | hosts children with a strategy                  | zones, groups, recursive panels |
| `membership` | parent reference + per-membership `placement` + transit FSM | panels, groups       |
| `focus`     | focused ↔ blurred FSM (single-focus invariant)  | panels                        |

The core does not enforce any relationship between `kind` and the
capabilities a node carries. Validation is structural only — membership's
`parentId` must reference a node with a `container`, no cycles, single
focus across the store, etc.

## Two scopes of free-form data

Two paths for free-form data on a node; lifetimes differ:

| Where                  | Lifetime                                       | Use for                                                 |
| ---------------------- | ---------------------------------------------- | ------------------------------------------------------- |
| `node.meta`            | Intrinsic; survives `moveNode`                 | Window-intrinsic consumer data (title, URL, etc.)       |
| `node.membership.placement`  | Per-membership, but carried across `moveNode`  | State that exists *because of this placement* — whether it is pinned, placement-specific UI state |
| `node.container.config` | Container-strategy options                    | Strategy options (`cols`, `gap`, etc.)                  |
| `NodeHints`            | Layout-only soft prefs                         | `minSize`, `maxSize`, `preferredSize`, `aspect`, `turn`, `sizing`, `size`          |

**A container's size limits include its children's.** A strip or stack that holds
panes is laid out with the floors and caps they add up to, merged with its own
`minSize` and `maxSize`. Its `hints` are never written. A strategy opts in with the
pure `limits` query.

**Reserved keys on `membership.placement`:**

- `pinned: true` — this node holds its place in the parent's `childOrder`.
  The place itself is not stored: `store.getPinnedIndex(id)` reads it off the
  order. A pinned node keeps that slot against third parties: another node's
  insert or reorder is routed around it. The pin itself yields only when the pinned
  node is the one being reordered. Not writable through `patchPlacement` /
  `setPlacement` — both throw and name `setPinned`/`unpin` instead. See
  `store.setPinned` / `unpin` / `getPinnedIndex` below, and `node.lock` for
  the separate, unrelated notion of permission.
- `size: { w?, h? }` — fixed **pixel** extent honored by strip / split
  along their main axis (the public "fixed-px pane" API; set via
  `store.patchPlacement`). On `split`, a gutter drag **clears** this key on
  the two affected panes, reverting them to ratio control. Pair with
  `hints.maxSize` for an "auto up to a cap" pane.
- `size` above is what a *consumer* wrote. `hints.sizing: { w?, h? }` is the
  other way to state an extent: `'content'` on an axis asks to be sized by
  measurement instead. It lives in `hints` because it is node-intrinsic advice
  like `minSize`, and it survives `moveNode`; the measurement itself is neither
  — it reaches a strategy as `LayoutItem.natural`, is never stored on the node,
  and never enters a snapshot. `size` outranks it, so a gutter drag pins the
  pane.
- `share: { w?, h? } | number` — a **fraction** of the main-axis extent a
  strip's pixel-sized panes leave, honored by strip only; it keeps its
  proportion when the container resizes. Per axis like `size`; a bare number
  applies to either. Panes with neither `size` nor a share on that axis take
  what the shares leave, or the mean share when the shares leave less than
  that in all; with none, shares are normalized to fill the row. `size` on the
  main axis outranks it. A seam drag on a row holding any share writes shares
  on its axis, except to a pane that already asks for pixels, and 0px to a pane
  dragged to nothing. A share that is not a positive finite number is ignored,
  with a `layout` trace. A split that wraps the pane clears it with `size`
  because the group takes the slot. A split that adds siblings beside the pane
  keeps both.
- `fill: true` — the strip pane that takes whatever the others leave, honored by
  strip only. It outranks `size`, `share`, and a measurement on the same pane, and
  no seam writes a size over it, so the row keeps filling after a drag. `minSize`
  and `maxSize` still bound it. It is a resize write, so `lock.resize` gates it.
- `sticky: true | 'x' | 'y'` — holds a strip pane at the start of the row while
  the rest scroll, under `overflowMode: 'scroll'` only (`true`). In a grid,
  `'y'` holds a cell at the top edge (a column heading), `'x'` at the left (a
  row number) and `true` at both (the corner); sticky rows and columns stack in
  order, and a sticky track's seam moves with it. The strategy never sees the
  scroll offset: it reports the inset each sticky pane holds in
  `LayoutResult.sticky`, so `placements` stay unscrolled and scrolling never
  re-runs layout. `shownRect(layout, id)` is where the pane shows now, and
  `layout.visible` is the part of the layout in view, in layout pixels.
- `rank: number` — paint rank in a flow container (`hints.render: 'flow'`)
  or in a desktop window layer. Higher ranks paint on top within the layer.
  Unranked children count as 0, and ties follow `childOrder`. A raise writes
  a rank above its peers and keeps `childOrder`, so flow order and desktop
  cascade positions stay fixed. A desktop Depth control can also put a
  window behind its peers. Both desktop operations emit
  `node.placementChanged`. Other placed strategies can use child order to
  decide stacking.
- `span: { cols?, rows? }` — fixed **cell-count** extent honored by `grid`
  only. Kept separate from `size` (pixels) rather than reusing it, so the
  same key doesn't mean two different units depending on which strategy the
  parent runs. A span wider than the grid's `cols` (or taller than a fixed
  `rows`/`maxRows`) clamps rather than overflowing the container.
- `cell: { col, row }` — the zero-based grid **cell** a node's top-left corner
  sits at, honored by `grid` only; parent-relative like `span`. Celled nodes
  reserve their cells first and the rest flow around them. A cell that
  collides with one already taken, or lies outside a capped grid, sends the
  node to `unplaced`; under `compact: 'up'` a collision pushes it down
  instead, and the row is where it starts falling from. Unlike the other
  keys, a move or reorder **clears** it: both commit a `childOrder` index
  the cell would override, and across parents it names a cell in the old
  grid. `setChildOrder` leaves it alone.

- `page: number` — the zero-based page a node is on, read by `page` under
  `mode: 'assigned'`. A node moved in from another parent is written onto the
  page shown, since the number it carries names a page of the old container.

- `layer: 'top'` — draw above every sibling without it, keeping child order
  within each layer. Read by `desktop` and `floating` only; any other value is
  the normal layer. `raise` still moves the node last in `childOrder`, which
  reorders it within its own layer.

**Reserved key on `node.meta`:**

- `title: string` — the node's **accessible name**. The React layer maps it
  onto `aria-label`; without one, `accessibleName()` falls back to the node's
  kind plus its one-based sibling index, which changes when a sibling is
  added. Set a title on anything a keyboard user has to tell apart.

None of these is written when a container collapses. A store built with a
`collapsePolicy` asks it, on every layout, about each child that is an empty
container, and the answer reaches the strategy as `LayoutItem.collapse`,
outranking `size`, `share` and both size hints for as long as the container
stays empty. The placement is left as it was, which is what a refilled
container returns to.

`setAllowsPinning(id, false)` opts a container out of the pin invariant
entirely (a tool strip, a tabbed group) — children can no longer hold an
index in it.

## `node.lock`

`node.lock` answers *who may operate on this node?* — the opposite question
from `pinned`, which answers *where does this node end up?* A node can be
pinned and unlocked (holds its slot, user can still drag it away), locked
and unpinned (untouchable, but free to be reordered by others), both, or
neither.

`lock` is a `LockSet` — `Partial<Record<LockAxis, boolean>>` — node-intrinsic
like `meta`, so it survives `moveNode`. Which axes apply depends on the
node's capabilities; axes a node doesn't support are dropped silently on
write, so `store.setLock(id, true)` is safe to call without checking shape
first. `true` sets every supported axis except `hide`, which has to be named.

| Axis      | Requires     | Guards                                                     |
| --------- | ------------ | ----------------------------------------------------------- |
| `move`    | `membership` | `moveNode` (as source), `reorderInParent`                   |
| `resize`  | —            | `patchPlacement`, reserved `size` / `span` / `share` / `fill` keys only; on a root, the `<Workspace>` seams beside it |
| `destroy` | —            | `unregisterNode`                                             |
| `hide`    | —            | `hideNode`, and an `overshoot: 'hide'` seam arming on the node |
| `accept`  | `container`  | `moveNode` (as target)                                       |
| `dragOut` | `container`  | `moveNode` where the source's parent is this node             |
| `arrange` | —            | `ensureContainer`, `removeContainer`, `setChildOrder`, `setContainerState`, `updateContainerConfig`, `setPinned`/`unpin` |

`setPinned`/`unpin` check the *parent's* `arrange`, not the child's `move`:
pinning is an arrangement of the container, and any reorder it causes is one
`arrange` already covers. Guarding it elsewhere would leave a side door around
`setChildOrder`.

A guarded call on a locked axis throws `LockedError(id, axis, op)`. Locks
constrain direct user manipulation; imperative host code that means to bypass
one passes `{ force: true }` to the mutating call, or wraps in
`store.withLocksSuspended(fn)` — the React gesture paths (drag, resize, drop)
never do either, so "the user cannot do this" holds. A preset's declarative
prop reconcile follows the same rule, but per field, not per axis:
`childOrder` and `pinned` skip under `lock.arrange` because a `move`-gated
drag writes the same `childOrder` array, and forcing a stale prop would
revert it — `arrange` itself never gates that drag; freezing drag-reordering
needs `lock.move` on the children. `container.state` skips too, for the more
direct reason that `dispatchAffordance` writes it through the same `arrange`
check. `placement.size`, node existence and `hidden` force instead, because
their only other writer is the gesture the very same lock already blocks
(`resize`, `destroy`, `hide`). `deserialize` suspends locks while it
restores a snapshot. A `HistoryController` callback that uses regular Store
setters follows their lock rules. To make an intentional exception, pass
`{ force: true }` to the operation or wrap those writes in `store.withLocksSuspended`.

`lock.destroy` on a descendant refuses an ancestor's cascade too:
`unregisterNode` checks the whole subtree first and throws naming the node
that refused (`destroyBlockedBy` is the same check). Under `rehome` only the
node itself is checked, since its children move out instead of dying. The
lock doesn't keep a node mounted: a node cannot outlive the JSX that owns it,
so removing a locked `<Panel>` from JSX still unregisters it on unmount.

### `acceptsDrops` vs. `lock.accept`

Easily confused, answer different questions. `acceptsDrops` (a React preset
prop) registers the element as a drop target at all. `lock.accept` rejects
drops that arrive at one that's already registered. Setting the wrong one
produces silence — the drop target exists but nothing lands, or vice versa.

`container.config.accepts` is the third, and only the drag reads it:
`false` refuses every drop, `{ kinds, max }` refuses by the dragged node's
`kind` or by the visible child count after the drop, and `'tear'` refuses
everything but a tab torn out of a stack below it. `lock.accept` is a
permission the store enforces, so it also stops `moveNode`, `stackNodes`,
`splitInto` and `graft` from host code; `accepts` stops only the user's drag.
A drag checks `lock.accept`, then `accepts`, then `acceptPolicy`, then the
strategy's `canAccept`. The first two only refuse, so `acceptPolicy`
returning `true` overrides only the strategy.

## Store API

`Store` exposes one map (`nodes: Map<NodeId, Node>`) and
record-replacement mutations — every change produces a fresh `Node`
reference so React's `useSyncExternalStore` invalidates correctly. Key
methods:

- `registerNode(node)` / `unregisterNode(id, { rehome? })` — cascade-destroys
  descendants depth-first. `rehome: targetId` moves the direct children to
  `targetId` first, in the same transaction, so only the node itself goes; a
  lock that refuses the move throws before anything changes, unless `force`.
  `<Zone rehome>` / `<Panel rehome>` does the same on unmount, falling back to
  the cascade when the target is gone or sits inside the node.
- `moveNode(id, newParentId, at?)` — atomic transit
  `idle → releasing → claiming → idle`. Throws `CycleError` on a move into
  the node's own descendant.
- `reorderInParent(id, at)` — held pin slots preserved.
- `setPlacement` / `patchPlacement` — membership.placement merge-patches;
  throw if the patch contains `pinned`.
- `setMeta` — node.meta merge-patch.
- `setHints` — node.hints merge-patch. Compares by value, not identity, so a
  binding that rebuilds `hints` from props each render does not report a
  change every time.
- `updateContainerConfig` — strategy config merge-patch.
- `setAllowsPinning` — container policy flag; opts out of the pin invariant.
- `setLock(id, input)` / `getLock(id)` / `isLocked(id, axis)` —
  read/write `node.lock`.
- `withLocksSuspended(fn)` — runs `fn` with every lock guard bypassed. Automatic
  prune and unsplit still respect the locks on the group and its parent.
- `setPinned(id, at?)` / `unpin(id)` / `getPinnedIndex(id)` — hold or
  release a `childOrder` index.
- `setContainerState` / `getContainerState` — persist strategy state (e.g.
  resize ratios) on the container.
- `setStrategy(id, strategyId)` — swap a container's layout strategy;
  drops the outgoing strategy's `container.state`, since it belongs to the
  strategy leaving.
- `ensureContainer(id, strategyId, config)` — give a container-less node a
  container; no-op if it already has one. Emits `container.added` when it
  does add one.
- `split(id, input)` / `unsplit(groupId)` — composite operations built on
  the primitives above. `split` wraps a node in a new strip/grid group,
  flattens new siblings into a matching-axis strip parent, or reconfigures
  a root in place, depending on the target's position; `unsplit` dissolves
  a group into its parent. See
  `docs/superpowers/specs/2026-08-19-split-operation-design.md`. `split` and
  `splitInto` take `strict: { size, minSize?, rowSize?, naturalSizes? }`, an option on the call rather
  than container config because the store holds no geometry: the caller
  passes the node's current extent, and the split throws `NoSpaceError`,
  before mutating, when the panes' floors (`hints.minSize`, raised to
  `strict.minSize`) plus gaps and padding would not fit it. With `rowSize`, the parent
  row's viewport, a split that flattens is judged by the row it leaves. Pass content-sized
  panes' current measurements in `naturalSizes`, a read-only map keyed by pane ID.
- `transact(fn, label?)` — runs `fn` as one logical change, emitting
  `transaction.begin` / `transaction.end` around it (re-entrant: only the
  outermost call emits). Bracket history pushes on that pair to get one
  undo step per composite operation. `split` and `unsplit` already run
  inside one. It commits whole or not at all; see [Transactions](#transactions).
- `showNode` / `hideNode` — lifecycle transitions. Hidden children are
  excluded from layout.
- `focusNode` / `blurAll` — single-focus invariant enforced. `focusNode` does
  nothing for a pane that is hidden or inside a hidden container.
- `raise(id)` — move a child last in its parent's `childOrder`, around pins.
  Under flow and in desktop window layers, raising writes placement `rank`
  and keeps child order. A desktop's icons keep the depths its icon layer assigns, and
  a pane floating over a desktop goes last in child order. Gated by the parent's `arrange`, and a no-op on the child already on
  top. A container whose config sets
  `raise: 'focus' | 'click'` has `focusNode` do this for the focused node's
  ancestor in it, in the same transaction. The child's own `lock.move` does
  not gate it: that lock holds a node's position, not its stacking rank. A
  child pinned in a placed parent holds its rank; in a flow parent the pin
  holds its slot and the raise still ranks it (ruled 2026-12-15).

Selectors: `getNode`, `getChildren`, `getParent`, `getAncestors`, `getRoot`,
`isContainer`, `isMember`, `canFocus`, `getContainerView`. All three
predicates answer *capability* — `canFocus(id)` is "does this node have a
focus machine", not "is it focused". For that, compare `store.focusedId`.
(`hasFocus` was the old name for `canFocus`, removed in 2.0.0.)

## Transactions

Every mutation runs in one: the open `transact`, or one of its own. A raw
`machine.send` on a registered node counts as a mutation.

- **All or nothing.** A throw undoes every write, no event is delivered, and
  the error propagates. An operation that throws *inside* a transaction, and
  is caught there, undoes only itself.
- **Inside,** code reads its own writes in truth. Published reads on a throttled
  store stay at the last publication, and `flushNow` takes effect at commit.
- **On commit,** the publisher is told, then listeners hear the events in the
  order the changes were made, then `transaction.end`, then the subscribers of
  a deferred `flushNow`. All of that happens before the outermost call returns.
- **A listener's change** is its own transaction. It commits at once, and its
  events join the end of the queue, inside a pair that is still open. So an event
  describes a change, not the current state.
- **Loops** stop after 1,000 responses with `event-loop`, as do the subscribers of a
  machine no store owns.

Some code runs inside the transaction and its writes belong to it: a strategy's
`land` and `depart`, the raise step, and controlled placement and order
callbacks. A strategy hook that throws loses its own writes and the move stands.
`renameChild` is pure, and one that throws undoes the whole split or stack.
Policies (`successorPolicy`, `navigationPolicy`, `collapsePolicy`,
`acceptPolicy`), `includeChild`, and a turn's `ease` may not change the store.

Only `src/store/write.ts` writes truth, and it keeps how to undo each write. A
write that goes around it survives a rollback, so `StoreCore`'s collections are
read-only everywhere else.

## Truth vs. published

Store-wide split, opt-in via `new Store({ throttle })`. **Truth** is
updated synchronously by every mutation — it's what `Machine.send()`
always acts on. **Published** is the projection subscribers and the React
layer actually observe; with a `throttle` policy configured it can lag
truth by up to `dwellMs`/`notifyMs`, gated by the `Publisher` (see
`src/throttle/`). With no policy, published *is* truth by object
identity — a hard requirement, not an optimization, so an unthrottled
`Store` pays no cost.

| Read                              | Sees       |
| ---------------------------------- | ---------- |
| `getNode(id)` / `nodes`            | published  |
| `focusedId` / `rootIds`            | published  |
| `getContainerView(id)`            | published  |
| `getPlacement(id)`, `isLocked(id)`, and the other settings | truth |
| anything on `store.published`      | published  |
| anything on `store.truth`          | truth      |
| `getPending(id)`                   | pending    |

`store.published` and `store.truth` are `StoreView`s, and a drop trial's outcome
is a `TruthView` too. Library code reads records only through one of them, and a
function that computes from the tree takes the view instead of the store, so one
computation cannot mix two moments. `scripts/one-store-view.grit` refuses a
record read off the store itself. Code that really compares the trees, such as
navigation, names each view at each read.

`serialize()` and `HistoryController` always read truth — a snapshot or an
undo entry is never the lagged value. `store.flushNow()` collapses
published up to truth immediately, bypassing every gate. Dwell gates
**observation, never truth**: only an FSM transition on a configured
machine starts or restarts a dwell, and only the whole record (not
individual fields) is held. Under a throttle a published record's machines
are frozen at the state they were published with, so a held record reads
its old `lifecycle.state`; `send`, `can` and `subscribe` on one still act on
the live machine in truth.

Some records publish together, once every one of their gates is open. A
container and the child its layout has just chosen over the others (a stack's
front tab, a zoomed pane) publish together if the updated container would
choose differently using the currently published children. An unpublished
child or a child still published under another parent also waits to publish
with the container. A focus handoff includes any dirty container whose update
would change whether it draws a child on either focus path over the published
children. The strategy determines the choice, including for wrappers and
pages. Neither side opens the other's dwell.

**Pending** is the third observable state: a node whose truth has moved
but whose published record hasn't caught up yet. `store.getPending(id)`
returns a `PendingPublish` snapshot of the current episode — `since`,
`touched`, `dwellMs`, `machine` (the machine that set that `dwellMs`, or
`null`), `bypass`, `coalesced` (later transactions that changed the node
during this episode), and `eligibleAt` — or `null`
when nothing is withheld, which is always the case on an un-throttled
store.
`eligibleAt` is when the gate *opens*, not when the node will publish:
`notifyMs` coalescing and stagger waves can both defer the actual flush
past it. Two paired events on `store.events` mark the episode's edges:
`throttle.pending` (`{ id, since }`, fired when the entry is created;
read its current dwell and deadline with `getPending(id)`) and
`throttle.published` (`{ id, heldMs, coalesced, forced }`). Exactly one
`throttle.published` follows each `throttle.pending` for the same id,
including a node unregistered while pending or dropped by `deserialize`.
When a listener calls `flushNow()` again, a queued edge can describe an
episode that has already ended. Read `getPending(id)` and `getNode(id)`
for the current state.

Full mechanism (dwell debounce, stagger waves, `maxWaitMs` starvation cap)
is in `docs/superpowers/specs/2026-08-03-transition-throttling-design.md`;
this section is the vocabulary, not the design.

## Layout strategies

Strategies are pure functions of `{ items, container, state, options }`
returning `LayoutResult { placements, affordances, unplaced?, overflow? }`.
`unplaced` is capacity by *count* — items the strategy declined to place at
all. `overflow` is capacity by *extent* — how far the content it did place
exceeds the container per axis, absent when it fits. A row can report one
without the other. They also
expose an optional `reduce(state, event, context)` that turns affordance
drag events into new state, and an optional `canAccept(items, options)`
that the drag controller consults before accepting a drop.

Two more optional hooks run through `ContainerHost` rather than a gesture.
`command(state, cmd, context)` answers a request with no affordance behind it
— a keyboard shortcut, a button the strategy did not draw — sent by
`host.command(cmd)` or `useContainerLayout(...).command`; its state is stored
like `reduce`'s, and refused under `lock.arrange`. `land(ctx)` is handed the
children that just arrived from another parent, at the end of the move, so a
placement it writes joins the move's undo step. It runs only while a host is
attached, including under `lock.arrange`. The arrange lock prevents storing the
state returned by the hook.

`items` are `LayoutItem`s, projected from each child by `nodeToLayoutItem`.
The whole `membership.placement` bag lands in `item.placement`, its reserved
keys typed (`size`, `span`, `share`, `fill`, `cell`) and every other key, `pinned` or
your own, beside them. `item.meta` is the node's own `node.meta`, as
`LayoutNode.meta` is. Both entry points —
`runStrategyForContainer(store, parentId, viewport, strategy, state)` and the
React `useContainerLayout` — feed strategies through that adapter. The exported
`LayoutNode` shape is a separate projection (`nodeToLayoutNode`) that no
strategy receives.

**Recursion is mount-time, not strategy-time.** A strategy lays out the
children it's handed. A nested container reaches the strategy as an ordinary
`LayoutItem`.
In a store-driven React tree, `NodeRenderer` passes the child and its rendered
descendants to the chrome handler. To lay those descendants out with the
child's strategy, the handler mounts a `Container` for that child's ID inside
the placement rect. Declarative `Zone` and `Panel` presets mount their own
strategy when configured with one. Built-in strategies work unchanged on
recursive trees.
(`split` is not among them — `store.split` is a verb over the node tree, not a
strategy.)

Built-ins:

- **`gridStrategy`** — `cols`, `rows`, `orientation`, `maxCols`, `maxRows`,
  `maxItems`, `gap`, `padding`. `maxItems` mutually exclusive with
  `maxCols`/`maxRows`. `cell: { w?, h? }` fixes the cell size in pixels instead
  of dividing the container; a fixed `w` with no `cols` fits as many columns as
  the width holds. `justify` (`'start'`, `'center'`, `'end'`, `'between'`,
  `'evenly'`) places the leftover width when the occupied columns don't span
  the container. `tracks: { cols?, rows? }` sizes each column or row by
  index, in pixels or as `{ share }` of the rest; a seam drag on a tracked axis
  writes the list back into config. `compact: 'up'` floats celled children
  up into free rows and pushes a colliding one down rather than unplacing it.
  Reads child `placement.span` and `placement.cell`.
- **`stripStrategy`** — children share one axis: `axis` ('x' or 'y'), `fill`,
  `defaultItemSize`, `gap`, `padding`, `maxItems`, and `justify` for where
  space the panes leave goes. Strip covers both axes, so
  `{ axis: 'y', fill: true }` replaces the axis-stacking strategy removed in
  0.9.0 — not today's `stackStrategy`, which is unrelated. Honors child
  `hints.minSize` as a pixel floor and `hints.maxSize` as a ceiling, plus
  `placement.size` for a fixed-px pane and `placement.share` for a
  proportional one. `step` rounds every pane to whole multiples of a number
  (tmux's character cells); the last pane with no pixel `size` takes the
  rounding remainder, so a filled row stays filled. Under
  `resizeMode: 'neighbor'`, `overshoot` says what a seam pushed past a pane's
  floor does on release: `'destroy'` destroys the pane, `'hide'` hides it with
  the row's sizes put back as the drag found them, so `showNode` restores it.
  A pane with `lock.hide` is left out of the bury, so its seam just clamps.
  A pane its content sizes and `lock.resize` holds is passed over, so the seams beside it trade across it,
  and report and bury the panes they trade between.
  `store.split(id, input)` (see Store API) builds nested strip trees —
  workspace-level splits with draggable gutters — without a dedicated
  strategy of its own.
- **`stackStrategy`** — one child visible, the rest reported in `unplaced`:
  `activeId` picks it (falling back to the first child), `headerSize` reserves
  the band your tab strip renders in, plus `padding`. The core never measures
  the strip and never draws it; `useStack(containerId)` gives you the model.
  Two keys the store reads rather than the strategy: `show: 'dropped'` writes
  `activeId` for a child that arrives by move or registration. A tab registered
  before the first microtask queued after the stack's registration runs is part
  of the initial build, including a registration in an earlier-queued microtask.
  Writing `activeId` also closes that window. The
  `fallback: 'next' | 'prev' | 'first' | 'recent'` policy rewrites the active
  tab when it is unregistered, hidden or moved out. `'recent'` reads
  `container.recentIds`, which the store keeps and no snapshot carries. A third, `tear: 'float'`, is read by the
  drag engine: a tab dropped on the stack's nearest floating ancestor floats
  there at the drop point, sized by `tearSize` or the stack's body, and a
  floating child dropped on the stack docks as a tab. See
  [Tearing a tab out](#tearing-a-tab-out). `side` puts the band on any edge,
  and `tabs: 'stacked'` makes it one `tabSize` bar per child (i3's stacked
  layout) instead of one `headerSize` strip. The strategy reports the band, and
  each stacked bar, to every child as channels (`bandX`… and `tabX`…), withheld
  children included, so a host draws tabs from the result rather than
  re-deriving the geometry. `stackBands` gives the flat rectangles. For a warped
  stack, read the projected `band*` and `tab*` channels from the layout result.
- **`zoom`** — a config key on both `strip` and `stack` naming one child that
  fills the container (a stack's header band included) while every other child
  goes to `unplaced`, placement untouched. It is config rather than
  `container.state` for the reason `activeId` is: it names which child shows,
  a preset declares it, and `configSpec` checks it.
- **`floatingStrategy(inner?)`** — wraps another strategy. Items whose
  `placement.floating` is true are placed free and corner-snapped; the rest are
  tiled by `inner`. Config: `inset`, `snapThreshold`, `defaultAnchor`,
  `handleSize`, `snapToPanes`, `snap`, and `inner`'s own config under `inner`
  (or flat beside these, the older form). Called with no argument, everything
  floats. `snap: 'fill'` replaces corner snapping with FancyZones' zones: an
  item dragged over a pane of `inner` fills it, and its state entry in `at`
  records the pane as `fill`. Its `x` / `y` stay its free position at its own
  size, which is where it goes when it leaves the pane or the pane goes away.
  Floating items are stacked by child order above the highest tiled depth.
  Items with `placement.layer: 'top'` are stacked above the other floating items.
- **`desktopStrategy(inner?)`** — windows at placement `x` / `y`, overlapping,
  stacked by `placement.rank` with ties in item order, above the icons and
  their handles. Windows with `placement.layer: 'top'` come after the rest.
  Placement `minimized` shades
  a window, or with `minimize: 'icon'` hands it to `inner` beside the items
  marked `icon`, which retain the depths assigned by `inner`. Config: `minimize`, `shadeHeight`,
  `iconWidth`, `iconHeight`, `cascade`, `drag`, `handleSize`, `clamp`, `overflowMode`, `minimizable`,
  `controls`, `controlsSide`, `resizable`, `edgeSize`, `iconFrom`, `wrap`, and the icon layer's config under
  `inner` (or flat, as with floating). Keeps no state of its own; with `drag` set it emits a
  title-band drag affordance per window that writes placement `x` / `y`, with
  `controls` a `click` affordance per listed control (`minimizable` is
  `controls: ['minimize']`), and with `resizable` edge and corner affordances that
  write `size` (and `x` / `y` from the left and top). Close writes nothing: it
  emits `node.closeRequested` for the host to answer. Zoom writes `x` / `y` /
  `size` and keeps what they replaced in placement `zoomRecord`, read back by a
  second press or a title-band drag. Placement `controls` overrides the config's
  list per window. `iconFrom` mirrors `inner`'s top-left layout into another corner rather
  than asking `inner` to place from there.
- **`pageStrategy(inner)`** — one page of children at a time, laid out by
  `inner`: virtual desktops under `mode: 'assigned'`, where a child's page is
  placement `page`, and pagination under `mode: 'flowed'`, where children fill
  a page until `inner` reports them `unplaced`. The page shown is
  `container.state.page`, changed by the `click` affordances it emits in `bar`
  or by the `page` / `next` / `prev` commands. Children on other pages are
  `unplaced`, and every child's page comes back as the `page` channel. Config:
  `mode`, `pages`, `bar`, `barSide`, and `inner`'s own config nested under
  `inner` rather than beside page's keys. An assigned pager owns placement
  `page` for its container. Nested pagers flow their children, including
  through a floating, desktop, or Warp wrapper, so arrivals keep the outer
  page assignment.
  In flowed mode, once a prefix fits and a longer prefix is refused, the
  inner strategy must refuse every longer prefix. It may refuse short
  prefixes before the first fit, as justified layout does. A packer's `sort`
  can make a longer prefix fit after a shorter one was refused, so the pager
  may stop early. Order the children directly to avoid this sort effect.
- **`shelfStrategy`**, **`columnStrategy`**, **`skylineStrategy`** — pack items
  at their own size (`natural`, else `hints.preferredSize`) into the container's
  width, in rows, masonry columns, or the lowest free spot. They grow downward;
  `container.h` only decides `overflow`. Config: `gap`, `sort` (`'height'`,
  `'width'`, `'area'` or `'max-side'`, largest first and stable on ties; the
  default `'none'` keeps the order given; a list such as `['height', 'width']`
  breaks ties on each order by the next), `rotate` (an item may be placed
  turned a quarter, rect `w`/`h` swapped, with a `rotation` channel of 90 or 0
  on every placement), `overflowMode` (`'scroll'`, the
  default, packs past `container.h` and reports `overflow`; `'unplaced'` treats
  the container as a bin and sends any item that would cross an edge to
  `unplaced`), plus `columnWidth`, `cols` (a fixed count of columns widened to
  fill the container; exclusive with `columnWidth`) and `justify` (`'start'`,
  `'center'` or `'end'` for the width fixed-width columns leave) on `column`.
  Items with no size go to `unplaced`. Sorting can change which items fit
  in a bounded bin. The result lists items in the original input order.
- **`justifiedStrategy`** — justified rows, as in Flickr or Google Photos. Each
  item keeps its aspect (`hints.aspect`, else `natural` or `preferredSize`
  width ÷ height) and every row but the last is scaled to fill the width.
  Config: `rowHeight` (the target, default 200), `gap`, `minRowHeight` and
  `maxRowHeight` (the band rows are broken to stay inside), `justifyLast`.
  Grid's cells stretch an item regardless of its aspect, and strip's cross
  axis does unless `crossAlign` says otherwise (see
  [Two rotations](#two-rotations)). Items with no aspect go to `unplaced`.

### Two rotations

A node can be rotated two different ways, and the difference is whether the
layout reserves room for it.

**`hints.turn`**, in degrees, *bears a footprint*. A strategy that honors it
reserves the rotated axis-aligned box — `|w·cosθ| + |h·sinθ|` by
`|w·sinθ| + |h·cosθ|` — so siblings flow around the turn instead of through it.
The rect a strategy places is that reserved box, and it carries `turn:
{ deg, w, h }`, the smaller box the child is drawn at, centered in the rect and
rotated about its own center. Hit-testing reads the reserved box as always,
which over-reports a turned child's corners; a drop near the corner of a tilted
card lands on the card.

**The `angle` channel** a pass such as `bow` emits is *decoration*. The layout
reserves nothing for it, because a bowed child covers the same area centered on
the same point. A host applies it to its own element, where it composes with a
turn by nesting.

`turn` is node-intrinsic, so a turned node stays turned wherever it is dragged.
Only `stripStrategy` honors it; `grid` fills its cell, `justified` scales to its
own shape, and the packers and `desktop` place a node at the size it asked for.

Strip gives every child the full cross extent unless the child declares a
shape — a `turn` or an `aspect` — and the row's `crossAlign` is something other
than the default `'stretch'`. `'center'`, `'start'` and `'end'` derive the
child's cross extent from its shape and put the slack accordingly.

Nothing moves a turn over time by itself. `store.turnTo(id, deg, { ms, ease })`
registers one and `store.tick(now)` advances it, taking the time rather than
reading a clock; `driveWithRaf(store)` is the DOM convenience that calls `tick`
from a frame loop. A turn is bracketed in `transaction.begin`/`end` labelled
`'turn'`, so history records one step rather than one per frame.

### Tearing a tab out

A strategy that places children free of any tiling says so with an optional
`float` hook: `keys`, the placement keys it writes, and a pure
`place({ id, at, state, options })` returning `{ placement, state? }` for a
child set down at `at`, and an optional pure `release({ id, state })` returning
the state once that child docks out. `floatingStrategy` writes `floating: true` and keeps the
corner in its state's `at`; `desktopStrategy` writes placement `x` / `y`.

`floatNode(store, strategy, id, parentId, { at, size? })` applies it: it
validates, then in one transaction writes `size` to `hints.preferredSize`
(keeping the size it replaced in placement `sizeRecord`), patches the
placement, sets the state, and calls `moveNode`. `dockNode` is the reverse —
`moveNode` into a stack, clear the old parent's `keys`, give back the replaced
size if `preferredSize` still holds the one written, and `release` the child
from the old parent's state. A hosted strategy's successful `depart` handles
structural departure. `release` handles in-place docks and moves where that
strategy's hosted `depart` did not run successfully. Either command throws,
and changes nothing, when emptying
the pane's old parent would dissolve the container it is headed for.

Supply `size` for an ordinary tab that has no usable fixed, preferred, or
measured size. Use the stack body's dimensions to keep the same extent as a
dragged tear.

A `placement.size` belongs to the pane unless the hook wrote it. When `place`
returns a `size` and `keys` lists it, `sizeRecord` keeps that size
(`strategyPlacementSize`) and the one it replaced (`priorPlacementSize`), so
leaving the container takes back the first and restores the second. A size the
hook did not write stays, even when `keys` lists `size`.

`sizeRecord` is reserved for float records: a finite `wrote` size with a
`prior` size or `null`, either of the two fixed sizes above, or both. A caller's existing value with another shape survives
floating and docking. Windease uses the reserved `__windeaseFloatSizeRecord`
key to track the size it replaced in that case.

The drag engine calls both for a stack with `tear: 'float'`. While a tab from
such a stack hovers the stack's nearest ancestor with a `float` hook, the hover
is `{ targetId, accepted, tear: true }` — no intent, no index, no live preview —
and a drop floats it with its corner at the cursor. The engine uses the
target's `contentPoint()` when supplied. Otherwise it maps the cursor through
the unclipped `frame()` and `scale()`, using `bounds()` as the frame when no
frame callback is registered. The destination layout uses `layoutExtent()`
when supplied, or the frame's extent in layout units. Without `tearSize`, the
engine uses the drawn tab body when available, or lays out the stack at its
registered layout extent or frame size to measure the body. A tear is refused
under the target's `lock.arrange`, and into a parent
whose child order the host controls.

## React layer

```tsx
<Provider store={store}>
  <StrategyRegistryProvider strategies={{ grid: gridStrategy, strip: stripStrategy }}>
    <Container
      parentId={asNodeId('z')}
      chrome={{ panel: panelHandler, zone: zoneHandler }}
      viewport={{ w: 720, h: 480 }}
    />
  </StrategyRegistryProvider>
</Provider>
```

`chrome` is either a `Record<string, ChromeHandler>` keyed by
`node.kind`, or a single `(args) => ReactNode` function. Handlers
receive `{ node, children }`. A recursive panel mounts
`<Container parentId={node.id} chrome={chrome} />` inside its own
template at the position it wants the tray to live.

For the convention `kind` values `'panel'` and `'zone'` (which also covers
`'group'` — pass `<Zone kind="group">`) the React layer ships preset chrome
components — `<Panel>`, `<Zone>` — that supply default styling. They're
plain wrappers; pass `className`/`style` to override, or write your own
from scratch.

Hooks: `useNode(id)`, `useNodeSelector(id, select)`, `useChildren(parentId)`,
`useFocusedNode()`, `useRootNodes()`, `useContainerLayout(parentId, ref, viewport?)`.

DnD scaffolding: `<DragProvider>`, `useDragHandle(id)`, `<DragHandle>`,
`useDropTarget(id, ref, { acceptPolicy })`, `useDragState()`. Drop targets register
element rects; the controller's innermost-wins hit-test runs on pointermove
(of overlapping targets at one depth, the one painted on top wins)
and calls `store.moveNode` on drop. The controller honors `lock.accept`
(target), `lock.dragOut` (source's parent), `lock.move` (source), the
target's `config.accepts`, and the destination strategy's `canAccept`, and
refuses a stack or split onto a child whose parent has `lock.arrange`. Each is
checked on hover and again on drop, against the store as it stands then.

`container.config.reorder` makes a container's children drag sources without a
`<DragHandle>` in their chrome. It lives in the parent's config, not on each
child, because it says how that container's children behave — the way `raise`
does — and the React layer reads it where it renders the child's wrapper: the
positioned box in `<Container>`, the preset shell for `<Zone>` / `<Panel>`.
`true` makes the whole wrapper a source; `'handle'` only an element inside it
marked `data-windease-handle`. Presses on an affordance, a text field or a
nested `DragHandle` are exempt, and without a `<DragProvider>` the key is
inert. The core never reads it. A drag from either this or a `DragHandle`
begins only after the press travels `<DragProvider dragThreshold>` pixels
(default 4), so a click stays a click. Both claim touches with
`touch-action: none`, since a finger that moves is otherwise a page scroll that
cancels the drag: a `DragHandle` and a `reorder: true` wrapper set it inline,
and under `'handle'` the shipped stylesheet sets it on the marked grip only.
Browsers ignore `touch-action` on an element with no box, so the press decides
once, at touch start: if the `none` it finds is on an inline or
`display: contents` grip, it cancels that touch's moves through a non-passive
`touchmove` listener on the grip (under `'handle'`, on the pane's wrapper).
`touchScroll` (a `DragHandle` prop, a container config key beside `reorder`)
turns it off: `true` leaves every touch to the page, and `'hold'` lets a swipe
scroll and starts a touch drag after a press held still.

Pass `affordances` to `<Container>`, `<Zone>` or a `<Panel>` promoted to a
container to render the strategy's interactive gutters; all three share one
renderer, so a seam is the same element with the same keyboard contract
whichever path built the tree. `affordanceHitPad` (default 4) widens the
pointer-hit area beyond the visual rect. Affordances are suppressed — not
rendered, dispatch refused — when the container has `lock.arrange`, or when
any pane the affordance would resize has `lock.resize`.

A gesture that moves a seam writes `placement.size` to the store. Registering
a *placement control* for a child makes that child controlled instead: the
gesture hands the bag it would have written to the host and the store is left
untouched, the same shape as controlled `childOrder`. `<Panel onPlacementChange>`
is the React surface; `ContainerHost.registerPlacementControl(id, commit)` is
the one underneath. Controlled and uncontrolled children mix in one container.
This matters because a declared `placement` prop is re-forced on every render:
without a control, a drag is reverted on the next one.

`<Panel>` accepts `lock`, `pinned` and `hints` props, reconciled like `meta` /
`placement`. A pane whose `hints.sizing` asks to be measured is wrapped in a
measurement box by whichever of `<Container>` / `<Zone>` / `<Panel>` renders
it, against the *parent's* layout scope — a nested container measures against
what sizes it, not against itself. `<Zone>` accepts `lock` and `pinned` too;
`pinned` holds a slot for a zone with a parent and does nothing on a root. The
generic `placement` prop throws if given a `pinned` key on either preset; use
the dedicated prop.

## Workspace

A **workspace** is a set of roots the host arranges itself, plus the seams
declared between them. It is not a node and not a container: its roots stay
roots, `store.rootIds` is unchanged, and nothing about it is stored except the
size a seam drag writes.

That size is `hints.size: { w?, h? }` on the root. A root has no `membership`,
so it has no `placement.size`; `hints.size` is the same statement for a node
nobody tiles, and `arrangeWorkspace` is its only reader. No strategy honors it.

`arrangeWorkspace` is pure over `{ store, roots, seams, rects, zoom }`, where
`rects` is the host's measurement of each root. It returns, per root, a state —
`placed`, `hidden` (the root's own lifecycle), `zoomed`, or `withheld` (shown,
but out of view under another's zoom) — and the seams as `Affordance`s, so the
handle, its keys and its hide and reveal gestures are the ones a strip's seam
has. `<Workspace>` / `<WorkspaceRoot>` are the DOM adapter: they measure, and
apply the state and size to each root's box.

`zoom` is an input, not state, for the reason `view` is: it is a fact about the
screen, and no snapshot carries it.

## View

A container's **view** is `{ x, y, scale }`: where its laid-out box is drawn and
at what zoom. It is a presentation transform, like scroll — placements stay in
layout pixels and no strategy sees it. It lives on `ContainerHost` (`setView`,
`layout().view`), not in `container.state`: that state is the strategy's, which
`setStrategy` drops and `reduce` replaces, and a fitted view is a fact about the
screen rather than the document, so no snapshot carries it.

Two units meet at every pointer path. The pointer reports **screen pixels**;
strategies and `placement` take **layout pixels**; one screen pixel is
`1 / scale` layout pixels, with nested scales multiplied. Anything that turns a
pointer into a layout value divides — affordance drags, the drop preview's
cursor, published focus geometry. Anything that compares a pointer with a
measured rect does not, because `getBoundingClientRect` is already in screen
pixels — drop hit-tests and insertion indexes. `ResizeObserver` reports layout
pixels, so a nested container's viewport and a content-sized pane's measurement
are unaffected by a scale above them.

`fit` on `<Container>` / `<Zone>` derives the view from a designed `viewport` and
the measured frame, through the pure `fitView`.

## Events

```ts
node.registered                  | node.unregistered
node.transitioned (lifecycle/transit/focus)
node.moved                       | node.reordered
node.placementChanged (batched) | node.metaChanged (batched)
node.lockChanged                 | node.pinnedChanged
node.activityChanged
node.cascadeDestroyed            | node.closeRequested
container.configChanged          | container.allowsPinningChanged
container.autoPruneChanged       | container.autoUnsplitChanged
container.stateChanged           | container.strategyChanged
container.added                  | seam.resized
focus.successor
transaction.begin                | transaction.end
throttle.pending                 | throttle.published
```

One bus on the store (`store.events`); DnD events fire from the controller.
`node.pinnedChanged` reports pinning and unpinning, with the slot taken or
given up. A pinned child whose slot shifts is a `node.reordered`, like any other.

`seam.resized` reports a finished resize gesture, by pointer or keyboard: the panes
it `resized`, and those it only `held` where they were drawn. A canceled drag
puts its sizes back and is silent, and so is a drag that ends by hiding a pane. One cut
short that keeps the sizes it reached is reported, as when a lock taken mid-drag forbids
putting them back. Each
resize key is reported as it comes up, so when Enter then hides a pane and puts the
sizes back, a second report names the panes whose sizes Enter restored. A controlled pane
that accepts its size after completion is reported when its answer reaches the store.

`node.closeRequested` is a request rather than a report: `requestClose(store, id)`
emits it and changes nothing, and the listener decides what closing means.

## Snapshot

`serialize(store)` produces a v6 snapshot. `deserialize(snap)` accepts v2
through v6, migrating older shapes on read, and returns a fresh `Store`.
Transit state is not
serialized; hydrate always initializes to `'idle'`. Hydrate validates
bidirectional parent-child links, multi-focus, cycles.

## Errors

Class hierarchy under `WindeaseError`:

- `NodeNotFoundError` (`code: 'unknown-node'`)
- `DuplicateNodeError` (`'duplicate-id'`)
- `CapabilityMissingError` (`'capability-missing'`)
- `CycleError` (`'cycle-detected'`)
- `StrategyRejectionError` (`'strategy-rejected'`)
- `LockedError` (`'locked'`)
- `PinIndexError` (`'pin-index-out-of-range'`)
- `NoSpaceError` (`'no-space'`) — a `strict` split whose panes would not fit
  their floors
- `InvariantViolationError` (free-form `code` + `context`)

Catch on `instanceof` or `.code`, not message text.

## Policies

A policy is a decision the library makes that a consumer can replace: return a
value to choose it, `null` or `false` to refuse, `undefined` to defer to the
built-in. One that throws or answers unusably is traced and read as
`undefined`. One that tries to change the store is refused with
`policy-mutation`, logged, and read as `undefined` too.
`acceptPolicy` refuses with `false`. It treats `null` as an unusable answer.

| Policy | Set on | Read by |
| --- | --- | --- |
| `successorPolicy` | `StoreOptions` | `Store.succeedFocus` |
| `navigationPolicy` | `StoreOptions` | `resolveNavigation` |
| `collapsePolicy` | `StoreOptions` | `resolveCollapse` |
| `acceptPolicy` | a drop target | `DragEngine.checkAccept` |

`resolveCollapse(view, { id, drag? })` is the one place the collapse question
is answered. Layout (`childToLayoutItem`), the drag engine's hit-test and
`navigableLeaves` all ask it, so the three cannot disagree about whether a
container is shut. The store holds no drag state, so `drag` is an input: the
drag engine builds one per drag (`DragEngine.collapseDrag()`), and a host hands
it to `ContainerHost.setDrag`.

## Tracing

`trace(category, message, data?)`. Categories: `dnd`, `history`, `layout`,
`store`, `throttle`, `workspace`, `container`. Enable per-category via
`WINDEASE_TRACE=dnd,history npm test` or `configureTrace('*')`.

## CSS surface

`windease/styles.css` ships the structural rules consumers depend on:

- `.windease-zone` — relative + clipping + fills parent.
- `.windease-window` — placement from `--w-x/y/w/h` custom props +
  `container-type: size` for `@container windease-window (…)` queries.
- `.windease-insertion-line` — `background: currentColor` default.

`Container` uses inline absolute positioning; consumer chrome supplies
the rest of the visual styling.

## History

`HistoryController<T>` is a snapshot stack with transactions. Push snapshots
of mutations you want to track. Pass a synchronous restore callback to
`undo` or `redo`, for example `history.undo((snapshot) => deserialize(store, snapshot))`.
Load any assets before calling undo or redo. History suppresses pushes made
during the callback. If a deferred subscriber pushes snapshots after it
returns, pass `equals(current, next)` so a restore's equivalent snapshot
preserves redo. Container state (resize ratios, split trees) is
captured by `serialize` but conventionally excluded from the history path
— resize gestures shouldn't pollute the undo timeline.
