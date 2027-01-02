# windease

Browser-based window manager. One package, three entry points: a
framework-agnostic core (`windease`), React bindings (`windease/react`), and a
corpus of layouts lifted from real software (`windease/nuts`).

```sh
npm install windease
```

React bindings peer-depend on `react@^19` (declared optional — install only
if you import from `windease/react`).

> **Playground:** every strategy and DnD path lives in the Ladle playground
> at <https://orochi235.github.io/windease/>.
>
> **API reference:** TypeDoc-generated reference at
> <https://orochi235.github.io/windease/api/>.

See [`docs/concepts.md`](docs/concepts.md) for the canonical vocabulary
(the capability model, which of the four state buckets owns what, how
`node.lock` restricts operations, and how reserved keys like `pinned` /
`size` interact with layout and DnD).

- **Node + capabilities, not classes.** Every node carries `lifecycle` and
  optionally `container` / `membership` / `focus`, all built by one
  constructor, `createNode`. The core enforces only structural invariants (no
  cycles, single focus, bidirectional links). `Panel` / `Zone` are convention
  names with shipped React presets, not built-in types; `Group` is the same
  shape reached via `createNode({ container, parentId })` and
  `<Zone parentId kind="group">`, not a separate preset.
- **Recursive containers** — any node with a `container` capability hosts
  children, and a child may itself be a container. "Tray inside a window"
  is just a panel whose `container` is set.
- **Universal lifecycle.** Every node carries an FSM
  (`mounted → visible ↔ hidden → destroyed`). A node with a parent also carries
  `transit` (atomic moves) — a nested zone as much as a leaf. `focus`
  (single-focus invariant) is opt-in per node via `createNode({ focus: true })`,
  which is what `<Panel>` passes and `<Zone>` does not.
- **Record replacement.** Every store mutation produces a fresh `Node`
  reference; React's `useSyncExternalStore` invalidates correctly by
  default.
- **JSON-safe snapshots** via `serialize(store)` / `deserialize(snap)`.
- **Layout strategies** are pure functions. The built-ins: `stripStrategy`
  (children share one axis, with capacity handling), `gridStrategy`,
  `stackStrategy` (one child visible, you draw the tab strip),
  `floatingStrategy(inner?)`, which wraps another strategy so items marked
  `floating` sit free over what it tiles, `desktopStrategy(inner?)` for
  overlapping, stacked, minimizable windows over an icon layer, `repelStrategy` for items
  that ask for a spot and are pushed apart when they collide, three packers — `shelfStrategy`,
  `columnStrategy`, `skylineStrategy` — for boxes of fixed, varied sizes, `justifiedStrategy`
  for photo-gallery rows that keep each item's aspect, and `pageStrategy(inner)`, which shows
  one page of children at a time: virtual desktops, or pagination. Strategies work unchanged on
  recursive trees via the `LayoutNode` adapter. `store.split(id, input)` builds
  nested `stripStrategy` trees without a dedicated strategy of its own.

## Quick start

```bash
npm install windease
```

```tsx
import { gridStrategy } from 'windease';
import {
  Provider,
  StrategyRegistryProvider,
  Zone,
  Panel,
} from 'windease/react';

export function App() {
  return (
    <Provider>
      <StrategyRegistryProvider strategies={{ grid: gridStrategy }}>
        <Zone
          id="root"
          strategyId="grid"
          config={{ cols: 2 }}
          viewport={{ w: 720, h: 480 }}
        >
          <Panel id="a" meta={{ title: 'A' }} />
          <Panel id="b" meta={{ title: 'B' }} order={10} />
        </Zone>
      </StrategyRegistryProvider>
    </Provider>
  );
}
```

`<Panel>` / `<Zone>` register themselves with the underlying store on mount
and unregister on unmount. JSX is the source of truth for the shape of the
tree.

Import the baseline stylesheet once at the top of your app:

```ts
import 'windease/styles.css';
```

It supplies the structural rule `.windease-zone` and the insertion-line affordance default. All visual styling is yours.

### Imperative API (advanced / dynamic trees)

For server-loaded layouts, programmatically generated nodes, or anything
that can't be expressed as static JSX, use the store directly:

```tsx
import { asNodeId, createNode, Store, stripStrategy } from 'windease';
import { Container, Provider, StrategyRegistryProvider } from 'windease/react';

const root = asNodeId('root');
const pane = asNodeId('p1');
const store = new Store();
store.registerNode(createNode({ id: root, container: { strategyId: 'strip', config: {} } }));
store.registerNode(createNode({ id: pane, parentId: root, focus: true }));
store.showNode(root);
store.showNode(pane);

<Provider store={store}>
  <StrategyRegistryProvider strategies={{ strip: stripStrategy }}>
    <Container
      parentId={root}
      viewport={{ w: 720, h: 480 }}
      chrome={({ node }) => <div>Pane {node.id}</div>}
    />
  </StrategyRegistryProvider>
</Provider>
```

Imperative and declarative nodes coexist under the same parent. JSX-owned
ids reconcile their props on every render; imperative ids retain whatever
the caller set. See `docs/concepts.md` for the ownership model.

## State machines

Every node carries up to three FSMs, all defined in `src/machines/` and run
through a tiny `Machine<State, Event>` runtime in `src/fsm.ts`. Snapshots
serialize the current state name; deserialize rebuilds a fresh machine
in that state.

**Lifecycle** (every node). Drives `node.lifecycle.state`. `show` / `hide`
are idempotent on their target state; `destroy` is terminal.

```mermaid
stateDiagram-v2
    [*] --> mounted
    mounted --> visible: show
    mounted --> destroyed: destroy
    visible --> hidden: hide
    hidden --> visible: show
    visible --> destroyed: destroy
    hidden --> destroyed: destroy
    destroyed --> [*]
```

**Transit** (parented nodes during `moveNode`). Provides an atomic
release-then-claim envelope around reparenting so transition listeners
can stage CSS/animation around the move. `settle` returns to `idle`.

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> claiming: beginClaim
    idle --> releasing: beginRelease
    claiming --> idle: settle
    releasing --> claiming: beginClaim
    releasing --> idle: settle
```

**Focus** (nodes that opt into the focus capability). Enforces the
single-focus invariant per store: focusing one node automatically blurs
the previous focus holder.

```mermaid
stateDiagram-v2
    [*] --> blurred
    blurred --> focused: focus
    focused --> blurred: blur
```

## Replacing the built-in rules

Some of the library's decisions are replaceable policies, and share one
contract: return a value to choose it, `null` or `false` to refuse
deliberately, `undefined` to defer to the built-in. A policy that throws, or
answers with something the library cannot use, is traced and treated as
`undefined` — a bad policy degrades to the built-in rather than breaking the
gesture.

- [`new Store({ successorPolicy })`](#moving-a-pane-without-a-pointer) — who
  takes focus when the focused pane is destroyed or hidden.
- [`new Store({ navigationPolicy })`](#moving-a-pane-without-a-pointer) — how
  a direction or intent resolves to a pane.
- [`<Container acceptPolicy>`](#drag-and-drop) — whether a container takes a
  drop. The same prop is on `<Zone>` and `<Panel>`.
- [`new Store({ collapsePolicy })`](#collapsing-a-container-that-empties) —
  what a container does with its room once it has nothing to show.

[`<Container edgeScroll>`](#telling-windease-where-the-scroll-got-to) is
adjacent but not a policy: a tuning bag for the auto-scroll ramp, with nothing
to refuse and nothing to defer to.

## Who owns child order

`<Zone>`, `<Panel>`, and a `<Container>` with JSX children reconcile their
children's order from JSX child order on every render.
That is what you want when the declared order *is* the truth, and wrong when
the user rearranges things — a drop is reverted by the host's next render.

Pass `preserveStoreOrder` to make declared order *initial* rather than
authoritative:

```tsx
import { preserveStoreOrder } from 'windease/react';

<Zone id={zoneId} hints={{ render: 'flow' }} sort={preserveStoreOrder} style={{ display: 'flex' }}>
  {workspaces.map((w) => (
    <Panel key={w.id} id={w.id} />
  ))}
</Zone>
```

`<Container>` with JSX children takes the same `sort` prop. Flow Zones and those
Containers reflect store order through CSS `order`, which requires flex or
grid layout. For block flow, render the panes with `useChildren(zoneId)`.

The host still decides which children exist; the store decides how they are
arranged. A flow preset that still takes its order from JSX leaves sibling
`Shift`-arrow rearrangement inactive. Reconcile short-circuits when the store
owns the order, so no `setChildOrder` runs — you do not
need an `arrange` lock, and you do not need to echo `node.reordered` back into
your own state to keep the two in sync.

A custom `ChildSort` receives the observed unpinned JSX children with their
optional `order` hints, along with the full current store order, including pinned
and imperative children. Reconciliation fills the unpinned slots in the order
the callback returns, then fills any remaining slots with omitted unpinned
children in store order. Pinned children keep their slots.

### When the host owns order outright

`preserveStoreOrder` keeps a drop without telling you about it. If your own
store is the authority — an app that already persists a workspace list and its
order — pass `onChildOrderChange` instead. A drop then calls you with the order
it *would* have produced and writes nothing:

```tsx
<Container
  parentId={zoneId}
  chrome={chrome}
  onChildOrderChange={(next, { movedId, clearsCell }) => {
    myStore.setWorkspaceOrder(next); // your state, your persistence
    if (clearsCell) myStore.clearWorkspaceCell(movedId);
  }}
/>
```

Commit the order and any grid cell change, then re-render. `clearsCell` asks
you to remove `placement.cell` so the pane follows the new order.
`change.cell` is a grid cell to write instead: the one a cell drop chose, or one
the destination strategy's `land` hook assigned.
Two things to know:

- **A host order callback takes the place of the store write.** The controlled
  source and settled destination of a cross-parent drop each get their own call. Moving the record — including into an uncontrolled
  zone — is yours. For a cross-parent drop, the callback's `toOrder` contains
  the settled destination order. To replay the move through the Store, use
  `store.moveNode(movedId, toParentId, insertIndex)` with the callback's
  pre-departure index. If a destination's `land` hook redirects the pane,
  the callback names the settled parent and the pane's index in its settled
  order. The requested parent's owner receives its own order if that order
  changed. If the source and settled destination are uncontrolled and the
  requested parent's order is unchanged, the Store applies the move. A redirect
  back to the source is a reorder. Controlled or not, the settled parent is asked
  about the drop too: its visibility, `lock.accept`, `accepts`, `acceptPolicy` and
  strategy each can refuse it.
- A gesture refuses automatic pruning or unsplitting when it would dissolve
  the destination of a transfer controlled at either end or rewrite a controlled ancestor outside the
  destination's order callback. A drop also refuses a landing that changes a
  controlled order without a corresponding callback, or removes the pane from
  a controlled transfer. A redirect into a controlled parent requires control
  at one of the original endpoints.
- **Only library-mediated gestures are intercepted.** `store.reorderInParent`
  and `store.moveNode` called directly still commit; that is you acting on your
  own store, not a user gesture to approve.

## Moving several panes at once

`store.moveNodes(ids, toParentId, at?)` moves a set of nodes into one parent as
a single operation — a multi-select, a "send these to the dock" command,
anything with more than one pane in hand.

```ts
store.moveNodes(selection, dockId, 0);
```

A `moveNode` loop is not the same thing, and the differences only surface on
trees that already carry pins, locks or `autoUnsplit`:

- **One insertion point.** `at` is resolved once and the set lands as a run in
  source order for a single source and caller order for mixed sources. A loop
  passing the same `at` inserts each node ahead of the
  last and reverses the run; incrementing `at` by hand breaks as soon as the
  destination holds a pin.
- **Nothing moves until everything validates.** Every `move`, `accept` and
  `dragOut` lock is checked before the first mutation. A loop that meets a
  locked node halfway leaves the earlier nodes moved, unless it runs inside
  `store.transact`, which undoes them.
- **The source settles once, at the end.** An `autoUnsplit` container is judged
  on the state after the whole batch, so it cannot dissolve out from under the
  rest of the run.
- **One undo step.** The batch is bracketed in a `transaction.begin` /
  `transaction.end` pair labeled `moveNodes`, and notifies once.

Repeated ids are dropped, and a node whose ancestor is also in the set is
dropped with it — moving the ancestor takes it along. A node already under
`toParentId` is repositioned into the run and reports `node.reordered` rather
than `node.moved`. Everything else emits per node exactly as `moveNode` does,
and `placement` carries across the move.

## Sizing a pane to its contents

Declare it per axis and the library measures for you:

```tsx
store.registerNode(
  createNode({ kind: 'palette', id, parentId: dockId, hints: { sizing: { h: 'content' } } }),
);
```

The presets take the same thing as a prop — `<Panel hints={{ sizing: { h: 'content' } }} />`
— reconciled on change like `meta`.

`<Container>` and the presets wrap a content-sized pane's children in an
auto-height div and observe it, so the measurement is of the content rather than of the extent the
layout just wrote — measuring the positioned wrapper would measure the library's
own output and never settle. Give that div's contents a real intrinsic height:
a child stretched with `height: 100%` reports the pane, not the content.

A measurement is a stated size like any other. It scales under pressure, it is
capped by `hints.maxSize`, and it loses to `placement.size` — so **dragging a
gutter pins the pane** and it stops tracking its contents. Clear the size to
resume:

```tsx
store.patchPlacement(id, { size: { h: undefined } });
```

Unlike a size you write, a measurement *is* floored at `hints.minSize`: the
exemption that makes the collapse pattern below work exists for deliberate
intent, and a measurement states none.

Without React, report measurements yourself — `hints.sizing` is honored by the
strategy either way:

```ts
host.setNaturalSize(id, { w, h }); // or host.observeNatural(id, el)
```

A pane sized by its content's width passes `{ width: 'max-content' }` as
`observeNatural`'s fourth argument. `el` then keeps the width layout gives it,
so its text wraps under a `maxSize` cap or a gutter drag, and the host reads the
unwrapped width by laying `el` out at `max-content` for a moment, again whenever
its content changes.

### Sizing a grid to its rows

`hints.sizing` sizes a pane to what is inside it. A host that instead wants the
*grid itself* to be as tall as the rows it produced needs the row count, and a
grid derives its columns, rows and cell assignments from its items and config.
`gridTiling` reports the column and row counts:

```ts
const { cols, rows } = gridTiling(items, config);
const height = rows * MY_ROW_HEIGHT + gap * Math.max(0, rows - 1);
```

Pass the layout's viewport as the third argument when using
`orientation: 'fit'`, or when a fixed `cell.w` determines the column count
without explicit `cols`. Without a viewport those configurations use
auto-balancing. The helper calculates the tiling without laying out the panes.
With `orientation: 'fit'`, the viewport height also affects the column count.
If you set the viewport height from the measured row count, pass the returned
`cols` in the layout config to preserve the measured tiling. You can also use an
orientation that ignores height. A fixed `cell.w` computes columns from width
alone, so changing the height does not require holding `cols`.

Empty `items` returns `0 x 0` and the height comes out zero.

Grid reports counts and not an extent because it has no opinion about how tall
a row should be — pick that yourself, usually from `cols` and the width you
already know. A config `layout` would reject is rejected here too, rather than
answered with a tiling nothing will render.

## Collapsing a pane

There is no collapse state. A collapsed pane is a sized pane: write
`placement.size` down to your header extent, and write it back to expand.

```tsx
const HEADER = 32;

const collapse = (id: NodeId) =>
  store.transact(() => {
    const h = (store.getNode(id)?.membership?.placement?.size as { h?: number })?.h;
    store.setMeta(id, { expandedH: h });
    store.patchPlacement(id, { size: { h: HEADER } });
  }, 'collapse');

const expand = (id: NodeId) =>
  store.transact(() => {
    const h = store.getNode(id)?.meta?.expandedH as number | undefined;
    store.patchPlacement(id, { size: { h } });
    store.setMeta(id, { expandedH: undefined });
  }, 'expand');
```

`transact` makes each one a single undo step, and `meta` round-trips through
`serialize`, so a collapsed layout survives save and reload.

`hints.minSize` does not block this. It floors a pane that states no size of
its own, and it still stops a gutter drag from crossing it — but a size you
write is taken as intent and rendered as written. So a palette can declare a
120px minimum for its expanded state and still collapse to a 32px header.

Two things the pattern owes its users: keep the collapsed pane's accessible
name, and keep its expand control reachable from the keyboard in whatever
still renders. A pane that can be collapsed and not reopened without a mouse
is worse than one that never collapsed.

## Unsplitting a group left with one pane

A group that started with two panes and lost one is a wrapper around nothing:
one child, one extra layout level, one extra level of nesting in every
snapshot. `store.setAutoUnsplit(groupId, true)` unsplits it when that
happens — the survivor is lifted into the grandparent at the group's index,
inheriting the group's placement and pinned position, and the group is
destroyed.

```ts
store.setAutoUnsplit(groupId, true);
store.unregisterNode(paneA); // paneB takes the group's place; the group is gone
```

`createNode({ container: { strategyId, config, autoUnsplit: true } })` sets it at
registration, as a preset's `autoUnsplit: true` does.

Opt-in per container, because a zone you created on purpose has to survive
being emptied — the trigger cannot live in `unregisterNode` itself. It fires
only on the transition, not on any container that happens to hold one child,
so you can still build a group up a pane at a time. A root never unsplits:
there is no grandparent to lift into. And a `destroy` or `dragOut` lock on the
group, or `arrange` on its parent, quietly leaves the tree alone rather than
failing the removal that triggered it.

It does not cascade, and does not need to: lifting the survivor swaps it for
the group in the grandparent, so the grandparent's child count is unchanged.

Store operations commit atomically. A rollback discards the changes and their
notifications. Event listeners, machine subscribers and entry callbacks run
after the outermost operation commits and before that call returns, in the
order the changes were made. A
listener may change the store, including its structure. That change commits at
once, and its events follow the ones already waiting. An event therefore
describes a change, not the current state; read the store for that.

Call `transact` and `withLocksSuspended` with synchronous callbacks. Their
types reject promises, and the runtime throws `async-store-callback` if a
callback returns a thenable. Await confirmation or data before entering either
operation, then apply the resulting edits in the callback.

Removals are now bracketed in a transaction so the unsplit is one undo step
with the removal that caused it. If you bracket history on `transaction.begin`
/ `transaction.end`, every `unregisterNode` emits that pair, unsplit or not.

## Removing a container that empties

`autoPrune` is the same idea one child further down: a container a removal
leaves with no children at all is destroyed, as Golden Layout removes a stack
whose last tab is dragged out. Its parent has then lost a child, so an
`autoUnsplit` parent left with one collapses in the same transaction.

```ts
store.setAutoPrune(stackId, true); // or createNode({ container: { …, autoPrune: true } })
store.moveNode(lastTab, otherStack); // the emptied stack is gone
```

The guards match `autoUnsplit`'s: opt-in per container, judged only on a
removal (a container registered empty stays), never a root, and a `destroy`
lock leaves it in place without failing the move. To keep an emptied container
and give back its room instead, use `collapsePolicy`, below.

## Collapsing a container that empties

A sidebar whose last pane was dragged out is an empty box still holding its
share of the row. `collapsePolicy` on the store says what it does with that
room.

```ts
import { collapse, Store } from 'windease';

const shut = collapse({ dragTo: 240 });

const store = new Store({
  collapsePolicy: (input) => (input.id === sidebarId ? shut(input) : undefined),
});
```

The policy is asked about a child each time its parent is laid out, and only
about a child that is a container with nothing to lay out: no children, or
every child hidden. It returns `{ extent }` to hold the container at that many
main-axis pixels, `null` to leave it as it is, or `undefined` to defer to the
built-in, which leaves it as it is too. Use `input.parentId` for rules tied to
a parent. During previews and strict splits it identifies the proposed parent
before the Store has moved the pane. Read node records through
`input.getNode(id)` to use the same record view as the emptiness check.

The two built-ins are policies themselves:

| Policy | An empty container |
| --- | --- |
| `stay` | keeps its extent, as with no policy |
| `collapse()` | takes no room at all |
| `collapse({ to: 24 })` | becomes a 24px rail |
| `collapse({ dragTo: 240 })` | takes no room, and opens to 240px for as long as a drag it would accept is in flight |

`dragTo` is how a pane gets back into a container that shut to nothing, which
has no box to drop on. "Would accept" is the drag's own answer: the locks,
`config.accepts`, `acceptPolicy` and `strategy.canAccept`, in that order.

Handed to the store as it is, `collapse()` answers for every container, so a
main column that empties shuts as well. Wrap it, as above, to name the ones it
applies to.

Nothing is stored. The container's `placement.size` stays where it was, the
policy's answer outranks it while the container is empty, and it takes over
again when a pane arrives. So a sidebar dragged to 300px and then emptied
reopens at 300px. Keeping that width across a reload is `serialize`'s job, as
for any other placement.

A collapsed container has no seam on either side, since a drag there would
store a size nothing reads. At no extent it is out of the row altogether: no
gap is held for it, a drag passes over it, and keyboard navigation skips it.
Its placed rect carries `collapsed: true`, and the React layer clips the child
to that rect so borders and padding drawn for a full pane cannot show past it.

`stripStrategy` honors the answer, which covers every tree `store.split`
builds, and so does `gridStrategy`. A grid has no main axis, so the extent goes
to whichever tracks the container holds alone: a column or row in which every
child is collapsed is held at that extent, split across the tracks a spanning
child covers, and the other tracks share the room. A collapsed child that
shares both its column and its row with an open one keeps its cell, since there
is no track to give back. A held track has no seam of its own. An open pixel
track before it keeps its seam if the drag can resize that open track and shift
the rail at its held extent. Share tracks beside a held track have no seam
at that boundary, and the grid suppresses span seams on the held axis. The
other strategies ignore the answer. A root is never asked about: no parent lays it out.

Layout runs again when the store changes or a drag starts or ends, so a policy
has to decide from its input. One that reads a toggle kept elsewhere will not
be asked again when the toggle flips; for a sidebar the user opens and shuts by
hand, use [Collapsing a pane](#collapsing-a-pane).

Headless, the drag is an input like any other: `host.setDrag({ ids, accepts })`
on a `ContainerHost`, or the `drag` argument of `runStrategyForContainer`.

## When panes leave room

Panes held at a `hints.maxSize` cap, or sized by `preferredSize` under
`fill: false`, can leave part of a strip empty — three browser tabs at their
225px cap, say. `justify` on the zone's config says where that space goes:

```tsx
<Zone id={tabsId} strategyId="strip" config={{ axis: 'x', fill: true, justify: 'center' }} />
```

`'start'` (default) packs the panes at the leading edge. `'center'` and `'end'`
move the whole row. `'between'` widens the gaps, leaving a lone pane at the
start. It does nothing when the panes fill or overflow the row.

A dragged seam stays under the pointer under each. Under `'center'` the pane
grows on both sides, so it gains twice the drag while the row has room. Under
`'between'` the gaps before the seam narrow as the pane grows, so the pane
gains more than the drag: the seam after the second of three panes takes twice
it, the last seam of four three times. Under `'end'` the row is anchored at its trailing edge, so a seam
resizes the pane *after* it: its `affects` names that pane, and its `bounds`
are the seam's offset along the row rather than a pane's extent. In a full
end-aligned row, dragging right still shrinks the pane after the seam, down to
its floor, opening space at the leading edge. If that pane is a fill pane, the
pane before the seam grows instead. Dragging left shrinks the pane
before the seam and the panes after it absorb the change. In other full rows,
the panes after the seam take what the dragged pane gives up or gains. Panes
before the resized pane hold their rendered sizes, including those sized by
`placement.share` or left to fill.
`resizeMode: 'neighbor'` trades between the two panes beside the seam instead,
leaving the gaps alone, under every `justify`. A pane sized by its content under `lock.resize`, such as one folded to
its header, is passed over: the seams beside it trade between the panes on either side, and it moves with them.

## When panes don't fit

A strip whose panes ask for more than the container has resolves it four ways,
set by `overflowMode` on the zone's config.

`'squeeze'` (default) scales the panes down until their floors bind, then
reports whatever is left over as `LayoutResult.overflow`. This is what the
strategy has always done.

`'scroll'` lays out at the extent the panes asked for and reports the whole
excess. Wrap `<Container>`, `<Zone>`, or `<Panel>` in a sized
`overflow: auto` element. A Zone that measures its own viewport lets overflow
reach that wrapper while keeping the measured viewport size stable:

```tsx
<div className="dock-scroll">           {/* overflow-y: auto */}
  <Zone id={dockId} strategyId="strip" config={{ axis: 'y', overflowMode: 'scroll' }}>
    <Panel id={a} hints={{ sizing: { h: 'content' } }} />
    <Panel id={b} hints={{ sizing: { h: 'content' } }} />
  </Zone>
</div>
```

Content-sized panes are the reason this mode is worth having, and the reason to
be careful with the other one. A measurement is a stated size, so under
`squeeze` a pane with no `hints.minSize` has nothing to floor it: it shrinks
below what it measured and `overflow` stays absent, because nothing bound.
Under `scroll` each pane holds at its measurement.

`'unplaced'` places what fits at full extent and routes the rest to
`LayoutResult.unplaced`, which is also where `maxItems` sends items over its
count cap — the two compose. When even the first pane doesn't fit it is placed
anyway, clamped to the container, so an overflowing dock never renders empty.
`oversize: 'overflow'` lays that one pane out at the extent it asked for
instead and reports the excess as `overflow`, for a host that would sooner
scroll to it than crop it.

`'overlap'` keeps every pane at its full extent and shortens the step between
them until the row fits, so the panes slide over each other instead of getting
smaller. A hand of cards does this, and so does a dock that has run out of
dock: a card at 60% is unreadable, where a tab at 60% is merely narrow.

```tsx
<Zone id={handId} strategyId="strip" config={{ axis: 'x', overflowMode: 'overlap', peek: 32 }}>
```

`peek` is how much of each covered pane stays showing, defaulting to 24px. It
is the analogue of `squeeze`'s `minSize` floor and it is there for the same
reason: below it a pane stops being separately clickable. A pane narrower than
`peek` stays fully visible. Space beyond the available overlap is reported as
`overflow`. The last pane in the row is never covered, and panes overlap
in child order, so paint in that order and the last-painted takes the pointer.

Reach for `overlap` rather than a negative `gap` whenever the count changes. A
negative gap is the static version — you choose the overlap up front, and it is
wrong at every count but one.

`gridStrategy` takes the first three, with one difference in what triggers
them. A grid derives its cells from the container, so it can always divide the
space and only overflows once an item states a `hints.minSize` floor. Under
`'squeeze'` the floors are ignored, as they always were; under `'scroll'` the
cells hold at their floor and the excess is reported; under `'unplaced'` the
rows that fit are kept and the rest go to `unplaced`. A container too narrow
for the floors reports width `overflow` under `'unplaced'` too, since dropping
rows cannot widen a cell.

`overflow` is reported per axis and absent when the content fits, so a consumer
that wants to drive its own policy can read it and ignore all three.

`w` and `h` measure the right and bottom edges. A strategy that places content at
negative coordinates — `desktopStrategy` is the one that does — adds `left` and
`top`. A scroller cannot reach anything before its own origin, so the box gets a
matching `margin-left` / `margin-top`, and a `scrollRef` is scrolled by the same
amount whenever the margin changes, which keeps the origin still on screen: the
content past the edge opens scrolled out of view, one scroll away. The margin
sits outside the box, so the box itself must not clip — the wrapper does.

### Keeping panes in view while the rest scroll

A strip pane whose placement sets `sticky: true` stays at the start of the
row while the others scroll under it, like Firefox's pinned tabs. It only
means anything under `overflowMode: 'scroll'`, and the container needs a
`scrollRef` (below) to know how far it has scrolled:

```tsx
<Zone id={tabsId} strategyId="strip" config={{ axis: 'x', overflowMode: 'scroll' }} scrollRef={scrollRef}>
  <Panel id={mail} placement={{ size: { w: 44 }, sticky: true }} />
  <Panel id={page} placement={{ size: { w: 140 } }} />
</Zone>
```

Sticky panes stack in row order: the second one sticks just after the first.
A sticky pane sits where the row puts it until the scroll reaches it, and its
seam moves with it. It draws above the panes that scroll under it, so give it
an opaque background.

A grid cell takes `sticky` too, per axis, the way Excel's Freeze Panes holds
the column headings and row numbers:

```ts
store.patchPlacement(headingB, { sticky: 'y' }); // holds at the top
store.patchPlacement(row12, { sticky: 'x' }); // holds at the left
store.patchPlacement(corner, { sticky: true }); // both
```

Sticky rows stack in order, as sticky panes do, and so do sticky columns. A
cell sticky on both axes draws above those sticky on one, and they draw above
the rest. Under `tracks`, seams normally draw between the two depths, so a
column's width drags from the heading row. A sticky track's seam moves with it
and draws above panes where it separates two double-sticky panes. A seam
scrolled under a frozen column or heading row can't be grabbed through it;
`frozenPaneRects` gives a non-DOM host each frozen pane's rectangle.
Pass the rectangles for the seam's axis to `clipUnderBands` to preserve any gap between them. See the
**Frozen headers** grid story.

The strategy never sees the scroll offset, so scrolling still doesn't re-run
it. It reports each sticky pane's inset from the visible edge in
`LayoutResult.sticky`, and `placements` stay unscrolled. A host drawing its own
panes asks `shownRect(layout, id)` where one shows now, and draws it at
`(rect.x - layout.visible.x) * layout.view.scale`. `layout.visible` is the part of
the layout in view, in layout pixels: the offset passed to `setScroll` and the
size of the frame it scrolls in, both taken through the container's pan and zoom.
A host that reports no frame gets the viewport's size.

### Telling windease where the scroll got to

The wrapper is yours, so the scroll offset is something windease has to be
told. Point `scrollRef` at the element that scrolls:

```tsx
const scrollRef = useRef<HTMLDivElement>(null);

<div ref={scrollRef} className="dock-scroll">
  <Container parentId={dockId} chrome={chrome} scrollRef={scrollRef} />
</div>
```

Placements stay unscrolled — the strategy lays out the whole extent and knows
nothing about what is on screen. What the offset changes is the *reported*
position of a pane, which is what directional keyboard navigation compares.
Without it a scrolled container is navigated against positions its panes no
longer occupy, and a scrolled container sitting beside an unscrolled one
disagree about where they both are.

Each container answers for its own offset, so nesting composes: a scrolling
dock inside a scrolling workspace needs a `scrollRef` on each, and the chain
resolves to one space. A flow container needs none — it is measured from the
DOM, which counts scroll already.

`ContainerHost.setScroll({ x, y }, { w, h })` is the headless API underneath, for a
canvas host panning its own surface with no DOM scroll box to read. The second
argument is the size of the frame the surface shows through, in the same pixels as
the offset. Pass it with every call if the container is zoomed, so that
`layout.visible` ends where the frame does.
`observeScroll(el)` is the DOM convenience over it, mirroring
`setViewport` / `observe`. Scrolling never re-runs the strategy.

The same `scrollRef` gives you auto-scroll: dragging a pane toward the edge of
a scrolling container scrolls it, and keeps scrolling while the cursor is held
there. The rate ramps from zero at 48px out to 16px per frame at the edge, and
holds there past it so overshooting a target does not fight you. Nothing to
turn on — a container with no `scrollRef` never auto-scrolls.

`<Container edgeScroll={{ margin, maxRate }}>` reshapes that ramp — the two
numbers above are its defaults. `<Zone>` and `<Panel container={…}>` take both
props and behave the same way: point `scrollRef` at your wrapper and the ramp
reaches a preset dock too.

`edgeScrollDelta(bounds, point, options)` is the arithmetic on its own, pure
and exported, for a host driving its own drag loop. `DropTargetOptions` takes
the same `edgeScroll` bag.

## Packing boxes of fixed sizes

The strategies above divide a container among their children. `shelfStrategy`,
`columnStrategy` and `skylineStrategy` do the opposite: each item keeps its own
size — `natural` if measured, else `hints.preferredSize` — and the container's
width is the only bound. They pack downward as far as the content goes and
report the height past `container.h` as `overflow`. An item wider than the
container still goes in, at the left edge, and reports width `overflow`. An
item with no size goes to `unplaced`.

- **`shelf`** — rows, left to right, each new row starting below the tallest
  item in the last.
- **`column`** — masonry. Equal columns `columnWidth` wide (default: the
  narrowest item); each item goes on the shortest run of columns its width
  spans. One item much narrower than the rest shrinks every column to its
  width; set `columnWidth` when the mix has one. `cols: 3` fixes the count
  instead and widens the columns to fill the container, as Unsplash's three
  columns do; it cannot be combined with `columnWidth`. When fixed-width
  columns leave some of the width over, `justify: 'center'` or `'end'` moves
  the columns into it, as Pinterest centers its feed.
- **`skyline`** — each item takes the lowest free spot along what is already
  packed, so a short item drops in beside a tall one where `shelf` would leave
  a hole.

All three take `gap`, and place items in the order given unless `sort` says
otherwise. They run headless like any strategy:

```ts
const { placements, overflow } = skylineStrategy.layout({
  items,
  container: { w: 1200, h: 800 },
  state: undefined,
  options: { gap: 8 },
});
```

## Justified rows of photos

`justifiedStrategy` lays items out the way Flickr and Google Photos do. Each
item keeps its shape and gets scaled, and each row is sized so it fills the
container's width exactly. The shape is `hints.aspect` (width ÷ height), else
the width ÷ height of `natural` or `hints.preferredSize`; an item with none of
them goes to `unplaced`.

```ts
createNode({ kind: 'panel', id, parentId: galleryId, hints: { aspect: 3 / 2 } });
// the gallery's config:
{ rowHeight: 180, gap: 4, minRowHeight: 135, maxRowHeight: 360, justifyLast: false }
```

- **`rowHeight`** (default 200) is the height rows aim for. The strategy picks
  all the row breaks together, so the rows' heights stray from it as little as
  possible in total, rather than filling each row greedily and leaving one
  awkward row badly stretched.
- **`justifyLast`** — the last row stays at `rowHeight` and ends short of the
  right edge unless this is `true`. A last row too wide to fit at `rowHeight`
  is always scaled down to the width.
- **`minRowHeight`** and **`maxRowHeight`** bound how far a row may stray
  from `rowHeight`, as Flickr's ±25% tolerance does. The row breaks that keep
  rows inside them win over breaks that only stray less from `rowHeight` in
  total: a row takes one photo fewer rather than shrink below the floor, or
  one more rather than grow past the cap. When no breaks keep every row
  inside, the ones that stray past the bounds least win. A row taller than
  `maxRowHeight` stays at `rowHeight` and ends short instead of filling the
  width, as a lone portrait in a wide container would; a row shorter than
  `minRowHeight` still fills the width, as a panorama too wide to reach it
  does. A floor above `rowHeight`, or a cap below it, reads as `rowHeight`.
  The floor defaults to half of `rowHeight`, so a feed of panoramas is never
  crushed into one sliver of a row; `minRowHeight: 0` removes it.

Rows grow down past `container.h`, and the excess is reported as `overflow`,
as with the packers. No other built-in strategy reads `hints.aspect`: a strip
stretches its cross axis and a grid fills its cells whatever the item's shape.

### Sorting before packing

`sort: 'height' | 'width' | 'area' | 'max-side'` places the largest first by
that measure; `'none'`, the default, keeps the order given. A list compares by
each measure in turn: `sort: ['height', 'width']` places the tallest first and,
among boxes of the same height, the widest, as stb_rect_pack does. Items that
tie on every measure keep their order. Sorting can change which items fit
when `overflowMode: 'unplaced'` bounds the pack. The `placements` and
`unplaced` results still list items in the original input order.

Sorting usually packs tighter: `shelf` with `sort: 'height'` is the classic
next-fit decreasing height packing, and `'max-side'` is a common choice for
sprite sheets.

### Turning items a quarter

`rotate: true` lets a packer place an item turned 90° when that fits better,
as sprite-sheet packers and pallet loaders do. A turned item's rect has its
width and height swapped, and every placement carries a `rotation` channel —
`90` for turned a quarter clockwise, `0` for upright — so the host knows to
draw its content turned. Read it with `useChannelsForSelf(id)?.rotation`, or
from `result.channels` when calling a strategy directly. Without `rotate`
there is no channel. Squares are never turned. A flattened drop preview adds
a wrapper’s rotation to each child’s own rotation. When reading preview
channels, swap the upright dimensions for 90° or 270° and apply the full
rotation angle when drawing.

What "fits better" means differs by packer, and ties always stay upright:

- **`shelf`** turns an item to fit the space left on the current row without
  raising it (the narrower way wins when both do). An item that fits neither
  way goes upright, raising the row, or starts a new one.
- **`skyline`** takes whichever way leaves the item's top edge lower.
- **`column`** prefers the orientation that keeps the tallest column lowest,
  then the one that spans fewer columns, then the one with the lower bottom
  edge. It stays upright when those comparisons tie.

In all three, an item turns if only turned does it fit the container at all.

Choosing one item at a time can go wrong in a fixed box (below), where a turned
item can take the space two others needed. So when `overflowMode: 'unplaced'`
leaves items out, the packer also tries everything upright, and keeps that pack
if it holds more items. Every `rotation` then reads `0`.

### Packing into a fixed box

By default a packer grows downward past `container.h` and reports the excess as
`overflow`, which suits a scrolling feed. `overflowMode: 'unplaced'` makes the
container a bin instead — a sprite sheet of fixed size, or a truck floor. An
item that would cross the bottom or the right edge goes to `unplaced`, even the
first, and packing carries on: a later, smaller item still takes a space an
earlier one could not. Nothing is placed outside the container, so `overflow`
never appears. Hand `unplaced` to the next sheet.

```ts
const { placements, unplaced } = skylineStrategy.layout({
  items: sprites,
  container: { w: 1024, h: 1024 },
  state: undefined,
  options: { sort: 'max-side', overflowMode: 'unplaced' },
});
```

### Gathering the small items into a pocket

A wall of boxes with a handful of tiny ones among them gets holes in it: each
small box takes a spot in the flow and the rows never close up. `pocket` sends
them somewhere else instead.

```ts
const { placements, channels } = shelfStrategy.layout({
  items: boxes,
  container: { w: 960, h: 600 },
  state: undefined,
  options: { gap: 8, pocket: { w: 40, h: 40 } },
});
```

An item whose width **and** height are both under `pocket` is held back — a
long thin item is long, not small, so it stays in the flow. The rest pack as
they always did. Then the largest empty rectangle the pack left over becomes
the pocket, and the held-back items are packed into it together, by the same
strategy, with the same `gap`, `sort` and `rotate`. Equal-sized rectangles
break toward the bottom-right, the direction the packers flow, so the pocket
tends to sit after the content rather than above it, and it never comes closer
than `gap` to anything placed.

Every item still gets a rect of its own. Nothing is drawn for the pocket and no
node stands in it; each pocketed placement carries a `pocket: 1` channel, so a
host that wants to outline or tint the region can find it. What the pocket
cannot hold follows the container's own `overflowMode`: `'unplaced'` bins the
leftovers, `'scroll'` lets them spill and reports the excess as `overflow`.

`shelfStrategy`, `columnStrategy`, `skylineStrategy` and `justifiedStrategy`
all take it. Finding the rectangle costs O(n²) in the items placed, so the key
is opt-in and absent by default.

## Putting a grid child at a cell

`gridStrategy` normally flows its children into cells in order. A child whose
placement holds `cell: { col, row }` sits at that cell instead, the way a
Grafana panel sits at its `gridPos` or an element at its place in the periodic
table. The cell is zero-based and names the child's top-left corner; its `span`
still sets how many cells it covers.

```ts
store.patchPlacement(heliumId, { cell: { col: 17, row: 0 } });
```

Celled children reserve their cells first, and the rest flow into the free
cells in order. A grid with no column cap grows wide enough to reach the
furthest cell. A cell that overlaps one already taken goes to `unplaced`, and
so does one outside a capped grid (`cols`, `maxCols`, `rows` or `maxRows`); the
earlier child in `childOrder` keeps a contested cell. A span that would run
past a capped edge is cut short at it. Turn on the `layout` trace to see which
cells were refused and why.

A move to a new parent or index clears `cell`, letting the pane flow from its
new position in `childOrder`. A drag into the ordinary flow also clears the
cell when it lands at the existing index. Store callers can pass
`{ clearCell: true }` to request the same behavior for a move or reorder.
`setChildOrder` leaves cells alone, since it arranges every child at once.

To drop a child into the cell under the pointer instead, set `drop.cell` on
the grid:

```ts
{ strategyId: 'grid', config: { cols: 18, drop: { cell: true } } }
```

A drop over an empty cell then moves the child in and writes its
`placement.cell`, in one transaction, so one undo step; a gap counts as the
cell before it. Over a cell a child already holds, the drop inserts at an index
as before. A grid has the rows its children reach, so a drop below the last
one is an ordinary insert too. The preview shows the child in the cell. An
arrival from another parent with either side controlled by
`onChildOrderChange` is handed to the host with `change.cell` and leaves the
Store untouched. A child changing cells within its own grid writes the cell
to the Store without calling the order owner. Any strategy can offer the same by implementing `cellAt`, the pure
hit-test behind it. See the **Periodic table** grid story.

### Cells of a fixed size

By default a grid divides its container among its cells. `cell: { w, h }` in
the config fixes their size instead, the way an iOS dock's icons stay one size
however wide the dock is. With a fixed `w` and no `cols`, the column count is
however many cells fit across the container, and the items wrap into rows.

```ts
{ strategyId: 'grid', config: { cell: { w: 56, h: 56 }, gap: 12, maxItems: 5 } }
```

Either axis can be fixed alone; the other still divides the container. Rows
past the container's height are reported as `overflow`, or sent to `unplaced`
under `overflowMode: 'unplaced'`. A fixed axis ignores its `hints.minSize`
floor. An unfixed axis follows `overflowMode`. `canAccept` has no container to fit columns into, so it
cannot refuse a drop by width: set `maxItems` (or `cols` with `maxRows`) when a
drop must be refused. For the same reason a grid with a fixed `cell.w` and
`maxCols` can refuse a compact cell drop that a narrower viewport has room
for. `gridTiling(items, config, container)` takes the container for the same
reason.

### Where leftover width goes

When the occupied columns don't span the container — fixed cells narrower
than it, or trailing columns nothing sits in under `fill: false` or a set
`cols` — `justify` decides where the leftover width goes:

| `justify`         | Leftover width goes                                   |
| ----------------- | ----------------------------------------------------- |
| `'start'` (default) | after the last column                               |
| `'center'`        | half before the first column, half after the last     |
| `'end'`           | before the first column                               |
| `'between'`       | between columns, none at the edges                    |
| `'evenly'`        | into equal spaces between columns and at both edges   |

An iOS dock is `justify: 'evenly'` over fixed cells. Whole columns move, so a
short last row stays aligned under the first, and a span widens by the extra
space between the columns it covers, and content wider than the container
stays at the start.

`align` is the same for rows, with the same values: when fixed cell heights or
pixel row tracks leave the container taller than the rows, it says where the
leftover height goes, moving whole rows.

### Tracks of different sizes

Every column of a grid is one width and every row one height, unless `tracks`
says otherwise. It lists sizes by index: a number is pixels, and `{ share: n }`
takes a share of what the pixel tracks and gaps leave, as CSS `fr` does.

```ts
// A row-number column, two fixed columns, two that split the rest, a taller header row.
{ strategyId: 'grid', config: {
  cell: { h: 26 },
  tracks: { cols: [40, 96, 96, { share: 1 }, { share: 1 }], rows: [28] },
} }
```

`tracks.cols` sets the column count when `cols` is unset. `tracks.rows` only
sizes rows: how many there are still comes from the children. A track past the
end of its list takes the fixed `cell` size on that axis, or one share when
there is none. Pixel tracks wider than the container are reported as
`overflow`. `justify` places the width pixel tracks leave; once a share takes
the rest there is none. Under `overflowMode` `'scroll'` or `'unplaced'`, share
tracks are held at the children's `hints.minSize` floors, as uniform cells are.

With `resizable`, a tracked axis gets track seams (see [Grid seams](#grid-seams)).

### Gravity

`compact: 'up'` makes a grid a dashboard: each celled child floats up into the
free rows above it, the way Grafana closes the gap a panel leaves. The rest
flow into what is left. Children go in order of the row their cell states,
then its column, then `childOrder`, and none passes another in the same
column.

Where two cells overlap, the lower one is pushed down beneath the other instead
of going to `unplaced`. So a resize seam can grow a panel into the one below
it, and that one, with everything under it, moves down. Under a row cap
(`rows` or `maxRows`) a child pushed past the last row is `unplaced`, and the
seam stops short of pushing anyone that far. A cell past the last column is
still `unplaced`.

Gravity is a layout rule, not a write: `placement.cell` keeps the row it
states, so turning `compact` off puts every child back.

## Letting CSS do the layout

A container that declares `hints.render: 'flow'` runs no strategy. Its children
render as ordinary in-flow elements and the consumer's own CSS arranges them —
for a host adopting windease into a layout that is already a working CSS grid
and wants the gestures, not the geometry.

```tsx
<Zone id={DOCK} hints={{ render: 'flow' }} className="dock-grid">
  <Panel id={asNodeId('a')} />
  <Panel id={asNodeId('b')} />
</Zone>
```

```css
.dock-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 8px;
}
```

`strategyId` is optional on a flow `<Zone>`, since nothing would run it. The
hint outranks a registered strategy: declaring flow on a zone whose `strategyId`
is registered still takes the flow path. Every Zone keeps child placement
wrappers in both modes, preserving mounted content when the strategy changes.
In flow the wrappers use `display: contents`, so CSS grid and flex still
arrange the panes. For selectors such as `.dock-grid > .windease-panel`
and `.dock-grid > .windease-zone`, give the panes a class and use a descendant
selector such as `.dock-grid .dock-pane`.

**What still works.** Drag and drop, including the insertion index — the
hit-test measures the DOM and never read placements. Directional keyboard
navigation and `Shift`-arrow moves, because the rects reach the resolver by
measurement instead of from placements, composed into the same coordinate
space as every placed container. Focus, announcements, snapshot and undo are
untouched.

**What a flow container gives up**, all of it downstream of the strategy pass:

| Gone | Because |
| --- | --- |
| `layout.placements` | nothing computes a rect; the map is empty |
| Resize gutters and every other affordance | a strategy emits them |
| `unplaced` overflow and `overflowMode` | capacity is a strategy decision |
| Auto-balance, `cols`/`rows`, `axis`, `gap` | these are CSS now |
| `hints.sizing` content measurement | the measurement feeds a strategy |
| The settle animation | it transitions `left`/`top`, which in-flow panes lack |
| The drag preview's reflow | siblings do not part to show the drop slot |

Mixing modes is the point: keep strategy zones where you want auto-balance or
gutters, and mark the plain tilings flow.

Geometry is re-measured after every render, and between renders whenever a
`ResizeObserver` fires on the container or a pane. A layout shift driven by
neither — CSS alone moving a pane without resizing anything or re-rendering —
is the one case that can leave keyboard navigation reading a stale rect.

Flow containers infer the drop axis from their CSS arrangement. A flow Zone
without a `strategyId` can override that inference with `config={{ axis: 'x' | 'y' }}`.
A dormant strategy's axis applies only when that strategy lays out the Zone.
`axisFromRects` is exported for a host doing its own hit-testing.

## Canvas hosts

A host that draws every pane into one canvas — scissor rects on a single WebGL
context, say — positions from placements instead of mounting an element per
node. Two things it needs that a DOM host does not.

`.windease-zone` clips its children. Add `.windease-zone--unclipped` to keep the
positioning and the container queries and drop the `overflow: hidden`, so one
canvas can span the whole zone.

A canvas has no element per pane, so nothing to focus and nothing a screen
reader can find. Keep `<Container>` and give it chrome that draws nothing: the
wrapper it puts around each child is then an invisible proxy, positioned from
the same placements, carrying `role="group"`, the pane's name, the tab stop and
the arrow keys. Paint from the `overlay` callback, which receives those
placements, and keep the canvas out of the pointer's way so a click lands on a
proxy:

```tsx
<GeometryProvider>
  <FocusProvider>
    <Container
      parentId={zoneId}
      chrome={{ panel: () => null }}
      overlay={({ placements }) => <Scene placements={placements} />}
    />
  </FocusProvider>
</GeometryProvider>
```

```css
.scene { position: absolute; inset: 0; pointer-events: none; }
```

`<Scene>` reads `useFocusedNode()` to paint the focus ring, since the proxies
show none. The **Canvas host** story is this, in a 2D canvas.

Placements are in CSS pixels, which is most of what a backing store needs — but
a `devicePixelRatio` change means every canvas has to be resized, and dragging a
window between displays is the common case:

```ts
const stop = observePixelRatio((dpr) => resizeBackingStores(dpr));
```

It reports the current ratio immediately and again on every change, so one
handler covers mount and update. A resolution media query embeds the ratio it
was built with, so a listener left on it fires once and is then permanently
false; this re-arms at the new ratio each time.

It is not on `ContainerHost` on purpose: nothing in `layout()` reads the ratio,
and a ratio change and a placement change are independent triggers for the same
resize.

## Pan and zoom

`view={{ x, y, scale }}` on `<Container>` or `<Zone>` draws the laid-out box
moved by `x` / `y` and scaled by `scale` about its top-left — Figma's canvas.
Layout does not change: placements stay in layout pixels, and what moves is the
box they are drawn in. Clip the result yourself, as with `scrollRef`.

Zoomed out inside a `scrollRef`, the box keeps its CSS size and its top corner where a line
starts, and takes up only the room it is drawn in: windease pulls its bottom and end margins in
while `view.scale` is under 1. Set the box's own margins as usual. Along a flex line's main axis, `justify-content` distributes the space around the drawn footprints.

A preset designed at one size usually needs to fit the space it is shown in
rather than pan. `fit` derives the view from a designed `viewport`:

```tsx
<div className="frame">
  <Container parentId={deskId} chrome={chrome} viewport={{ w: 1024, h: 768 }} fit="contain" affordances />
</div>
```

`'contain'` shows all of the viewport, centered on the axis it does not fill;
`'width'` fills the width and sizes its own height to match. Either renders a
`.windease-view-frame` that fills its parent, clips, and is what gets measured.
`fit` overrides `view`.

Every gesture follows the pointer under a scale: a window dragged 100 screen
pixels moves 100 screen pixels, and a seam stays under the cursor. The built-in
handles divide pointer deltas by the scale they measure on themselves, which
composes every transform above them — a scaled container nested in another, or
a `transform` you applied. Arrow-key steps stay in layout pixels and follow the screen direction under a turn or mirror. A custom
`affordances` renderer receives screen pixels; divide by `elementScale(el)`
before calling `dispatch`.

Headless, `ContainerHost.setView(view)` sets it and `layout().view` reports it;
like `setScroll`, it never re-runs the strategy. The arithmetic is exported
pure: `fitScale(viewport, available, mode)`, `fitView(…)`, `zoomView(view,
anchor, factor)` for a wheel zoom that keeps the point under the cursor, and
`toLayoutDelta` / `toLocalPoint`. `observeFit(frame, viewport, mode, onView)` is
the DOM convenience over `fitView`.

The view is not in a snapshot. A fitted view belongs to the screen it was
measured on, and restoring one on another would show the wrong scale.

## Deforming a layout: perspective, swell and bow

A board drawn in perspective, a dock that magnifies under the cursor, a hand of
cards fanned on a curve. Each is an ordinary strategy with a **pass** over its
result — a pure function from one `LayoutResult` to another, composed onto any
strategy with `warp`:

```tsx
import { bow, stripStrategy, swell, tilt, warp } from 'windease';

const tableau = warp(stripStrategy, [tilt({ tilt: 0.55, horizon: 0.08 })]);
const hand = warp(stripStrategy, [bow(0.35), swell({ reach: 150, gain: 1.18, lift: 26 })]);
```

`warp` returns a `LayoutStrategy`, so it registers and behaves like any other:
it merges the base's `configSpec` with each pass's, forwards `initialState`,
`canAccept` and `command`, and runs gesture coordinates back through each pass's
inverse before the base strategy sees them.

**Do this rather than a CSS `perspective` on the container.** Drag and drop
measures elements with `getBoundingClientRect()`, which on a 3D-transformed
element returns the axis-aligned bounding box of the projected quad: every drop
target inflates, targets overlap, and a card dropped on one row lands in
another. Pointer deltas stop matching container coordinates by a factor that
varies with depth. And a strip fitting nine children into 900px is really
fitting them into a trapezoid, so `overflow` is computed against a width that
does not exist. A pass avoids all three by emitting rects that are already in
screen space.

### What each pass does

`tilt(camera)` projects a container's children through a one-point perspective.
`tilt` is a dimensionless strength, not an angle — screen scale at depth `d` is
`1 / (1 + tilt · d)`, so `tilt: 1` draws the far edge at half size. `horizon`
(default 0.25) is where the far edge converges as a fraction of container
height, and `vanishX` defaults to the midline. The near edge never moves: a
child sitting on `y = container.h` comes back untouched.

`swell(options)` reads the [`pointer` input](#feeding-the-pointer-to-a-layout)
and magnifies and parts the run around the cursor. `reach` is the falloff radius
in px (default 120), `gain` the peak scale, and `lift` a cross-axis displacement
at the peak. The cursor fixes the main-axis coordinate as the run parts.
Lift can move a pane clear of the pointer on the cross axis. With no pointer
pane geometry stays unchanged. A configured swell keeps the same grid divider
segment IDs with or without a pointer so a focused or pressed control stays
mounted.

`bow(amount, axis)` gives each child the angle it would have on a curve while
keeping its position. `amount` is a fraction of a quarter turn across the
whole sweep, so `bow(0.4)` fans a run through 36°. To arrange the children
along an arc, offset them in the host.

### Rect or channel

**A pass writes to the rect when it changes where a child is or how big it is,
and to a channel when it only changes how the child looks.** `tilt` and `swell`
move and resize, so they rewrite rects — do not also translate or scale in CSS
or you apply the deformation twice. `bow` only reorients, and a rotated child
covers the same area centered on the same point, so it writes an `angle` and
leaves the rect alone.

The channel keys are `scale` and `keystone` from `tilt`, `focus` and `lift` from
`swell`, and `angle` (in degrees) from `bow`. Map those values to styles in the
host. These channels are optional decoration. A strategy can also declare geometry
as groups of four rectangle keys in
`LayoutResult.channelRects`. Each entry needs four distinct keys that no
other entry reuses. Desktop mirroring and the built-in `tilt` and `swell` passes transform those
coordinates into the same space as the placements. A custom moving pass must
map the declared rectangles too, following any enclosing rectangle or pane. Use keys that also differ
from those emitted by the composed passes, such as `scale`, `keystone`,
`focus`, `lift`, and `angle`. For a rectangle that
should move with an enclosing rectangle, set `enclosing` to the enclosing
entry's `x` channel key. Use `enclosing: { pane: true }` to attach to the
associated placement. Include an `owners` map from child id to placement id
for children with withheld placements. Stack attaches its tabs to their band and the band
to the active pane.

```tsx
const channels = useChannelsForSelf(node.id);
const style: CSSProperties = {};
if (channels?.angle) style.transform = `rotate(${channels.angle}deg)`;
if (channels?.scale !== undefined) style['--scale'] = channels.scale;
```

A container whose children sit at one depth can scale them all together with a
[`view`](#pan-and-zoom) instead, taken from the `scale` the parent's `tilt`
reported for it — gestures keep tracking, because the built-in handles already
divide pointer deltas by the view scale.

### Feeding the pointer to a layout

`layout()` takes an optional `pointer`, container-relative, present only while
the pointer is over the container. It is transient: never persisted, never
written to the store, absent as soon as the pointer leaves. A strategy that
ignores it still works.

```tsx
<Container parentId={handId} chrome={chrome} pointer />
```

Opt in per container, because binding it re-runs the layout on every
pointermove. `ContainerHost.observePointer(el)` is the same thing without React,
over `setPointer`.

A pane can be drawn past the container's box, as a card magnified out of its
dock is. `pointer="panes"` keeps feeding the pointer while it is on such a pane;
plain `pointer` stops at the box. Without React, pass
`observePointer(el, { over: 'panes' })`.

The `Exotic / Board` story puts all of this together.

## Drag and drop

DnD is opt-in. Wrap your panel chrome in `<DragHandle>`, register each
container as a drop target with `useDropTarget(zoneId, ref)`, and put
the tree under `<DragProvider>`. The drag controller honors:

- `lock.move` on the source — per-node drag suppression.
- `lock.dragOut` on the source's parent — zone-level drag suppression.
- `lock.accept` on the target — zone-level drop refusal.
- `accepts` in the target's container config — `false`, or `{ kinds, max }` to
  refuse by the dragged node's `kind` or by how many children the container
  would lay out after the drop. Hidden children do not count, nor do any the
  host's `includeChild` filters out.
- The destination strategy's `canAccept(prospective-items, options)` — e.g.
  a strategy with a `maxItems` config refusing a drop that would overflow it.
- `acceptPolicy` on the container itself, which overrides that answer.

`<Container acceptPolicy>` — and the same prop on `<Zone>` and `<Panel>` — is how
one container disagrees with its strategy. It sees the child list the strategy
would see, plus who is being dragged; `true` accepts where the strategy would
refuse, `false` refuses where it would accept, `undefined` defers to it. A
`lock.accept` or a config `accepts` refuses regardless: those two are checked
first and only refuse.

Hover reuses the answer while the drop plan, store and recorded measurements hold.
Release checks the policy again. For a policy backed by external state, update
the target registration to refresh an offer while the pointer stays put.

A refusal that fits in data needs no callback:

```ts
store.registerNode(createNode({
  kind: 'zone',
  container: { strategyId: 'strip', config: { axis: 'y', accepts: { kinds: ['panel'], max: 4 } } },
  id: zoneId,
}));
```

`max` refuses only a drop that leaves the container with more children than it had, so one
already over the limit still takes reorders, stacks and splits. A drop that
stacks or splits one of the container's children adds no child to it — the new
group takes that child's slot — so `max`, `canAccept` and `acceptPolicy` all see
a list without the dragged node. `accepts:
false` refuses the drag only; `lock.accept` also refuses `moveNode` from host
code.

```tsx
<Container parentId={zoneId} acceptPolicy={({ items }) => items.length <= 4} />
```

A store-backed `<Container parentId={zoneId}>` renders the registered
container's visible children before `showNode(zoneId)` is called.
`NodeRenderer` waits until the parent node is visible before rendering its subtree.

The policy receives a read-only view of the offered items and container config.
To experiment with alternate inputs, copy the fields you intend to change.

A target you register yourself takes the same callback:
`useDropTarget(zoneId, ref, { acceptPolicy })`. Registering one for an id a
`<Container>` already registered adds to it: the latest registration answers,
and whatever it leaves out — where the drop lands, say — is still answered by
the one before. `getInsertionIndex` and `getDropIntent` count as one answer,
so giving either replaces both.

It runs whenever a drag's planned drop, or the store, changes, so keep it O(items). Accepting is not
capacity: a `strip` reads `maxItems` when it lays out too, so a drop accepted
past the cap lands in `unplaced` and renders nothing.

See the **Parallel zones / Drag between** story for the canonical setup.

A host that isn't driving DOM elements — a canvas surface, a test — drives
`DragEngine` instead. It owns the same ownership, acceptance and hit-test
logic, but takes geometry as data and never binds a listener:

```ts
const engine = new DragEngine(store);
engine.addDropTarget(zoneId, { bounds: () => ({ x: 0, y: 0, z: 0, w: 400, h: 300 }) });
engine.tryBegin(panelId);
engine.updateHoverByPoint(x, y);
engine.sampleFrame(); // once a frame, until the drag ends
engine.drop();
```

A target can move, scroll, or change its answer under a pointer that rests, and
nothing reports all of the ways it can. `sampleFrame()` asks again at the last
point, publishes only a changed answer, and does nothing in a frame that already
took a pointer sample. Skip it only if your targets hold still during a drag.
Each target's `bounds` runs once a frame, and the hovered target's
`getDropIntent` or `getInsertionIndex` does too, so keep them cheap. An
`acceptPolicy` answer is kept until the planned drop, the store, or the
registration changes.

`DragController` is that engine plus the DOM: element rects, `parentElement`
depth for innermost-wins, the browser's paint stack to pick between
overlapping targets at the same depth (the one drawn on top wins), the
`data-drop-target` / `data-drop-rejected`
attributes, the window-level Escape and pointerup safety nets, per-frame
coalescing of pointer samples, and a `sampleFrame` on every frame of a drag. Samples run where they are made unless you pass
a `schedule`. A host of its own breaks that same-depth tie with the
`topmost(ids, point)` engine option, which is asked only when one occurs;
without it, the target registered first wins.

### Reordering children by drag

A container can declare that its children drag, instead of each child's chrome
wrapping itself in `<DragHandle>`:

```ts
config: { axis: 'x', fill: true, reorder: true }
```

With `reorder: true`, a press anywhere on a child starts a drag once it has
moved 4px, so a click on a tab still selects it. The drag reorders the child
within its container or moves it to another container that accepts it, and
honors the same locks, `accepts` and `acceptPolicy` as any other drag. Both
`<Container>` and the `<Zone>` / `<Panel>` presets wire it onto the wrapper
they render for each child. A preset zone whose config sets `reorder` or
`raise` keeps the user's order rather than reverting to JSX order, as if
`sort={preserveStoreOrder}` were set; a `sort` you pass replaces it.

Set `reorder: false` to opt a container out of reordering enabled by `withReorder`.
`reorder: 'handle'` starts a drag only from an element inside the child marked
with the `data-windease-handle` attribute — a grip you draw:

```tsx
<Panel id="inbox">
  <span data-windease-handle>⋮⋮</span>
  <button onClick={select}>Inbox</button>
</Panel>
```

A press on a seam or other affordance, in a text field, or inside a
`<DragHandle>` never starts a reorder; neither does a secondary button. A
custom affordance renderer should carry `data-affordance` on its element to get
the same exemption. Put text fields outside the marked handle so swiping on
them can scroll, or use `touchScroll: 'hold'` on the reorder container. Without a
`<DragProvider>` the key does nothing and traces that under `dnd`.

`<DragProvider dragThreshold>` sets the travel for both `reorder` and
`<DragHandle>`; `0` starts a drag on press. See the **Reorder** stories.

**Touch.** On a touchscreen, a finger that presses and moves scrolls the page,
and the browser cancels the drag. So a drag source claims touches with
`touch-action: none`: `<DragHandle>` and each `reorder: true` wrapper set it
inline, and under `reorder: 'handle'` the shipped stylesheet sets it on the
`data-windease-handle` grip, leaving the rest of the row to scroll. Where the
sources cover the screen, as in a phone list whose every row reorders, that
leaves nothing to scroll the page by. Hand touches back with `touchScroll`:

```tsx
config: { axis: 'y', reorder: true, touchScroll: true }
<DragHandle nodeId={id} touchScroll>…</DragHandle>
```

Under `true`, a touch scrolls and only a mouse or pen drags. `'hold'` keeps
touch drags: a swipe scrolls, and a finger held still on a source for 450ms
(drifting no more than 8px) picks it up, the way a phone's lists reorder.
A nested `<DragHandle touchScroll>` or a nested reorder container with
`touchScroll` needs surrounding `reorder: true` panes and `<DragHandle>`
wrappers to allow touch scrolling too. The browser intersects `touch-action`
across those ancestors, so a surrounding grip that claims touches blocks a
swipe on the inner source.

Browsers ignore `touch-action` on an inline element, so windease cancels the
scroll of a touch pressed on an inline grip itself, and leaves the grip's
`display` alone. That works for a `data-windease-handle` styled
`display: contents` too. A `<DragHandle>`, a `draggable` preset or a
`reorder: true` pane styled that way has no box to take the touch, so a swipe
on it scrolls: give it a box, or put a handle inside it.
A flow pane styled that way can't be [raised](#desktop-windows) through CSS.
`<DragProvider touchHold={{ delay, slop }}>` changes either for its subtree.
Carried to the edge of a container with a `scrollRef`, the held row scrolls the
list as a mouse drag does (see
[Telling windease where the scroll got to](#telling-windease-where-the-scroll-got-to)).

```tsx
config: { axis: 'y', reorder: true, touchScroll: 'hold' }
<DragHandle nodeId={id} touchScroll="hold">…</DragHandle>
useDragHandle(id, { touchScroll: 'hold' })
```

A hold source leaves the page's `touch-action` alone, and the shipped
stylesheet turns off its long-press callout and text selection. While one is
mounted, a non-passive `touchmove` listener sits on its own window, canceling moves
only once a hold has armed. `TOUCH_HOLD_DELAY`, `TOUCH_HOLD_SLOP`, and the
DOM-free `startTouchHold` are exported for a host driving `DragController`
itself. Retain a listener with `retainTouchMoveGuard(targetWindow)` and claim
the armed touch with `claimTouchMoves(identifier, targetWindow)`. Pass the same
window to both helpers, using the grip’s `ownerDocument.defaultView` for an
iframe. Both default to the current window. See the **Reorder / Touch Hold** story.

`useDragHandle` sets no `touch-action`, since you own the element: give it
`touch-action: none` yourself for an immediate touch drag, or leave it alone
under `'hold'`. A scrollable element inside a grip still scrolls by touch.
Give that element `touch-action: none` to make a swipe there drag.
The hook returns a `ref` that listens for presses and touches. Attach it to the
grip. If the grip already has a ref, compose the two
callbacks and run both cleanups when it unmounts.

### Drop intent

A drop target answers more than "which seam". `resolveDropIntent` turns the
child rects and the cursor into what the drop is *asking for*:

```ts
type DropIntent =
  | { kind: 'insert'; index: number }
  | { kind: 'stack'; ontoId: ItemId }
  | { kind: 'split'; ontoId: ItemId; edge: 'start' | 'end'; axis: 'x' | 'y' };
```

Within the hovered child, bands along the main axis resolve to `insert` at the
neighbouring seam, bands along the cross axis to `split`, and the centre to
`stack`; corners go to the main axis. Bands are carved only for the intents you
enable. With no bands enabled, ascending order uses
`insertionIndexByMidpoint`. Descending order counts the midpoints passed from
the high end.

A split's `axis` is the axis of the strip it would *create* — the cross axis of
the container that resolved it, one flip from that container's own.

`<Container>` wires it for you from the rects it already measures: pass
`stackOnDrop` for the centre band, `splitOnDrop` for the cross-axis ones. The
same two can live in the container's config as `drop: { stack, split }`, so a
snapshot or preset carries them; a prop that is set, `false` included, wins.
`drop.cell` asks for the fourth intent, `{ kind: 'cell', cell }`, on a strategy
that implements `cellAt`; see [Putting a grid child at a cell](#putting-a-grid-child-at-a-cell).

A target you register yourself takes `getDropIntent` beside the older
`getInsertionIndex`, which still works and is still honoured when no intent
function is registered:

```ts
useDropTarget(zoneId, ref, {
  getDropIntent: (point) => resolveDropIntent(rects, point, 'x', { stack: true }),
});
```

To keep `<Container>`'s measuring but change the answer, pass `dropIntent`
instead. It receives the rects with the dragged node already removed, and its
result replaces the built-in resolver's — which is how you tune band thickness,
add quadrant zones, or refuse a split on a small pane:

```tsx
<Container
  parentId={zoneId}
  dropIntent={({ resolve }) => resolve({ split: true, band: 0.4 })}
/>
```

`resolve` uses the built-in resolver's direction and row or column under the
cursor. It returns insert indices among visible children. `rects` holds only
the children the strategy drew, but an `insert` index counts
every visible child, and the two part on a paged container, a stack, or a grid
with overflow. A resolver that counts its own seam among `rects` returns
`{ kind: 'insert', index: visibleIndex(seam) }`, which the context also hands
it; the built-in resolver's answer is converted already.

### Tab stacking

With `stackOnDrop` on, a drop in the middle of a pane puts both panes in one
tabbed stack: `stackStrategy` shows the active child and withholds the rest, and
`store.stackNodes` does the wrap — a new container in the onto-pane's slot,
inheriting its placement, holding both. It carries `autoUnsplit`, so dragging
the last tab out dissolves it again and lifts the survivor. The stack is held to
both panes' `hints.minSize`, with room for its tab band added.

The `config` option to `store.stackNodes` seeds a new stack. Its `activeId`
selects either pane in the new stack. When omitted or set to another ID, the
stack uses its arrival policy. Appending a tab to an existing stack keeps
that stack's configuration.

The tab strip is yours to draw. `useStack(containerId)` gives you the model:

```tsx
const { tabs, activeId, activate } = useStack(stackId);
```

`stackStrategy`'s `headerSize` config reserves the room your strip renders in —
the core never measures it. Tell `<DragProvider>` what to give a stack a drop
creates:

```tsx
<DragProvider stackConfig={{ headerSize: 28 }}>
```

One thing to know when you draw the strip: the stack body is a full-box
`<Container>` overlapping the reserved band, so a strip drawn before it in DOM
order swallows its own clicks. Raise the strip — `position: relative` and a
`z-index` above the body is the whole fix.

`activate` writes through `store.setActiveChild`, which no lock gates: `arrange`
governs how a container's children are arranged. Selecting a tab on another
assigned page switches to that page in the same operation, even under
`lock.arrange`.

When the active tab closes, is hidden or moves out, `fallback` in the stack's
config picks the one that shows next:

| `fallback` | Shows |
| --- | --- |
| `'next'` | The tab after it, or the one before at the end |
| `'prev'` | The tab before it, or the one after at the start |
| `'first'` | The first tab |
| `'recent'` | The tab shown before it |

`'recent'` counts the tabs shown since the stack got that setting. The order is
not saved, so a restored stack starts without one; until it has shown a second
tab it does what a stack with no `fallback` does, which is show its first tab.

See the **Tab stack / Stack on drop** story for the whole setup, and
**Tab stack / Show and fallback** for this setting.

#### Which edge the tabs sit on, and stacked title bars

`side` puts the band on the `'top'` (the default), `'bottom'`, `'left'` or
`'right'` edge, and the body moves to the other side of it. `headerSize` is the
band's thickness whichever edge it is on.

`tabs: 'stacked'` is i3's stacked layout: one title bar per child, stacked
across the band, so the band is `tabSize × childCount` thick and grows as tabs
arrive. `tabSize` defaults to `headerSize`. `tabs: 'strip'`, the default, is one
band of `headerSize`.

```ts
config: { tabs: 'stacked', side: 'left', tabSize: 24 }
```

The strategy still draws nothing. It reports the band to every child, the
withheld ones included, as channels: `bandX`, `bandY`, `bandW`, `bandH` in the
stack's coordinates, and under `'stacked'` each child's own bar as `tabX`,
`tabY`, `tabW`, `tabH`. Called inside the stack's layout — its
`<Container overlay>`, an affordance renderer, or a child — `useStack` reads
them for you: `band` is the band's rect, and each tab carries its own `bar`
under `'stacked'`. Outside it both are undefined. Use
`stackBands(config, size, childCount)` for flat rectangles. For a warped stack,
read the projected `band*` and `tab*` channels from the layout result.

See the **Tab stack / Tabs and side** story.

### Tearing a tab out

Set `tear: 'float'` in a stack's config and a tab dragged out of the stack
floats in the nearest container above it whose strategy floats children —
`floatingStrategy` or `desktopStrategy`. That container is the drop target, so
it must be registered as one, which every `<Container>` under a
`<DragProvider>` is. Letting go anywhere else inside the stack reorders as
usual.

```ts
config: { headerSize: 30, tear: 'float', show: 'dropped', tearSize: { w: 240, h: 200 } }
```

The tab lands with its top-left corner at the drop point, at `tearSize` when the
stack sets one and at the size of the stack's body otherwise, written to
`hints.preferredSize`. Where the position goes is the floating strategy's
business: `desktopStrategy` writes placement `x` / `y`, `floatingStrategy` sets
placement `floating` and keeps the corner in its container state. A floating
child dropped back on a stack with `tear` docks as a tab and loses those
placement keys and its saved corner, and gets back the `preferredSize` it had
before the tear unless something changed that since; with `show: 'dropped'` it
becomes the tab you see. Each gesture
is one transaction, so one undo step.

To make the floating container take tear-outs and nothing else, set
`accepts: 'tear'` in its config. `floatNode` and `dockNode` do the same two
moves from host code, for a button or a keyboard command:

```ts
const floating = registry.get('studio-floating');
if (floating) {
  floatNode(store, floating, tabId, studioId, {
    at: { x: 40, y: 40 },
    size: { w: 240, h: 200 },
  });
  dockNode(store, tabId, stackId, { from: floating });
}
```

A strategy of your own floats children by carrying a `float` hook: the placement
keys it writes, a pure `place` that returns them and any next state for a
child set down at a point, and an optional pure `release` that returns the
state once a child docks out. If it keeps positions in its state or stores placement keyed by child ID, add
`renameChild` so a split or stack can hand the position to the new group without a measured viewport.

See the **Tear out** story.

### Drop on edge

With `splitOnDrop` on, a drop near a pane's cross-axis edge splits that pane:
its slot becomes a two-pane strip holding it and the pane you dropped, with the
dropped one first for a `'start'` edge. In a horizontal row that means the top
and bottom edges split; the left and right ones keep inserting, which is the
same visual result one axis over.

`store.splitInto(sourceId, ontoId, { id, axis, edge })` is the mutation, and one
undo step. The new strip takes the onto-pane's slot, inheriting its placement
and its pin, and both children lose any `placement.size` they carried — each was
measured against the parent they left. It carries `autoUnsplit`, so dragging
either pane back out dissolves the pair and lifts the survivor.

The seam between the two panes is draggable with no configuration; tell
`<DragProvider>` anything else the new strip should carry:

```tsx
<DragProvider splitConfig={{ gap: 6 }}>
```

The new strip also takes the `reorder`, `touchScroll`, and `drop` keys of the
container it splits, under `splitConfig`, so its two panes drag and split the
way their old parent's children did. In a container with `allowsPinning: false`
the new strip takes no pins either. `store.splitInto` called directly always
makes a strip that takes pins.

A dropped pane lands bare in the new strip. To put it in a container of its own,
as Golden Layout puts a dropped tab in a one-tab stack, name that container in
the splitting container's `drop.wrap`:

```ts
config: {
  drop: {
    split: true,
    wrap: { strategyId: 'stack', config: { headerSize: 24 }, autoPrune: true },
  },
}
```

A pane that already has that strategy, such as a whole stack dragged by its
band, is placed as it is. The wrap is part of the drop's one undo step, and its
id comes from `makeStackId`. When a split needs two wrappers, custom
`makeStackId` and `makeSplitId` callbacks can receive the other wrapper's
reserved ID as an optional argument. If the two IDs still collide, the
split uses a generated ID. A stack made this way is held to the dropped
pane's `hints.minSize` plus room for its tab band, so the pane keeps its own minimum.

A stack is itself a drop target, so it would take every drop over it before
its parent could split it. So a stack that does not split gives the point up:
when the cursor is over the pane it shows and in the outer quarter of the
stack along either axis, the nearest enclosing container whose `splitOnDrop`
asks for a split there takes the drop. Over the tab band or the middle of
the stack, a dropped tab joins the stack. Other nested
containers keep their own seams, so a reorder strip inside a splitting one
still takes an insert at either end.

A prospective split lays the destination out as if you had already released:
the pane under the cursor shrinks to the half it will actually get, the dragged
pane's rect fills the other, and a `div.windease-split-preview` marks that half.
Both halves come from running the strategy the new strip will be created with —
`splitConfig` included — so what you aim at is what you get.

```tsx
<Container splitOnDrop splitPreview="layout" />   // default
<Container splitOnDrop splitPreview="element" />  // shade only, pane stays put
<Container splitOnDrop splitPreview="none" />     // draw your own
```

The stylesheet gives the element a subtle default; restyle it through that
class, or pass `splitPreview="none"` and draw your own from `hover?.intent` in
`<DragProvider dragOverlay>`'s context. `'none'` suppresses both the shade and
relayout. The mode applies to every split this container resolves, including one
onto a pane of a nested container, whose own `splitPreview` is not read.
`'element'` is the earlier behavior,
kept for a consumer whose panes are too expensive to lay out on every hover.

`splitOnDrop` and `stackOnDrop` are independent. With split on and stack off the
centre of a pane still inserts — edges split, everything else inserts — which is
what a consumer without tabs wants.

`<Zone>` and `<Panel container={…}>` take the same two props, plus
`splitPreview`, `dropIntent`, `acceptPolicy`, `scrollRef` and `edgeScroll`,
gated by `acceptsDrops` — the
presets run the same hit-test `<Container>` does and preview the same way. A
preset places its children, so the row also opens the gap an insert would leave,
and the pane in flight renders transparent while the drag ghost stands in for
it. A preset with no layout of its own — a flow zone, or one whose strategy is
not registered — draws neither: with CSS arranging the children there is no
geometry to displace.

A pane a preset declares in JSX cannot be re-parented by a drop: JSX owns the
node's lifetime, and a preset can only host a node it created itself. The store
move goes through, but the destination does not draw the pane. A source zone that
places its children keeps the pane mounted and hidden until it moves back. One
laid out by CSS flow keeps showing it, without that zone's flow order or depth.
Where a drop may stack or split, register the panes on the store and render them with
`<Zone renderImperative>` or a container `<Panel renderImperative>` — the boxes
they place are harvested by the hit-test
like any other child.

See the **Drop on edge / Split on drop** and **Declarative / Drop intent**
stories.

## Floating chrome over a tiled zone

`floatingStrategy(inner?)` places items marked `floating` free over the
container, and hands everything else to the strategy it wraps. The inner
strategy gets the **full** container — a floating panel reserves no space.
With nothing to wrap, every item floats, marked or not.

```ts
import { floatingStrategy, gridStrategy } from 'windease';

const strategies = { board: floatingStrategy(gridStrategy) };
```

An item floats through its placement bag, alongside the corners it may snap to:

```ts
store.patchPlacement(panelId, { floating: true, snapCorners: ['bottom-left', 'bottom-right'] });
```

| Config | Default | Meaning |
| --- | --- | --- |
| `inset` | `12` | px from the corner a snapped item rests at |
| `snapThreshold` | `12` | per-axis px within which a corner captures |
| `defaultAnchor` | `'bottom-left'` | corner a newly floated item seeds at |
| `handleSize` | `0` | height of the drag band; `0` makes the whole item the handle |
| `snapToPanes` | `false` | also snap to the corners of the panes the inner strategy placed |
| `snap` | `'corner'` | `'fill'` makes a dropped item fill the pane under the pointer instead |
| `inner` | — | the inner strategy's own config, such as `{ cols: 3, gap: 8 }` for a grid |

The inner strategy's keys go under `inner`, so they cannot collide with the
wrapper's and are checked against the inner strategy's own spec, a typo there
traced as `inner.gapp`. A config with no `inner` hands the inner strategy the
whole flat config, as before; beside `inner`, a flat inner key is ignored, and
traced as such. `desktopStrategy(inner)` reads its icon layer's config the same
way.

Snapping is live during the drag — there is no drag-end event — so the item
follows the pointer, sticks on reaching a corner, and lets go once the pointer
travels `snapThreshold` past it. Un-snapping therefore moves the panel up to
`snapThreshold` px at once.

With `snapToPanes`, every pane the inner strategy placed offers its four corners
too, and the item remembers which pane it caught — so it rides that pane through
a resize or a reflow, and stays at its last snapped position if the pane goes away.
The nearest corner wins when a pane's and the container's coincide. It costs one
extra inner layout pass per drag event, which is why it is off by default.

`snap: 'fill'` is FancyZones: the inner strategy's panes are zones, and an item
dragged over one fills it, resized to the pane's rect. The binding is by pane
id, in the strategy's state, so the item follows its pane through a resize or a
reflow. Drag it off every pane, or let its pane go away, and it returns to its
own size at its free position, with the grab point kept in proportion under the
pointer. Under `'fill'` nothing snaps to a corner, and the same extra inner
layout pass runs per drag event.

**The handle covers what it sits on.** An affordance is an interactive element
at its own rect, so at the default `handleSize` of `0` the panel's own buttons
and links cannot be clicked. Either give it a title-bar band, or turn the
built-in handles off and dispatch the drag yourself:

```tsx
<Container affordances={false} … />;

layout.dispatchAffordance({
  affordanceId: `floating:drag:${panelId}`,
  kind: 'drag',
  payload: { dx, dy },
});
```

One limit: an item with neither a measured `natural` size nor
`hints.preferredSize` is withheld into `unplaced` rather than placed at zero
size.

Floating items receive increasing `z` values in child order above the highest
tiled pane. Items with `placement.layer: 'top'` receive higher `z` values than
every other floating item, also in child order. [`desktopStrategy`](#desktop-windows) stacks every window by `z`.

A floating item's handle, and a desktop window's, is a tab stop: the arrow keys
move it one `affordanceKeyStep` at a time, through the same clamp and snap a
pointer drag gets, and a live region says where it landed. The strategy marks
such a handle with `travel: { x, y }` on its affordance, the two-axis
counterpart of `bounds`, so a host drawing its own handles knows which arrows
to bind.

See the **Floating** story for both handle modes.

## Desktop windows

`desktopStrategy(inner?)` places each window at its requested position and
sets its stacking depth from its paint rank. Items marked `icon` are tiled
underneath by `inner`.

```ts
import { desktopStrategy, shelfStrategy } from 'windease';

const strategies = { desktop: desktopStrategy(shelfStrategy) };

store.patchPlacement(windowId, { x: 120, y: 40 });
store.patchPlacement(iconId, { icon: true });
store.patchPlacement(windowId, { minimized: true });
```

A window's size is `placement.size`, else `natural`, else `hints.preferredSize`;
one with none is unplaced. A window with no `x` / `y` cascades from the top left,
and with `wrap` the cascade starts again there once the next window would leave
the desktop.
Positions are not clamped unless `clamp` says so: a window past the edge comes back
as `overflow`.

**Stacking is `z`.** Icons keep the depths their strategy assigns. Window
depth uses `placement.rank`, with ties in child order, starting above the icon
layer and its handles. `<Container>` and the presets turn a nonzero `z` into
`z-index`, and a 3D host reads it as depth. A window with `placement.layer: 'top'`
paints above the normal layer, so a dock or palette stays above a normal window.
`store.raise(windowId)` raises a desktop window within its layer by writing its
rank. The Depth control changes rank too. Both preserve cascade positions and
emit `node.placementChanged`.

`raise` in the container's config does it for you: `'focus'` raises a window
when it takes focus. With `'click'`, a pointer press or a keyboard move or resize also raises the window.
Each raise is a store mutation, in one transaction with the focus change that
caused it, so one undo step. A pinned window keeps its slot, and the
container's `lock.arrange` stops every raise in it. A window's own `lock.move`
does not: it keeps the window where it is on the desktop, not where it is in
the stack, so a move-locked window still comes to the front. Pin it to hold its
place in the stack. With `raise` set,
`<Container>` keeps each child in the DOM slot it first rendered in and stacks
by `z-index` alone, so the press that raises a window does not move the
element being pressed.

A container rendered in flow (`hints.render: 'flow'`) has no stack to move
through: its `childOrder` is the order CSS lays the panes out in. There a raise
leaves the order alone and writes the pane's placement `rank`, one above the
highest sibling's, so drops, keyboard moves and a reloaded snapshot all see
the row as it is drawn. `<Container>` and the presets render flow panes in
`childOrder` and give each a `z-index` from the ranks. A flow raise emits
`node.placementChanged`, not `node.reordered`; it is still one undo step with
the focus change and still stopped by `lock.arrange`, and a pin does not hold
a flow pane below its siblings.

A flow pane needs a box to be raised or reordered through CSS. A `<Panel>` styled
`display: contents` keeps its document position and paint order, because CSS
ignores `z-index`, `position` and `order` there; put that style on an element
inside the Panel instead.

| Config | Default | Meaning |
| --- | --- | --- |
| `minimize` | `'shade'` | `'shade'` rolls a minimized window up in place; `'icon'` hands it to the icon layer |
| `shadeHeight` | `28` | height of a shaded window |
| `iconWidth`, `iconHeight` | `64` | size a minimized window takes in the icon layer |
| `cascade` | `24` | offset between successive windows with no position |
| `drag` | off | `true` moves a window by its title band, `'x'` or `'y'` on one axis only |
| `handleSize` | `22` | height of the title band `drag` grabs |
| `clamp` | off | `'bar'` keeps each title band inside the desktop; `'all'` keeps whole windows inside where they fit |
| `minimizable` | off | shorthand for `controls: ['minimize']`; ignored when `controls` is set |
| `controls` | none | the click boxes each title band carries, in order: any of `'close'`, `'minimize'`, `'zoom'` |
| `controlsSide` | `'end'` | the end of the title band the `controls` boxes pack against: `'start'` or `'end'` |
| `overflowMode` | `'scroll'` | `'scroll'` reports windows past any edge as `overflow`, left and top included; `'clip'` reports none |
| `resizable` | off | `true` resizes a window from its edges and corners; a window's own `placement.resizable` overrides it |
| `edgeSize` | `6` | thickness of the edges `resizable` grabs; corners are twice it |
| `wrap` | off | `true` restarts the cascade at the top left once the next window would leave the desktop |
| `iconFrom` | `'top-left'` | the corner the icon layer fills from: `'top-left'`, `'bottom-left'`, `'top-right'` or `'bottom-right'` |
| `inner` | — | the icon layer's config, such as `{ gap: 4, padding: 4 }` for a shelf; see [Floating chrome](#floating-chrome-over-a-tiled-zone) for the flat form |

With no `inner` there is no icon layer: icons are unplaced, and `minimize: 'icon'`
shades instead, with a `layout` trace. A shade standing in for an icon that a full icon layer
left out draws beneath the open windows of its layer.

**Icon corner.** `inner` always lays icons out from the top-left, and `iconFrom`
mirrors the result into another corner, so any inner strategy works there.
`'bottom-left'` gives Windows 3.1's row along the bottom, filling rows upward;
`'top-right'` with a one-column inner strategy gives Mac OS 9's disks down the
right edge. The mirror covers the inner strategy's affordances, its overflow
(rows past the top come back as `overflow.top`), and the pointer deltas, preview
cursor and arrow-key direction it is handed back. On a flipped axis an inner
seam's value is reflected within its range, so it grows the way the seam moves
on screen and Home / End reach the ends they name.

**Dragging.** With `drag` set, each window gets a `drag-xy` affordance (`drag-x`,
`drag-y`) over its top `handleSize` pixels, and dragging it writes `x` / `y` into
the window's placement. A window's own `placement.drag` overrides the config, so
`drag: false` there pins one window. A window with `lock.move` does not move. Pass
`affordances` to the container to render the bands; the chrome draws the title
bar under them.

**Clamping.** `clamp` applies when a window is placed, not only when it is
dragged, so a layout saved on a larger screen comes back reachable; the stored
`x` / `y` change only when the window is next dragged. Under `'bar'` the band is
kept inside horizontally and its top within `[0, h - handleSize]`, so the body
may hang off the bottom. An axis a window cannot fit on pins it to the left or
top edge.

Resizing ignores `clamp`: a dragged edge always stops at the desktop's border
(or where it already is, if past it), so a window can be moved off screen but
not grown off it, as on macOS. Kept that way on purpose (2026-10-26): an
unclamped edge with no `maxSize` would have no maximum to report.

**Window controls.** `controls` lists the click boxes each title band carries,
in order, and `controlsSide` the end they pack against: `controls: ['close',
'minimize', 'zoom'], controlsSide: 'start'` gives macOS's stoplights. Each box is a
`handleSize` square, narrower when the band cannot fit them all. The built-in
renderer draws each as an empty `<button>` named for what it does — "close Mail",
"minimize Mail" — so it takes the keyboard and a screen reader's name, and the
chrome draws the glyph beneath. A window's own `placement.controls` overrides the
list, and `placement.controls: []` turns them off on that window. With neither
set there are no boxes, and `minimizable: true` is the older spelling of
`controls: ['minimize']`.

- **Minimize** flips the window's `placement.minimized`. A window iconified under
  `minimize: 'icon'` gets one over its icon, so pressing the icon restores it.
  A temporary shade hold is stored in `placement.shadePosition`. Restore
  recovers each untouched saved coordinate and clears the record. An unmoved
  cascade shade returns to the cascade, while a moved one keeps its new position.
- **Close** does not remove anything: what closing means belongs to the app.
  It emits `node.closeRequested` with the window's `id` and `parentId`, and the
  host answers by hiding it, unregistering it, or asking first. The request
  requires the window to allow hiding and its entire subtree to allow
  destruction. Close is hidden when the window is locked against hiding
  or when any node in its subtree is locked against destruction.
  `requestClose(store, id)` sends the same request from a menu
  or a shortcut.
- **Zoom** fills the desktop, up to the window's `hints.maxSize`, and keeps the
  rect it replaced in `placement.zoomRecord`. Pressing it again puts the window
  back, and so does dragging its title band, which leaves the pointer at the
  same fraction of the restored band, as macOS does. A window resized or moved
  some other way since counts as unzoomed. Refused under `lock.move` or
  `lock.resize`; under `lock.resize` alone a drag only moves the zoomed window.

```tsx
useEffect(
  () =>
    store.events.on('node.closeRequested', ({ id }) => {
      if (confirm(`Close ${id}?`)) store.hideNode(id);
    }),
  [store],
);
```

**Resizing.** With `resizable` set, each window gets eight affordances inside its
border: `resize-y` on the top and bottom edges, `resize-x` on the left and right,
`edgeSize` thick, and `resize-xy` squares twice that on the corners. Dragging one
writes `placement.size`, and the left and top edges also write `x` / `y`, so the
opposite edge stays where it was. A window stops at `hints.minSize` (twice
`edgeSize` when it has none) and `hints.maxSize`, and a growing edge stops at the
desktop's edge unless the window is already past it. Each edge's `bounds` is its
position on its axis, so an arrow key moves it the way the arrow points. A window
with `lock.resize` does not resize, one with `lock.move` does not resize from its
left or top edge, and a shaded window has no edges. A window's own
`placement.resizable` overrides the config. The control boxes sit above the edges.

**Overflow.** Under the default `overflowMode: 'scroll'`, a window at `x = -1800` is
reported as `overflow.left`, so a scrolling wrapper can reach it (see
[When panes don't fit](#when-panes-dont-fit) for how the box makes room). `'clip'` reports nothing and
leaves clipping to the host's CSS.

## Repelled windows

`repelStrategy` places each item at the placement `x` / `y` it asks for, in child
order. An item that would come within `gap` of one already placed moves to the
nearest spot that keeps `gap` from all of them; with none within `drift`, it stays
where it asked and overlaps. The same items always land in the same places, so a
host that lays out on every change sees nothing jitter. The container is not
consulted: a pushed item can land outside it.

```ts
import { anchorOrigin, repelStrategy } from 'windease';

const strategies = { repel: repelStrategy };
store.updateContainerConfig(zoneId, { gap: 8, drift: 120 });

// Ask for the middle of a 480×360 area; a second one asking the same is pushed clear.
const at = anchorOrigin('center', { w: 120, h: 72 }, { x: 0, y: 0, z: 0, w: 480, h: 360 }, 12);
store.patchPlacement(toastId, { x: at.x, y: at.y });
```

`anchorOrigin(anchor, size, within, inset)` is where a block of `size` rests at one
of `ANCHORS` — the four corners, `inset` px in, or `center`, where the inset is
ignored. The corners match `cornerOrigin`. Size comes from `placement.size`, else
`natural`, else `hints.preferredSize`, as on the desktop; an item missing a size or
a position is unplaced.

## Pages

`pageStrategy(inner)` shows one page of a container's children at a time and
hands that page to `inner`. It does two jobs, picked by `mode`:

- **`'assigned'`** — virtual desktops. A child's page is its `placement.page`,
  zero-based; a child without one is on page 0. There are `pages` pages, or
  more if a child names a later one.
- **`'flowed'`** — pagination. Children fill page 0 until `inner` has no room,
  then page 1, in child order. `inner` has to be one that honors
  `overflowMode: 'unplaced'` (`strip`, `grid`, the packers); page sets it.
  Once a prefix of the page fits and a longer prefix is refused, every
  longer prefix must also be refused. Short prefixes may be refused before
  the first fit, as in justified layout. A packer with `sort` can break this
  rule, so a page may end earlier than the fullest prefix that fits. Order
  the children directly to avoid the sort changing how earlier cards pack.

```ts
import { desktopStrategy, gridStrategy, pageStrategy } from 'windease';

const strategies = {
  desktops: pageStrategy(desktopStrategy()),
  launcher: pageStrategy(gridStrategy),
};

// Four desktops with a 28px switcher along the bottom.
{ strategyId: 'desktops', config: { pages: 4, bar: 28 } }
// App-grid pages; grid's own config goes under `inner`.
{ strategyId: 'launcher', config: { mode: 'flowed', bar: 28, inner: { cell: { w: 96, h: 72 } } } }

store.patchPlacement(windowId, { page: 2 }); // send a window to desktop 3
```

Children on other pages come back `unplaced`, and every child's page comes
back as the `page` channel, so a host can label a window's desktop.

**Switching.** The page shown is `container.state.page`. With `bar` set, page
emits one `click` affordance per page across the bar, named "Page 2 of 4" and
carrying `meta: { page, count, current }`; pass `affordances` to the container,
and draw the switcher beneath them from the same meta. Anything else — a
keyboard shortcut, next and previous buttons — sends a command:

```ts
<Container
  parentId={desktopsId}
  affordances
  overlay={(layout) => <Switcher layout={layout} />}
/>

// inside Switcher
layout.command({ type: 'next' }); // or 'prev', or { type: 'page', to: 2 }
```

`next` on the last page and `prev` on the first stay put. Both paths write
container state, so a switch is an undo step, and both are refused under
`lock.arrange`. A headless host calls `host.command(cmd)` on its
`ContainerHost`.

**Arriving windows.** `placement` survives a move, so a window dragged in from
another page container would keep that container's page number. In assigned
mode page writes the page shown onto it instead, in the same undo step as the
move. That happens only while the container is rendered (or has a
`ContainerHost`); a child registered with a `page` keeps it.

**Drops in assigned mode** are judged against the page shown. `inner`'s
`canAccept` sees that page's children plus the one arriving, so a full page of
a capped grid turns a drop away while another page has room, and with
`drop: { cell: true }` the card lands in the free cell under the pointer on
that page. In flowed mode a drop is a position in the order, so neither
applies; `accepts.max` still caps the total in both.

| Config | Default | Meaning |
| --- | --- | --- |
| `mode` | `'assigned'` | `'assigned'` reads `placement.page`; `'flowed'` fills pages in child order |
| `pages` | `1` | assigned only: the fewest pages there are |
| `bar` | `0` | pixels reserved for the switcher; `0` emits no switcher affordances |
| `barSide` | `'bottom'` | `'top'` or `'bottom'` |
| `inner` | `{}` | `inner`'s own config |

Not handled: dropping a window on a page's switcher to move it there, and
sliding between pages — other pages are unplaced, not laid out off-screen.
Every drop is accepted, whatever `inner`'s capacity. See the **Pages** story.

## A strip of panes that remembers its sizes

`<PaneStrip>` is an app's rail, stage, and sidebar, or a sidebar's stack of sections: panes in a row or a stack, with a
seam between each two. It needs no `Provider`, store, or strategy registry around it.

```tsx
const [sizes, setSizes] = useState(() => load());

<PaneStrip
  axis="x"
  sizes={sizes}
  onSizesChange={(next) => { setSizes(next); save(next); }}
  panes={[
    { id: 'rail', title: 'Rail', size: 240, min: 180, content: <Rail /> },
    { id: 'stage', title: 'Stage', fill: true, min: 320, content: <Stage /> },
    { id: 'side', title: 'Sidebar', size: 300, min: 200, hidden: !open, content: <Side /> },
  ]}
/>
```

The `fill` pane takes whatever the others leave, at every width. The rest hold the size they were dragged to, and
`onSizesChange` reports every dragged size by pane id once the pointer or the arrow key comes up. Leave out `sizes` and
the strip keeps its own while it is mounted. `unit="share"` counts sizes as fractions of the strip rather than pixels;
`min` and `max` are pixels either way.

A `hidden` pane stays mounted and comes back at the size it had. A `folded` one is as large as its content, such as its
header, and opens again at the size it had; the seams beside it trade across it. In a strip too short for every size, a drag leaves the panes it didn't move
where they were drawn, and they grow back as the strip does.

For panes that move between containers, nest, or live in a store of yours, build the strip from `<Zone>` and `<Panel>`,
as the next section describes.

## Resize

Pass `affordances` to `<Container>`, `<Zone>` or `<Panel container={...}>` to
render `stripStrategy`'s interactive gutters — `resize-x-<childId>` / `resize-y-<childId>`, one after every
non-last child. Dragging one writes an explicit pixel size straight to
`membership.placement.size`, which round-trips through snapshot/hydrate as an
ordinary node field — no separate strategy state. Per-child `hints.minSize`
is honored as a pixel floor so manual gutter drags can't push a panel below
its declared minimum, and `hints.maxSize` as a ceiling so a pane can't grow
past it (on initial layout, explicit sizing, and gutter drags).

A nested container is also held to what the panes inside it need, so a gutter
outside it stops where they would pass their own limits. Along a strip the
panes' limits add up with the gaps and padding; across it, and in a stack, the
largest floor counts. A strip has a ceiling only when every pane in it does.
Nothing is copied onto the container, so changing a pane's hints, hiding it, or
moving it out moves the stop. `hints.minSize` and `hints.maxSize` set on the
container itself still count, and a floor wins over a ceiling. A strip that
scrolls, overlaps, or withholds panes limits nothing along its axis, and neither
does a grid or a desktop. A custom strategy joins in by answering `limits`:

```ts
limits({ items, options }) {
  const widest = Math.max(0, ...items.map((item) => item.hints?.minSize?.w ?? 0));
  return { min: { w: widest + 2 * (Number(options.padding) || 0) } };
}
```

The default
4px gutter ships with a 12px-wide hit area, including the default 4px
`affordanceHitPad` on each side.

To pin a pane to a fixed pixel extent along strip's main axis, set
`placement.size` via `store.patchPlacement(id, { size: { w } })` (or `{ h }`);
siblings without an explicit size of their own share the remainder. Combine
with `hints.maxSize` for an "auto up to a cap" pane. `store.split(id, input)`
builds the nested `stripStrategy` groups a multi-pane layout needs; see
`docs/concepts.md`.

A seam drag writes `placement.size` to the store. If you declare `placement`
on a preset instead, **you** own it: the prop is reconciled on every render, so
a drag would be reverted on the next one. Say so with `onPlacementChange` and
the gesture hands you the bag it would have written, leaving the store alone:

```tsx
const [h, setH] = useState(200);

<Panel
  id={a}
  placement={{ size: { h } }}
  onPlacementChange={({ size }) => {
    if (size && typeof size === 'object' && 'h' in size && typeof size.h === 'number') {
      setH(size.h);
    }
  }}
/>
<Panel id={b} />  {/* uncontrolled — its own drags commit as usual */}
```

Controlled and uncontrolled panes mix freely in one row. A seam that buries
a pane by hiding it puts the row's sizes back through the same path, so a controlled
pane hears about that too. Without React, the same thing is
`host.registerPlacementControl(id, commit)`, and `host.writePlacement` is the
write that respects it.

An exact proposal or a placement written synchronously inside the commit
callback counts as the owner's answer for drag cancellation. If an owner
clamps or otherwise changes the proposal and writes it later, call
`change.acknowledge?.(placement)` with the placement it commits. Each
proposal has its own acknowledgement, including in React's
`onPlacementChange`. A keyboard move is announced where the owner put
the pane, including a clamp that lands in a later render: the owner's first
change to the placement answers the key, acknowledged or not.

Gutters are operable from the keyboard. Each renders as `role="separator"`
carrying `aria-orientation` and `aria-valuenow` / `aria-valuemin` /
`aria-valuemax`, named after the panes it moves. Arrow keys along its
orientation step by `affordanceKeyStep` (8px by default) and `Home` / `End`
jump to the reported bounds; the perpendicular arrows are left alone so pane
navigation still works while a gutter holds focus.

Every gutter is a tab stop, which is the WAI-ARIA window-splitter pattern and
gets tiring in a dock of many panes — `affordanceTabStops={false}` keeps the
ARIA and drops the stops. It covers every affordance the container draws, so a
desktop's minimize and close buttons and a page bar leave the tab order too.

Under `resizeMode: 'neighbor'` a step is bounded by the pair, so a pane can
stop moving because its *neighbor* hit a limit while it is nowhere near its
own. `aria-valuenow` reflects where it actually landed; the value itself is
never narrated to a live region.

### Refusing a split below the floors

A split that flattens into a same-axis strip parent keeps that parent's
configuration. It ignores the split's `config` option.

`strict` on `store.split` or `store.splitInto` refuses a split whose panes
could not all stay at or above their floors, the way tmux answers "no space
for new pane" and Emacs refuses to split below `window-min-width`. The store
keeps no geometry, so the call carries the extent the host last laid the node
out at, and optionally a floor for every pane the split makes:

```ts
store.split(paneId, {
  direction: 'x',
  groupId,
  newIds: [newId],
  strict: { size: { w: 300, h: 400 }, minSize: { w: 120, h: 80 } },
});
```

Each pane's floor is the larger of `strict.minSize` and its own
`hints.minSize`, or for a container, what the panes inside it need. Pass the host's measurements in `strict.naturalSizes`, a
read-only map from pane IDs to sizes, when a pane uses content sizing.
The check runs the arithmetic the new container will: along a
strip, every floor plus the gaps and padding must fit, and the largest floor
must fit across it; a grid's cells are equal, so the largest floor must fit
one cell. A refusal throws `NoSpaceError` (`code: 'no-space'`), naming the
axis, the pixels needed and the pixels available, before anything is changed.
`splitInto` checks the two panes against the onto-pane's slot. Drop-driven
splits pass no `strict`.

A strict split that flattens into a same-axis strip checks the split pane's slot
budget and, when the viewport is known, the floors in the resulting row. This
applies to wrappers and registrations that use the built-in strip layout.
A row with its own layout judges the split in its viewport when known, or lays out the split
panes within the supplied slot when no viewport is available. Pass the row's
viewport as `strict.rowSize` to judge the whole row: a
split passes when an automatic sibling, or the rest of a row with shares, can
give up the room, and is refused when the row would grow past an edge (unless
it scrolls), push a sibling out, or take one below a floor it met before.
Include content-sized siblings in `naturalSizes`.

See the **Split operation** story, with **strict** checked.

### Sizing panes by share

`placement.size` is pixels, so a layout saved on a big screen is squeezed on a
small one, and a pane without a stored size gets whatever is left — often
nothing. `placement.share` stores a fraction of the row instead, the way i3,
Golden Layout and Emacs do, and keeps its proportions at any width:

```ts
store.patchPlacement(nav, { share: { w: 0.2 } });
store.patchPlacement(editor, { share: { w: 0.5 } });
store.patchPlacement(inspector, { share: { w: 0.3 } });
```

A share is per axis, like `size`: a row reads `w` and a column reads `h`, so a
pane moved from a row into a column does not read its width share as a height.
A bare number, `{ share: 0.2 }`, applies to whichever axis reads it.

One row can mix all three kinds of pane:

1. Panes with a pixel `size` (or a measurement) take theirs first.
2. Shared panes split what that leaves, in proportion. Beside panes with
   neither, a share is a fraction of it — `0.25` is a quarter — and shares
   summing past 1 are scaled down to fit. With no such pane, the shares are
   scaled to fill it, so `1` and `3` read as a quarter and three quarters.
3. Panes with neither split the rest equally. When the shares leave them less
   than the mean share in all — shares of `0.5` and `0.5` leave nothing — each
   takes the mean share instead, and the row is scaled to fit. That is how a
   pane moved in with no share for this axis gets room, as i3 gives a moved
   window an equal share.

`hints.minSize` and `hints.maxSize` bound a shared pane like any other. Space a
capped share gives up goes to the panes with neither, or, in a row with none,
to the shares that are not capped. It is left empty only when every share is at
its cap (see [`justify`](#when-panes-leave-room)). A `size` on the main axis outranks a `share` on the same pane. A
share that is not a positive, finite number is ignored and traced under
`layout`.

A seam drag on a row holding any share writes shares back: each pane it resizes
stores its new extent as a fraction of what the pixel panes leave, so the row
stays proportional and the seam still moves by exactly the drag. A pane that
already asks for pixels keeps getting `size`. The drag writes its own axis and
keeps the other. A pane dragged to nothing stores a 0px `size`, which outranks
its share, so it stays shut rather than taking the mean share.

Like `size`, a share is relative to the parent: `store.split` clears it from the
panes it wraps in a new group, and the group inherits the slot's share.
A split that adds siblings beside a pane keeps its size and share.

### Letting one pane fill the row

A seam writes a size to the panes it resizes, so dragging the seam beside your main pane would fix its
width, and the row would stop filling when the window widens. Mark that pane with `placement.fill`:

```ts
store.patchPlacement(main, { fill: true });
```

It takes whatever the other panes leave, at every width. That outranks any `size`, `share`, or content
measurement of its own, and a seam beside it resizes only the other pane. Its `hints.minSize` and
`hints.maxSize` still bound it. Beside shares of `0.5` and `0.4` it gets the tenth they leave, not a mean
share. Panes with no size of their own split the rest equally with it, so a seam between two fill panes
has no travel. The seam after a capped leading fill pane has no travel while the row
has unused space.

When the row is squeezed, a seam between two sized panes leaves every other pane's stored size alone. A
seam beside the fill pane has to hold the others at the sizes they are drawn at.

Like `size`, it is relative to the parent and gated by `lock.resize`. Only a strip reads it.

### Saving sizes when a drag ends

`node.placementChanged` fires on every move of a drag. `seam.resized` fires once, when the pointer comes up
or the arrow key does:

```ts
store.events.on('seam.resized', ({ resized }) => {
  for (const id of resized) save(id, store.truth.getPlacement(id).size);
});
```

`resized` lists the panes whose size the user changed, and `held` those the seam wrote only to keep them
where they were drawn. Read from `store.truth`: under a `throttle`, `getNode` can still show the size from
before. A drag canceled by Escape or a lost pointer puts everything it wrote back, and isn't reported.
Neither is one that ends by hiding a pane, which puts the sizes back too. Hiding a pane from the keyboard is
reported when keys before it were: Enter puts back sizes you may already have saved. A controlled pane
that accepts its size after completion is reported when its answer reaches the store. A drag cut short because its panes
changed, its seam went away, or a lock taken mid-drag forbids putting them back keeps the sizes it reached, and is reported. A grid's tracks live in the
container's config, so for those both lists are empty and `parentId` names the grid.

### Sizing panes in steps

`step` on a strip's config sizes every pane in whole multiples of it, the way
tmux and Emacs size panes in character cells:

```tsx
<Zone id={zoneId} strategyId="strip" config={{ axis: 'x', fill: true, step: 12 }} />
```

Each pane rounds to the nearest step, never under a floor it wasn't already
stored under. The rounding leaves a remainder: a 725px row of 12px cells is
five pixels over. The last pane with no pixel `size` of its own takes it (the
last pane, if every pane has one), so the row fills exactly as it would
without a step.

A seam drag lands on the whole step nearest the pointer, and its
`aria-valuemin` / `aria-valuemax` narrow to whole steps. Each arrow press moves
it one step, whatever `affordanceKeyStep` says. `gap` and `padding` are not
stepped, so set them to multiples of the step if pane edges should sit on a
cell grid. A step that is not a positive number is ignored and traced under
`layout`.

Without React, a stepped seam needs the pointer: see
[Dispatching a seam drag yourself](#dispatching-a-seam-drag-yourself). A few
pixels of `dx` round to nothing.

### Dispatching a seam drag yourself

A strip seam follows the pointer, not the sum of its moves. Push it past a bound
and it waits there until the pointer comes back; refuse its writes from
`onPlacementChange` and each proposal still covers the whole drag. The built-in
handle does this for you. A host that sends its own drag events gives the seam's
target as `payload.point` less `payload.grabOffset`, the pointer's distance from
the seam's center when it was pressed. Leave `grabOffset` out and the seam centers
on `point`. An event with only `dx` / `dy` moves the seam by that much.

For a desktop title drag, send `point` and the center-relative `grabOffset`.
Also send `grabRatio` with the press's fractions across the original title
rect. Its `x` keeps the horizontal grip on subsequent moves after unzooming.
Send how far down the title handle the press fell, as a fraction, in `handleGrabRatioY`
to keep the vertical grip when a zoomed window restores to a shorter title band.
For a desktop resize, get the edge from `desktopResizeEdge(affordance.id)` and
its anchor from `desktopResizeAnchor(edge, affordance.rect, paneRect)`. Send
`edgeGrabOffset` as the press point minus that anchor, alongside the current
`point`. This keeps the pointer attached to the pane edge as the handle changes
thickness. A delta-only event moves the window or edge by `dx` / `dy`.

### Zooming one pane

`zoom` on a strip's or stack's config names a child that fills the container,
the way tmux's prefix-z, Blender's Ctrl+Space and i3's fullscreen do. The
other children go to `unplaced`, so they are not rendered, and they keep their
`placement` untouched: clear `zoom` and the row comes back exactly as it was.

```ts
store.updateContainerConfig(zoneId, { zoom: editorId }); // zoom in
store.updateContainerConfig(zoneId, { zoom: undefined }); // and back out
```

A zoomed strip child takes the container inside `padding` and emits no seams.
A zoomed stack child covers the `headerSize` band as well, so hide or overlay
your tab strip while `zoom` is set. `activeId` is left alone for when zoom
clears. A `zoom` naming no visible child is ignored, and traced under
`layout`; it stays in config, so a hidden child zooms again when shown.

Zoom lives in config, like stack's `activeId`, so a snapshot or preset carries
it and `lock.arrange` guards it.

### Burying a pane

A neighbor seam can bury the pane it is pushed into rather than clamp at its
floor. With `overshoot: 'destroy'`, pushing the seam past a pane's floor and
continuing to push arms the gesture; releasing there closes that pane.
`buryThreshold` is how many main-axis pixels past the floor that takes — 24 by
default.

```tsx
<Zone
  id={zoneId}
  strategyId="strip"
  config={{ axis: 'x', resizeMode: 'neighbor', overshoot: 'destroy' }}
/>
```

Off by default, because the gesture deletes a pane with no confirmation step.
It is ignored under `resizeMode: 'redistribute'`, which has no single pane to
name. Whichever pane's floor breaks is the one closed: the neighbor when the
seam is pushed toward it, the dragged pane when it is pushed the other way.

While the gesture is armed, both that pane and the seam carry
`data-bury-armed`. `styles.css` gives them a visible default — a hatch on the
pane and a thickened seam, both from `currentColor` — because the point of no
return cannot wait on consumer CSS. Override the two selectors to restyle:

```css
[data-node][data-bury-armed]::after { /* the pane about to close */ }
.windease-affordance-hit[data-bury-armed] > [data-affordance]::after { /* the seam */ }
```

`Escape` cancels mid-drag and puts the panes back, and a cancelled pointer never commits. From the
keyboard, arrow the seam past the floor to arm it and `Enter` to commit;
`Escape` or arrowing back cancels, and `End` still jumps to `aria-valuemax`
without ever destroying. For an unbounded seam, assistive technology gets the current size in pixels and `End` leaves the size in place. Arming is announced in a polite live region.

A pane locked with `lock: { destroy: true }` — or holding any descendant that
is — never arms; its seam still resizes down to the floor. The destroy runs in
one transaction, so a host recording history per transaction gets a single undo
step.

Without React, `trackBury` is the whole decision: give it the affordance's
`bury` and `bounds`, this move's main-axis delta, and the overshoot it returned
last time, and it answers whether the gesture is armed and on which node.
`destroyBlockedBy(store.truth, id)` is the lock check to pass it. `commitBury(store,
affordance, victimId)` carries out the release.

#### Hiding instead of closing

`overshoot: 'hide'` arms the same gesture but hides the pane on release
instead of destroying it, the way VS Code closes a sidebar dragged shut.

```tsx
<Zone
  id={zoneId}
  strategyId="strip"
  config={{ axis: 'x', resizeMode: 'neighbor', fill: true, overshoot: 'hide' }}
/>
```

The drag has already squeezed the pane to its floor by the time it arms, so a
hide first puts every pane in the row back at the size it had when the gesture
began, then hides the victim. The rest re-lay out without it, and
`store.showNode(id)` brings it back with the row exactly as it was. Both
happen in one transaction. Nothing is destroyed, so a `destroy` lock does not
stop the gesture arming. The live region says the pane "will hide".

A pane that must stay, like VS Code's editor, takes `lock: { hide: true }`. The
strip leaves it out of the bury, so pushing a seam into it clamps at its floor
as an ordinary resize does, and `store.hideNode` refuses it with `LockedError`
unless passed `{ force: true }`. `lock: true` does not set `hide`; name it.

A host driving seams itself calls `captureSeam(store, affordance)` when the
gesture begins and passes the result to `commitBury` as its fourth argument.
Without it, the pane is hidden at the size the drag left it. To cancel like the
built-in handle, create a log with `createDragLog()` at the press, pass it as the
sixth argument to `dispatch` on each move, and call
`restoreSeam(store, before, undefined, log)` on cancellation. The log lets
cancellation preserve application changes that happened during the drag.

#### Drawing your own seam

A function passed to `affordances` replaces the built-in handle, and takes over
its gesture. `useGesture` (from `windease/react`) gives that component the same
lifecycle the built-in handle runs: `begin` on the press, `offer` what
`trackBury` armed on each move, then `release` to commit or `cancel`. The
gesture checks locks through `permits`, announces through `describe`, and
cancels itself if the component unmounts mid-drag. Pass `settle` as below, and a release inside an
outer `store.transact` calls `onEnd` once that call settles: `'commit'` if the change stands,
`'cancel'` if it was rolled back. Without `settle`, `onEnd('commit')` comes at once.
When a child starts its owner's gesture from an effect, call `begin()` from
`useEffect`. React can run the child's layout effect before the owner
reconnects the gesture.
`startPointerSession` follows the press itself, off the window, so a seam that
moves, unmounts, or stops an event from propagating cannot strand the drag. It
calls `move`, then exactly one of `release` or `cancel`, and has let go of every
listener by then. Escape, `pointercancel`, a lost capture, the window blurring,
its page going away, and a release nobody saw all cancel. While active, the
session prevents native drag and text selection on its window and in the
shadow roots enclosing the press or any capture target. Use `nativeDrag: 'caller'` to supply your own policy.
Outside React, `new Gesture(options)` is the
same object.

The renderer also owns completion events. Emit `seam.resized` through
`store.events` once for each resize whose changes remain, with the affordance
and parent ids and the panes resized or held. For keys, report on keyup or blur.
A drag cut short by a disappearing seam reports the sizes that remain. Skip
the event when cancellation restored the sizes or the gesture changed nothing.

```tsx
function Seam({ affordance, dispatch, onArm, onActive }: AffordanceRenderArgs) {
  const store = useStore();
  const overshoot = useRef(0);
  const dragLog = useRef<DragLog | undefined>(undefined);
  const before = useRef<SeamCapture | undefined>(undefined);
  const [gesture, { armed }] = useGesture<NodeId>({
    name: `seam ${affordance.id}`,
    permits: (id) => destroyBlockedBy(store.truth, id) === null,
    commit: (victim) => commitBury(store, affordance, victim),
    settle: (done) => whenTransactionSettles(store, done),
    onArm, // marks the pane a release would close with data-bury-armed
    onEnd: () => {
      onActive(false);
      overshoot.current = 0;
    },
  });
  const move = (dx: number) => {
    dispatch({ affordanceId: affordance.id, kind: 'drag', payload: { dx, dy: 0 } },
      undefined, undefined, undefined, undefined, dragLog.current);
    const b = affordance.bounds!;
    const next = trackBury({ bury: affordance.bury!, overshoot: overshoot.current,
      delta: dx, atMin: b.atMin, atMax: b.atMax, canDestroy: () => true });
    overshoot.current = next.overshoot;
    gesture.offer(next.armed ? (next.candidateId as NodeId) : null);
  };
  // onPointerDown: after gesture.begin(), call onActive(true) and
  // before.current = captureSeam(store, affordance);
  // dragLog.current = createDragLog();
  // const session = startPointerSession(e, {
  //   targetWindow: e.currentTarget.ownerDocument.defaultView,
  //   move: (ev) => move(ev.clientX - lastX),
  //   release: () => gesture.release(),
  //   cancel: (reason) => {
  //     gesture.cancel(reason);
  //     if (before.current) restoreSeam(store, before.current, undefined, dragLog.current);
  //   },
  // });
  // session.capture(e.currentTarget);
}
```

Passing the renderer's `onArm` through marks the armed pane with
`data-bury-armed`, as the built-in handle does; the seam's own armed look is
yours to draw. Call `onActive(true)` when a pointer drag starts and
`onActive(false)` when it ends so the resized panes follow the pointer without
settle animation. The **Custom seam** story includes the keyboard path.

#### Dragging a hidden pane back

Under `overshoot: 'hide'`, every hidden child of the strip leaves a handle in
the row, `reveal-x-<id>` or `reveal-y-<id>`, over the place the pane would
open. Dragging it 24px the way the pane opens arms it, and releasing there
shows the pane at the size it was hidden with. `buryThreshold` sets the
distance. `Escape` cancels, and so does dragging back inside the threshold.

The handle is a button named "show" and the pane's name. Enter or Space shows
the pane outright; a pointer click does nothing. While armed it carries
`data-reveal-armed`, which `styles.css` thickens the way it thickens an armed
seam, and a polite live region says the pane "will show".

A handle sits just past the seam before its slot, so that seam can still be
grabbed. A pane hidden at the end of a row that fills its container has no
room to open into, so its handle sits inside the end and opens backward.

The handle appears for any hidden child, whatever hid it. A pane the host
hides with a declared `hidden` prop is shown by the drag and hidden again by
the next render, so leave `overshoot: 'hide'` off a strip whose hidden panes
are not the user's to bring back.

Without React, a strategy receives the hidden children as `hidden` beside
`items`, each with the count of visible items `before` it, and
`runStrategyForContainer` fills that in. `trackReveal` is the decision, fed
`affordance.reveal`, this move's delta and the travel it returned last time;
`commitReveal(store, affordance, parentId, lifecycle)` carries out the release.
Pass the handle's container ID and the hidden pane's lifecycle from
`store.truth.getNode(id)` at press time so a moved or replaced pane stays hidden.

### Grid seams

`gridStrategy` takes `resizable: true` and emits the same affordances, except
they write `placement.span` — **cell counts, not pixels**, so an extent moves a
whole cell at a time and `aria-valuenow` reads as a column or row count. A
keyboard press moves exactly one cell, because the affordance reports its own
`bounds.step` rather than taking the container's pixel default.

```tsx
<Zone id={zoneId} strategyId="grid" config={{ resizable: true }} />
```

A grid packs rather than pairing, so there is no one neighbor a seam trades
with: growing an item costs whoever no longer fits. The reported maximum is
therefore the largest span at which every sibling is still placed — in a grid
with no `maxRows`, that means it grows a row rather than dropping anyone.

A seam appears wherever a span can move in either direction, including on an
item already spanning to the edge, so a grown item can always be brought back.
`span` is gated by `lock.resize` exactly as `size` is.

On an axis with [`tracks`](#tracks-of-different-sizes), `resizable` draws a seam
after each track instead, as a spreadsheet does, and the item seams on that
axis go. A pixel track's seam resizes it alone and the tracks after it move
over; a seam between two share tracks trades width between them. A share
track followed by a pixel track, or a share track that ends the list, has no
seam. A drag writes the whole list back into the grid's config with
`updateContainerConfig`, spelling out tracks before the dragged one that the
list left implicit. The seam is named "resize column 2", counted from one, and
is refused when the container's `lock.arrange` or any child in the track's
`lock.resize` is set. A drag stops at 8px.

## Workspace: seams between separate roots

Zones nested under one root already tile, with a seam between them: that is a
strip, and everything under [Resize](#resize) applies. `<Workspace>` is for
zones that are **separate roots**, placed by your own CSS — a sidebar in one
flex column and the main area in another, with whatever else your page puts
between them. Nothing in the store relates those roots, so no strategy can
draw a seam for them.

| You want | Nested under one root | Separate roots |
| --- | --- | --- |
| A seam between two zones | the parent strip emits it | a `seams` entry on `<Workspace>` |
| A zone that closes | `overshoot: 'hide'` on the strip | `overshoot: 'hide'` on the seam |
| One zone over the rest | `zoom` in the strip's config | `hints.zoom` on the root, or the `zoom` prop |
| Where a dragged size lives | `placement.size` | `hints.size` on the root |

```tsx
import { Workspace, WorkspaceRoot } from 'windease/react';

<Workspace
  className="shell"
  seams={[
    { before: sidebarId, after: mainId, axis: 'x', overshoot: 'hide' },
    { before: mainId, after: dockId, axis: 'y', sizes: 'after' },
  ]}
  zoom={zoomedId}
>
  <div className="shell-top">
    <WorkspaceRoot id={sidebarId} className="shell-sidebar">
      <Zone id={sidebarId} strategyId="strip" />
    </WorkspaceRoot>
    <WorkspaceRoot id={mainId} className="shell-main">
      <Zone id={mainId} strategyId="strip" />
    </WorkspaceRoot>
  </div>
  <WorkspaceRoot id={dockId} className="shell-dock">
    <Zone id={dockId} strategyId="strip" />
  </WorkspaceRoot>
</Workspace>
```

```css
.shell { display: flex; flex-direction: column; height: 100vh; }
.shell-top { display: flex; flex: 1 1 0; min-height: 0; }
.shell-sidebar { flex: none; width: 240px; } /* the size it opens at */
.shell-main { flex: 1 1 0; min-width: 0; }
.shell-dock { flex: none; height: 160px; }
```

`<Workspace>` renders one element and arranges nothing. It measures each
`<WorkspaceRoot>`, draws each seam in the gap between the two roots it names,
and writes a dragged size onto the root's box as an inline `width` or `height`.
The roots need not be its direct children.

A seam sizes one root and expects the other to take what is left. `sizes` says
which: `'before'`, the default, or `'after'` for a root on the far side of its
seam, like a dock under the main area or a sidebar on the right. Give the sized
root a CSS size to open at and keep it from flexing, as `.shell-sidebar` does —
a root that flexes treats the written size as a suggestion, and the seam stops
following the pointer. Give each stacked sized root its own CSS size too. An
unsaved root holds that measured extent even while a neighbor is resized.

The drag stops at both roots' `hints.minSize` and `hints.maxSize`, or at what the
panes inside them need. A root’s own size hints use workspace pixels. Child
limits are converted from the root’s layout pixels using its measured scale.
The seam is the same `role="separator"` a strip's is, with the same arrow, Home and End
keys. The size is stored as `hints.size` on the root, per axis, so a snapshot
carries it. Set it yourself, with `store.setHints`, to open at a saved size —
not through a `<Zone hints>` prop, which is re-applied on every render and
would undo the next drag. The prop's other keys, `minSize` and `maxSize`, are
safe to declare there.
When the window shrinks, a stored size is held to the room there is without
being rewritten, so it comes back when the room does. Sidebars beside the same
pane share what its `minSize` and `maxSize` leave them, in proportion to their
saved sizes, and one saved at zero takes only what the others have no room for.
Stacked sidebars in a shared track include their fixed margins in the space
they take. A headless host supplies that space through `WorkspaceInput.outside`.
A sidebar beside several panes stays within the limits of each. Where a floor
and a ceiling can't both be met, the floor wins.

Dragging a seam while sharing draws a sidebar smaller or larger than it was
saved also saves it at the size it is drawn at, so the seam follows the pointer
and the other sidebars hold still. A resize-locked sidebar is not saved. It
keeps the size it was last dragged to while the unlocked ones can give or take
the room, and is scaled only when they can't.

Hide the root on the other side of a seam and nothing is left to take the room
the sized root leaves. Its dragged size is then withheld, not cleared, and its
`<WorkspaceRoot>` carries `data-workspace-fill="w"` (or `"h"`) so your CSS can
give it the room — `.sidebar[data-workspace-fill~="w"] { flex: 1 1 0 }`. Show
the neighbor and the dragged size is back. `arrangeWorkspace` reports the same
thing as `fill` on the root.

`store.setLock(rootId, { resize: true })` freezes every seam beside that root:
the seam is not drawn, and a drag event for it writes nothing. The root keeps
the size it was last dragged to.

`overshoot: 'hide'` works as it does on a strip: push the seam past a root's
floor, keep pushing `buryThreshold` pixels, and release to hide that root, with
its size put back as the drag found it. A hidden root leaves a handle on its
neighbor's edge that drags it open again, and two hidden on one edge split it
between their handles; `store.hideNode(rootId)` and `showNode` do the same from
a button. `lock.hide` on a root keeps a seam from
hiding it, which is what you want on the area that should be left when the
rest close.

A root with `hints.zoom` set is laid over the whole workspace:
`store.setHints(rootId, { zoom: true })` zooms it and `{ zoom: undefined }`
puts it back. It is stored on the root, so a snapshot carries it. The others
stay mounted and keep their sizes, they are only out of view, and arrow-key
navigation does not reach into them. The `zoom` prop names the root instead,
for a host that keeps that state itself; it wins over the hint, and `null`
zooms none. Workspace measures its padding box and writes the zoomed root's
position and size inline. An ancestor with clipped overflow, paint containment,
or a clip path can still clip the root. To open an overflow frame for its
direct child while zoomed, apply:

```css
.frame:has(> [data-workspace-state="zoomed"]) {
  overflow: visible;
}
```

Roots in a workspace are still ordinary roots. Panels drag between them, and
under a `GeometryProvider` the arrow keys cross from one to the next, as in
[Keyboard navigation](#keyboard-navigation).

windease does not know which root is your main area or your dock; keep those
ids yourself. With them, moving a panel between roots and finding the one that
holds focus are each a line:

```ts
store.moveNode(panelId, mainId); // "promote to main", honoring locks and accepts
const focusedRoot = store.focusedId ? store.getRoot(store.focusedId) : undefined;
```

`store.getRoot(id)` returns the root a node sits under, or the node itself for
a root. Something that follows focus, such as a dock rendered beside whichever
root holds it, reads that and places the dock in your own layout, since your
CSS places the roots.

A node machine can move to another store after its previous store has finished
delivering its queued transitions. Registration while those deliveries are
pending raises `machine-already-owned`.

Roots can come and go: `registerNode` one and render a `<WorkspaceRoot>` for
it, and recompute `seams` to include it. Removing a zone destroys what is in it,
panels dragged in from elsewhere included. Pass `rehome` to keep them:

```ts
store.unregisterNode(worktreeZoneId, { rehome: mainId }); // its panels move to main
```

```tsx
<Zone id={worktreeZoneId} strategyId="strip" rehome={mainId} />
```

The move and the removal are one transaction, so one undo step. A lock that
would refuse the move (`lock.move` on a panel, `lock.accept` on the target,
`lock.dragOut` on the zone) throws and changes nothing, unless you pass
`force`. The prop runs on unmount, which cannot throw, so it always forces,
and when the target is gone too it destroys the panels as before. Panels the
zone's own JSX declares go with it either way: a node cannot outlive the JSX
that owns it. See the **Worktree zones** story.

Without React, `arrangeWorkspace({ store, roots, seams, rects, zoom })` is the
whole of it: you measure each root's box and pass the map, and it returns each
root's state and size plus the seams as affordances in the same space.
`dispatchWorkspaceSeam(input, event)` applies a drag, and `trackBury`,
`commitBury`, `trackReveal` and `commitReveal` drive hiding and showing exactly
as they do for a strip.

## Keyboard navigation

Wrap the tree in two providers to make the layout reachable by keyboard.
`<GeometryProvider>` collects each pane's absolute rect so navigation can be
resolved by position; `<FocusProvider>` owns the tab stop, the keymap, and the
round-trip between DOM focus and `store.focusedId`.

```tsx
<Provider store={store}>
  <StrategyRegistryProvider strategies={STRATEGIES}>
    <GeometryProvider>
      <FocusProvider>
        <Container parentId={ROOT} chrome={chrome} />
      </FocusProvider>
    </GeometryProvider>
  </StrategyRegistryProvider>
</Provider>
```

`FocusProvider` renders one wrapper element with `display: contents`, so it
takes no layout box — but it needs `@windease/react/styles.css` imported for
that rule.

**The whole layout costs one Tab stop.** Exactly one pane wrapper carries
`tabIndex 0` — the focused one, or the first navigable pane when nothing is
focused yet — and the rest are `-1`. Tab moves *past* the layout, not through
it. windease never intercepts Tab: panes hold forms, editors and third-party
widgets that need it.

| Key | Moves | Active when |
| --- | --- | --- |
| `ArrowLeft` / `Right` / `Up` / `Down` | to the nearest pane in that direction | the pane wrapper itself has focus |
| `Home` / `End` | to the first / last sibling pane | the pane wrapper itself has focus |
| `F6` / `Shift+F6` | to the next / previous pane in the whole tree, wrapping | anywhere, including inside pane content |
| `Shift` + an arrow | the pane itself, into the slot that arrow points at | the pane wrapper itself has focus |

Arrows only act when the wrapper itself is the event target, so pressing Left
in a text input moves the caret rather than navigating away mid-word. F6 is
the escape hatch out of content that swallows the arrows. Attach only open
shadow roots to pane wrappers. Place a component with a closed shadow root
inside the pane so its editing keys stay with the component.

A custom `GeometrySource` can report `isCollapsed(id)` from the actual
placement. Return `true` for a held pane, `false` for an open pane, or
`undefined` when the placement's collapse state is unknown. When no report
is available, navigation uses the store's collapse policy.

A source measures the last drawn frame, which can be older than the tree. It can
report `isCurrent(id, view)`: `false` when the pane was measured from an arrangement
other than the one `view` holds. Such a measurement cannot close a pane that the
layout now shows. `useGeometrySource()` reports it; a source without it is taken to
be current.

A source can report `isInFocusScope(id)` as `false` for panes that cannot take
focus in its current scope. Navigation skips those panes even before a redraw.

When a focused pane leaves, focus succession checks which siblings the
parent's strategy actually shows. Assigned pages keep focus on the current
page, stacks keep it on the shown tab, and grids skip panes they cannot place.
Custom strategies attached through `ContainerHost` can implement the optional,
pure `shownChildren` query to
report eligible children. It is handed the same `hidden` children `layout` is, so a
strategy that fills a hidden pane's slot answers alike in both. Return `undefined`
when the strategy needs to run layout to determine visibility. A container drawn by two hosts shows whatever
either of them draws.

### Moving a pane without a pointer

`Shift` plus an arrow rearranges rather than navigates. The pane takes the
slot of whatever that arrow would have moved the caret to — a reorder when
that node is a sibling, a reparent when it lives in another container — so
the same resolution backs both gestures, `navigate?` overrides included.

Focus rides along with the pane, and the move announces itself through the
live region below. A move that cannot happen does nothing at all: the key is
inert at the edge of the tree, on a `move`-locked pane, into an
`accept`-locked container, out of a `dragOut`-locked one, between siblings of
a flow preset that takes its order from JSX, or anywhere that would put a
node inside itself. A same-parent keyboard reorder follows the saved-reorder
rule and can still run under `lock.arrange`.

`resolveMove` and `applyMove` are exported for a host that would rather bind
its own keys or offer a menu command:

```ts
const from = store.focusedId;
if (from !== null) {
  const plan = resolveMove({ store, from, direction: 'right', geometry });
  if (plan) applyMove(store, plan, { geometry });
}
```

`resolveMove` returns `null` for every refusal above rather than throwing, so
a caller can gray out a command by asking for its plan first. The plan's
`parentId` and `at` identify where the pane settles after pins, a source
group that dissolves, the destination strategy's `land` hook, and a
`storeOrderCommit` take effect. During a pointer drag, hover reuses the
store-backed order while the planned drop and tracked inputs agree. If the
callback depends on external state, register it again to refresh a resting
hover. With `Container`, supply a new `onChildOrderChange` callback identity.
Release always checks the latest order.

If the requested parent or slot differs,
`anchorParentId` (for a reparent) and `anchorAt` remember the request.
`applyMove` leaves the pane in place if the requested occupant changes or
the pane would settle elsewhere. Pass it the policies, order controls and
`activeDrag` you resolved the plan with.

Panes are named for screen readers by `meta.title`, falling back to kind plus
sibling index. A layout with more than a couple of panes should set titles.

Directional moves compare pane rectangles. A strategy that knows better can
say so by implementing `navigate?` — return an id to win, `undefined` to fall
through to the geometric search, `null` to declare that direction dead. The id
it wins with must name a focusable, visible node; an id that doesn't, and a
`navigate?` that throws, are traced and the geometric search answers instead.

A pager gives the inner navigation hook the source item’s page. Navigation hooks can
read the host viewport, layout state, and pointer when those values are available.

A consumer wanting a rule no strategy owns replaces the resolution outright with
`new Store({ navigationPolicy })`, which is asked first — ahead of `navigate?`
and the geometry — and answers the same three ways. It receives the
`ResolveInput` bag (`store`, `from`, `intent`, `geometry`, `strategies`).
`from` is `NodeId | null` because F6 and Shift+F6 also invoke the policy
before a pane has model focus. The id it returns must name a focusable, visible node; anything else is traced
and the built-in answers instead. A policy that calls `resolveNavigation` again
gets the built-in rather than recursing.

When the focused pane is destroyed or hidden, the store picks a successor
rather than dropping focus to the document, and reports the choice on
`focus.successor` with a `reason` of `destroyed` or `hidden`. `to` is null
only when nothing focusable is left. `new Store({ successorPolicy })` replaces
that choice: it receives `{ store, departing, reason }` and returns an id,
`null` to focus nobody, or `undefined` for the built-in order.

### Announcements

Moving focus announces the new pane's name for free. What needs saying out
loud is a change that moves *no* focus: the focused pane closing, being
relocated under a different parent, or changing position among its siblings.
`FocusProvider` renders a polite live region for those and speaks them —
"Editor closed", "Editor moved to Sidebar, position 2 of 3". Pass
`announce={false}` for a host that owns its own live region.

Only changes to the focused pane, or to a subtree focus sits inside, are
spoken; a host relocating thirty panes the user is not in narrates nothing.

A non-DOM host wires the same policy to its own output with `bindAnnouncer`,
which composes the text from the store and hands it to a `FocusAdapter`:

```ts
const off = bindAnnouncer(store, {
  present: (id) => surface.drawFocusRing(id),
  announce: (text) => surface.liveRegion.say(text),
});
```

## Optional transition throttling

Consumers driving the store from a live event stream can rate-limit how
fast the layout reacts. All of it is opt-in — omit `throttle` and the
store behaves exactly as it always has.

```ts
const store = new Store({
  throttle: {
    notifyMs: 32,                     // coalesce bursts into one flush
    dwell: { lifecycle: 150 },        // min quiet time before a state publishes
    stagger: { batch: 8, ms: 40 },    // publish mass transitions in waves
  },
});
```

Throttling gates **observation, never truth**. `getNode()` returns the
published view that subscribers and the React layer see. The tree lookups
`getRoot`, `getAncestors`, `getParent`, `getChildren`, and `getContainerView` use
that same view, which is `store.published`. `store.truth` has the same methods and reads the exact
current state.
Snapshot and history always read truth, so persistence and undo are unaffected. `store.flushNow()` publishes everything pending immediately,
bypassing `notifyMs`, `dwell`, and `stagger` alike.

`notifyMs` coalesces bursts into one flush per window. `dwell` is a
debounce, not a leading-edge throttle: a node publishes once it has been
quiet for `dwellMs`, or when `maxWaitMs` has elapsed since it first went
dirty — the starvation cap that stops a permanently-noisy node from never
updating (defaults to 4x the largest configured dwell). Only an FSM
transition on a configured machine starts or restarts a dwell; ordinary
field writes (activity, placement, meta) never gate on it. `stagger`
starts eligible groups oldest-dirty-first in `ms`-spaced waves. It stops
starting groups once a wave has published `batch` nodes. The last group
can exceed that count because parent, child, and focus records that depend
on one another publish together.

### Introspecting what's withheld

`store.getPending(id)` answers "why hasn't this node published yet?":

```ts
const pending = store.getPending(nodeId);
// null if nothing is withheld for this id (always null on a
// store with no `throttle` policy)
if (pending) {
  const { since, touched, dwellMs, machine, bypass, coalesced, eligibleAt } = pending;
  // ...
}
```

`eligibleAt` is the latest dwell or `maxWaitMs` deadline among the node
and its linked pending records. Notify windows and stagger waves can
defer publication past that time. `coalesced` counts later transactions
that changed that node while it was pending, once per transaction.

Two paired events on `store.events` mark the same episode's edges:

```ts
store.events.on('throttle.pending', ({ id, since }) => { ... });
store.events.on('throttle.published', ({ id, heldMs, coalesced, forced }) => { ... });
```

The publication event reports the same count for the episode that ended.

`throttle.pending` fires when a node first goes dirty. Read `getPending`
for `dwellMs` and `eligibleAt`, which can already be set when the event
fires. Exactly one `throttle.published` follows each
`throttle.pending` for the same id, including a node unregistered while
pending or dropped by `deserialize`. If a listener performs a nested
`flushNow()`, an edge queued behind that listener can describe an
episode that already ended. Use `getPending(id)` and `getNode(id)` to
read the current state during callbacks.

Set `WINDEASE_TRACE=throttle` to see publish decisions.

A nonsensical policy (a negative or `NaN` `notifyMs`/`dwell`/`maxWaitMs`, a
`stagger.batch` below 1, or a negative `stagger.ms`) throws
`InvalidThrottlePolicyError` when the store is constructed, rather than
silently misbehaving. `notifyMs: 0` and `maxWaitMs: 0` are legal, meaningful
values, not omissions.

### Hydrating in place

`deserialize(snap)` builds a brand-new `Store` with default options — handy
for a one-shot load, but it drops whatever `throttle` policy you configured
and leaves existing subscribers pointed at the old instance. To rehydrate
an existing store instead (preserving its throttle policy and subscribers),
pass the store as the first argument:

```ts
deserialize(store, snap);
```

This clears the target in place and repopulates it in one transaction. Once the
whole snapshot is in, listeners hear `node.unregistered` /
`node.cascadeDestroyed` for whatever was there before, then the new nodes'
events.

A store learns what each `strategyId` means from the hosts that draw it, and a
restore discards what it learned. Code that runs on the restored tree before
anything mounts (a `stackNodes` or `splitInto` on a floated pane, a keyboard
move, a headless layout) then knows only the built-ins. Give the store the
same strategies as your `StrategyRegistryProvider` and it knows them from the
start, restores included:

```ts
const strategies = { floats: floatingStrategy(gridStrategy), strip: stripStrategy };
const store = new Store({ strategies });
deserialize(store, snap);
store.splitInto(paneId, floatedId, { id: groupId, axis: 'y', edge: 'end' }); // keeps its slot
```

A mounted host's own registry still answers for the container it draws.

On `DragEngine`, `getStrategy` supplies admission rules for a strategy registered
under a built-in id with no `shownChildren`, `arranges`, `float` or wrapper hook.
The built-in still supplies drag semantics. To supply a headless layout, use
`new Store({ strategies })` or give the strategy its own id.

### Saving one subtree

`serialize(store, { root })` captures a node and its descendants; `graft`
attaches that snapshot under a parent. Useful when your app's saved unit is
one workspace rather than the whole session.

```ts
const saved = serialize(store, { root: workspaceId });
store.unregisterNode(workspaceId);

// …later, possibly in a different store
graft(store, saved, dockId, { at: 0 });
```

Every id in the snapshot must be absent from the target store; a collision
throws `DuplicateNodeError` before anything is mutated. The subtree root's
placement travels with it. Focus does not move — call `focusNode` yourself if
the arriving subtree should take it.

## Breaking changes

### 3.2.0 — removal of the windease-window class

If your own elements use `.windease-window`, declare their positioning and
dimensions in your stylesheet. For named size queries, also declare
`container-type: size` and `container-name: windease-window`.

### 3.2.0 — a boxless drag source scrolls under a swipe

A `<DragHandle>`, a `draggable` preset or a `reorder: true` pane styled `display: contents` no longer
starts a drag from a swipe. Give it a box, or put a `data-windease-handle` inside it under
`reorder: 'handle'`. A mouse, a pen and `touchScroll: 'hold'` are unchanged. An inline grip still drags
by touch and now stays inline, where it used to be forced to `inline-block`.

### 3.2.0 — `useDragHandle` returns a ref for every grip

`useDragHandle` used to return a `ref` only under `touchScroll: 'hold'`. It now returns one for every enabled
grip. Spreading the result over a grip that has no ref needs no change. If the grip has its own ref,
whichever `ref` comes last in the JSX wins, so call both from one callback and run both cleanups.

### 3.2.0 — stateless strategy hooks return undefined

For `LayoutStrategy<void>` and the default `LayoutStrategy`, use a hook body
that returns nothing or explicitly returns `undefined`. A strategy that
produces state declares the state type and supplies an initial state when
that type requires one.

### 3.2.0 — direct previews say whether the pane is arriving

Set `LayoutPreview.reorder` to false for an arrival from outside the container
and to true for a pane already belonging to it. The preview row already
contains the pane in either case.

### 3.2.0 — split requests belong to host previews

Supply `split` on a `HostPreview` passed to `ContainerHost.setPreview` or
`runStrategyForContainer`. A direct call to `LayoutStrategy.layout` passes
the prospective group in `items`, as a hosted preview does after its trial drop.

### 3.2.0 — ranged and free-travel affordances

Custom strategies should supply `bounds` on a ranged affordance. Only that
form accepts `bury` and `buryTravel`. Free-travel affordances can supply
`travel` with their keyboard axes and omit `bounds`. Extend the `Affordance`
type with an intersection when attaching strategy-specific fields.

### 3.2.0 — strategy placement patches reserve `pinned`

Remove any explicit `pinned` field from patches returned by `renameChild`, float
`place`, and affordance handlers. The store carries the pin during slot replacement
and manages pin changes through `setPinned` and `unpin`.

### 3.2.0 — a flow drop target can omit its cell

`col` and `row` are optional on a `LayoutDropCell` that carries `flowBefore`. Check `flowBefore` before reading
either one.

### 3.1.0 — layout pointers

Pass a layout-space point to `runStrategyForContainer` or
`ContainerHost.setPointer`. Convert a branded screen point to the layout's
coordinates first. Plain layout-coordinate literals still work.

### 3.1.0 — headless tree strategies

Strategies passed to `layoutTree` follow `StrategyRegistryEntry`. Provide
`initialState` when a strategy requires state, or accept `undefined` in its
state hooks.

### 3.1.0 — Golden Layout saves with popouts or responsive layouts

`fromGoldenLayout` requires a single layout tree. Dock any open popouts and
save again before importing. Supply a fixed arrangement with
`settings.responsiveMode` omitted or set to `'none'`. If a save has more than
one stack flagged as maximised, clear the extra flags before importing.

### 3.1.0 — Golden Layout tab selection

Set `activeItemIndex` only on a stack in a `GoldenItem`. Put each selection
on the stack that owns the tabs.

### 3.1.0 — React drop resolver points

`useDropTarget` passes a `ScreenPoint` to its drop intent and insertion-index
callbacks. If you invoke either callback directly, pass viewport coordinates
through `screenPoint({ clientX, clientY })`. Existing callback implementations that accept
plain coordinate objects still work.

### 3.1.0 — Emacs frames need room for the main area

`emacsFrame` rejects opposed side fractions that leave no room for the main
area. Reduce the left and right fractions or the top and bottom fractions so
each pair totals less than 1. An unspecified side fraction defaults to 0.2
when that side has windows.

### 3.1.0 — preset roots have their own type

Use `RootPresetNode` from `windease/nuts` for a value assigned to `Preset.mechanics`.
If you promote a nested node to a preset root, omit its parent-relative `placement`.

### 3.1.0 — a nested store needs its own `<DragProvider>`

A `<Provider>` or `<Root>` of another store no longer sees the `<DragProvider>` or
`<FocusProvider>` around it. A grip there could drag a pane of the outer store that had the same id.
An enabled `DragHandle` or drop target in the inner tree now throws, and `reorder` does nothing,
until the inner tree has its own:

```diff
  <Provider store={inner}>
+   <DragProvider>
      <Board />
+   </DragProvider>
  </Provider>
```

### 3.1.0 — a workspace root needs a workspace from the same store

When another `<Provider>` introduces a new store, wrap its `<WorkspaceRoot>` elements
in a `<Workspace>` that uses that store. A workspace root now throws if its enclosing
workspace belongs to a different store.

### 3.1.0 — a desktop refuses a window with no usable size

A pane dropped into a `desktop` from another container needs a size to be drawn at. One whose
width or height is missing, zero or not finite used to be accepted and then not drawn; the drop is
now refused. Give the pane a `hints.preferredSize` or a `placement.size`. Reordering a window
already in the desktop, and dropping an icon, are not affected.

### 3.1.0 — `focus.successor` can follow earlier removals

When one operation removes several panes, `focus.successor` can now arrive after the
`node.unregistered` of panes removed ahead of the focused one. A listener that expects it before
every removal event should read the store instead, which already holds the final state.

### 3.1.0 — a grid's `dropIntent` gets the grid's own axis

`axis` and `descending` now follow the way the grid fills, as the built-in resolver does: `'x'`
under `flow: 'row'`, the default, and `'y'` under `flow: 'column'`, swapped by a quarter turn. A grid
that declared no axis used to report `'y'` whatever its flow. A callback returning `resolve(…)`
needs no change; one that relied on `'y'` can pass it to `resolveDropIntent` itself. In a grid turned
a quarter, a split from `resolve` now names screen axes, as `axis` and `rects` do, and one your callback returns is
read that way.

### 3.1.0 — strategy registries require seeded state

Registries, including the React provider and headless store options, now enforce
[seeded state](#300--a-stateful-layoutstrategy-must-seed-its-state) at registration. If any hook requires concrete state, keep
`initialState` visible on the registered strategy's type.

### 3.1.0 — strategy hook inputs accept all child IDs

`LayoutStrategy<State, Id>` uses `Id` for results. The host can pass any
`ItemId` (a string) to `depart`, `renameChild`, `navigate`, and `canAccept`.
Update those hooks to accept strings and narrow IDs before looking up entries
keyed by a subset of the container's children.

Hook parameters are checked against every input their callers can supply.
Handle an omitted `canAccept` context and an undefined state whenever the
corresponding input permits it. Use `AnyLayoutStrategy` at host boundaries
that hold strategies with different state and affordance metadata types.

### 3.1.0 — grid drop targets and stored cells

Custom `cellAt` hooks return `LayoutDropCell`. A flow insertion supplies
`flowBefore` and cannot also supply `before` or `priority`. Stored
`LayoutPlacement.cell` takes a `LayoutCell`, which reserves a grid coordinate.
For a flow insertion, update the child order and clear its stored cell.

### 3.0.0 — operations commit whole

Every store operation, and every `transact`, now applies completely or not at
all, and listeners run only after it commits.

| You relied on | Now |
| --- | --- |
| A listener running midway through an operation | It runs after the operation commits |
| Changing the store from a listener to stop or redirect an operation | Lock the node, or use `acceptPolicy` |
| Partial writes surviving a throw | Nothing survives. Catch inside the transaction to keep the rest |
| `threw` on `transaction.end` | Removed. Catch the error |
| Reading the state from before in a `transaction.begin` listener | Take it before calling, or keep the last snapshot |
| A policy, `includeChild` or `ease` that changes the store | Refused with `policy-mutation`. Return an answer, and make the change from a listener |
| `machine.send` never throwing | It throws, and takes the transition back, if the store's follow-up fails |
| `coalesced` counting every write | It counts a transaction once for each node it changed |
| Two listeners answering each other until the stack overflows | They stop after 1,000 responses with `event-loop` |

Calling `undo` or `redo` from a store listener needs `HistoryController`'s
`equals` option, because the restore's events arrive after it returns.

### 3.0.0 — tab selection takes two arguments

Call `store.setActiveChild(containerId, childId)` with two arguments. Remove any
third options argument from existing calls. Tab selection still works under an
`arrange` lock.

### 3.0.0 — a pin is a flag

`placement.pinned` is `true` or absent. It used to be the index the child held,
a second copy of its place in `childOrder` that every order change had to
rewrite. `setPinned`, `unpin`, and `getPinnedIndex` work as before.

```diff
- const slot = store.getPlacement(id).pinned;
+ const slot = store.getPinnedIndex(id);
- if (typeof item.placement?.pinned === 'number') …
+ if (item.placement?.pinned) …
```

- A layout strategy reads a pinned item's slot from its position in `items`.
- `node.pinnedChanged` fires when a child is pinned or unpinned. When a pinned
  child's slot shifts, listen for `node.reordered`.
- `serialize` writes version 6. Version 5 and older load as before.

### 3.0.0 — one view per computation

A throttled store holds two trees, and they are now objects: `store.truth`, exactly what the last
mutation wrote, and `store.published`, what subscribers last saw. Both are a `StoreView`, with the
store's read methods on it. A helper that computes from the tree takes a view, so everything it
reads describes the same moment. The store's own reads, such as `store.getNode`, still work; the
nine `*Truth` methods are gone:

| 2.x | 3.0.0 |
| --- | --- |
| `resolveCollapse({ store, id })` | `resolveCollapse(store.published, { id })` |
| `isEmptyContainer(store, id)` | `isEmptyContainer(store.published, id)` |
| `childToLayoutItem(store, child)` | `childToLayoutItem(store.published, child)` |
| `getLayoutNodes(store, id)` | `getLayoutNodes(store.published, id)` |
| `accessibleName(store, id)` | `accessibleName(store.published, id)` |
| `chooseSuccessor(store, id)` | `chooseSuccessor(store.truth, id)` |
| `destroyBlockedBy(store, id)` | `destroyBlockedBy(store.truth, id)` |
| `store.getNodeTruth(id)`, and likewise `getChildrenTruth`, `getParentTruth`, `getAncestorsTruth`, `getRootTruth`, and `getContainerViewTruth` | `store.truth.getNode(id)`, and so on |
| `store.nodesTruth`, `rootIdsTruth`, `focusedIdTruth` | `store.truth.nodes`, `.rootIds`, `.focusedId` |

### 3.0.0 — a point says which space it is in

`ContainerLayout.scroll` was in the scroller's pixels, while `stuckRect` wanted layout pixels, so a
host that passed one to the other drew its sticky panes in the wrong place once the container was
zoomed. `layout.visible` replaces it: the part of the layout in view, in layout pixels, with the
viewport's size.

| 2.x | 3.0.0 |
| --- | --- |
| `layout.scroll` | `layout.visible`, already through the pan and zoom |
| `stuckRect(rect, inset, scroll, viewport)` | `shownRect(layout, id)`, or `stuckRect(rect, inset, layout.visible)` |
| `frozenPaneRects(placements, sticky, scroll, viewport)`, and `frozenBands` | the same, with `layout.visible` last |
| `toLayoutScroll(scroll, view)` | `layout.visible` |

A strategy changes nothing: what it returns is in layout pixels, as before.

Screen positions have their own types, so passing one where layout pixels belong no longer compiles.
`Point` and `WarpPoint` are gone: a drag's `cursor`, and the point a `dropIntent` or
`getInsertionIndex` is handed, is a `ScreenPoint`, and a strategy or warp pass is handed a
`LayoutPoint`. `DragEngine` and `DropTarget.bounds` still take plain `{ x, y }` literals; a variable
annotated `Rect` there becomes `ScreenRectInput`. `elementFrame(el)` measures an element and
converts between the two.

### 3.0.0 — strategies rename a replaced child

Splitting a pane, stacking onto it, and unsplitting put one child in another's slot. The store used
to carry over the ids it knew a strategy kept, and missed some: a floating pane anchored to, or
filling, the pane you split fell back to the container's corner. Now it asks the strategy, through
`renameChild({ from, to, items, hidden, state, options })`, which can return the next state, a config patch, and a `placement` patch for the incoming child. Returning `state: undefined` resets the state; leave the key out to keep it.

Strategy factories can set `pressSignature` to a stable string describing captured options. If both versions of a strategy provide a signature, changing it ends a held affordance press. Equal signatures preserve presses across equivalent factory calls.

A click affordance can set `action` to a stable identifier so its wording can change during a press. The binding falls back to `label` when there is no `action`. If a name-only control reuses one ID for different actions, give each action a distinct `action`.

The built-in strategies implement it, and the wrappers pass it on. Custom strategies should follow these rules:

- One that keeps child IDs in state, config, or placement should add `renameChild`. The outgoing
  placement is on the `from` item. A placement patch that writes a key declared by the float hook
  carries the position even without a viewport and takes precedence over `float.place`. With only
  `float.place` and no
  measured viewport, the store carries the original placement as-is.
- One whose `float` hook had `replace` moves it, since `FloatHook.replace` is gone:

```diff
  float: {
    keys: [],
    place,
-   replace: ({ id, incumbent, state }) => renamed(state, incumbent.id, id),
  },
+ renameChild: ({ from, to, state }) => ({ state: renamed(state, from, to) }),
```

### 3.0.0 — a strategy says how it arranges

The library used to tell a row, a stack, or a grid by its id or name, so a strip registered under
another name, or wrapped in `pageStrategy` or `floatingStrategy`, was missed. A strategy now says,
with `arranges: 'row' | 'stack' | 'grid'`. The built-ins do, and their wrappers pass it on.

- Splitting a pane of a wrapped row, along the row, adds a pane to that row instead of wrapping the
  two in a group, as it always has for a plain `strip`. A floating pane, a desktop icon, a pane on
  another assigned page, and any pane of a flowed pager still get the group, because a new pane
  there would land somewhere else.
- A custom strategy named `'strip'` or `'stack'` to be treated as one needs `arranges`. A copy of a
  built-in, `{ ...stripStrategy, layout }`, already has it.

### 3.0.0 — a container's limits come from its children

A seam beside a nested strip or stack stops where the panes inside would pass their
`hints.minSize` or `hints.maxSize`. It used to read the container's own hints alone and
crush the panes. `store.split`, `store.stackNodes`, `store.splitInto`, and the migration
of old split snapshots no longer write `minSize` or `maxSize` on the container they make,
so read a container's limits from the layout, not from its hints.

- A floor you computed for a container yourself can go.
- A snapshot saved by an earlier version keeps limits that were copied onto its
  containers. They count as ones you set. Clear them with
  `store.setHints(id, { minSize: undefined, maxSize: undefined })`.
- To let a nested row shrink past its panes, lower their floors or set
  `overflowMode: 'scroll'` on it.

### 3.0.0 — a turned pane's floor is its slot's

`hints.minSize` on a pane with a `turn` limits the slot the row gives it, the way the strip
lays it out and the way a container adds up its children's limits. The drawing inside the slot
is scaled to fit, so it can be smaller than the floor. A strict `split` used to check a turned
pane's own floor against its drawing, and to save a requested `strict.minSize` in slot units
beside it.

Now every floor is a slot floor, so a strict split refuses a turned pane whose floor does not
fit its slot, or passes its own `maxSize`, as it does any other pane, and accepts one whose
drawing is smaller than the floor it was asked for. To keep a drawing at least some size, give
the turned pane a `minSize` that is its turned footprint: `{ w: h, h: w }` for a quarter turn.

### 3.0.0 — one pointer session

`watchRelease` and `cancelOnEscape` are gone. A seam that bound them by hand
still missed a blurred window, a page going away, or a release under a mouse
chord. `startPointerSession` covers all of them:

```diff
- const offRelease = watchRelease(e.pointerId, {
-   up: () => gesture.release(),
-   cancel: () => gesture.cancel('pointercancel'),
- });
- const offEscape = cancelOnEscape(() => gesture.cancel('escape'));
+ const session = startPointerSession(e, {
+   targetWindow: e.currentTarget.ownerDocument.defaultView,
+   move: (ev) => sample(ev),
+   release: () => gesture.release(),
+   cancel: (reason) => gesture.cancel(reason),
+ });
+ session.capture(e.currentTarget);
```

Drop the element's own `onPointerMove`, `onPointerUp`, and
`onLostPointerCapture`, and call `session.end()` where you called the two
returned functions. The built-in seams and drag grips use the same session, so
a seam drag now also cancels when its window blurs.

### 3.0.0 — accept policies see the drop's result

A drag decides whether a target accepts by trying the drop and taking it back,
then asking `config.accepts`, `acceptPolicy`, and `strategy.canAccept` about the
tree it left.

| You relied on | Now |
| --- | --- |
| The onto-child standing in for a new stack or split wrapper in `items` | The wrapper is in `items`, with its own id (from `makeStackId` / `makeSplitId`), its inherited hints, and its placement |
| `canAccept`'s `state` from before the drop | The state the drop leaves, including the wrapper's entry in a floating strategy |
| A drop that unsplits its target being judged by that target | The hovered ancestor's policy is asked about the tree after the unsplit |
| `land` running only when a drop commits | It also runs while a drop is tried during hover, and while a host lays out a preview set by hand. Its store writes are taken back; keep it free of other effects |
| A preview set by hand on `ContainerHost.setPreview`, `useContainerLayout`'s `preview`, or `runStrategyForContainer` projecting the drop over the store | It runs a trial of the drop it names and lays out the tree that leaves, as a drag's preview does. Accept policies are not asked; a drop the store refuses lays out the children as they are. A split's new group is laid out with its registered strategy, which `runStrategyForContainer` takes as a new optional trailing `registry` |
| `LayoutPreview` as the input to a host preview | Use `HostPreview` with a registered pane id, cursor, and optional index, cell, or split. Pass `LayoutPreview` to strategies. |
| `getDropPreview` on a custom strategy | Removed; the preview is the strategy's ordinary `layout` over the tree the drop leaves. The `DropPreview` type goes with it |

### 3.0.0 — cell fit requires a cell drop mode

`DropConfig` is a type union. Use `fit: 'refuse'` with `cell: true` or
`cell: 'displace'`. Compose custom drop config types with intersections.

### 3.0.0 — deprecated names removed

All but `hints.order` were renamed in an earlier 2.x release and kept working
until now. Nothing read `hints.order`:

| Removed | Use |
| --- | --- |
| `overshoot: 'join'`, `joinOnOvershoot: true` (strip) | `overshoot: 'destroy'` |
| `joinThreshold` (strip, `<Workspace>`, `arrangeWorkspace`) | `buryThreshold` |
| `affordance.join`, `AffordanceJoin` | `affordance.bury`, `AffordanceBury` |
| `trackJoin({ join })`, `TrackJoinInput`, `JoinState` | `trackBury({ bury })`, `TrackBuryInput`, `BuryState` |
| `commitJoin`, `DEFAULT_JOIN_THRESHOLD` | `commitBury`, `DEFAULT_BURY_THRESHOLD` |
| `[data-join-armed]` | `[data-bury-armed]` |
| `overflow` (desktop config) | `overflowMode` |
| `resize` (desktop config, `placement.resize`) | `resizable` |
| `new Store({ chooseSuccessor })` | `successorPolicy` |
| `new Store({ resolveNavigation })` | `navigationPolicy` |
| `hints.order` | `order` on the node or its JSX |
| the `zone` trace category | `container` |

The functions `chooseSuccessor` and `resolveNavigation` stay; only the store
options of those names are gone. A saved snapshot is not rewritten: rename these
keys in its `container.config` and `placement` before loading it, or declare the
config again afterward. A strategy config key that is no longer known is reported
on the `layout` trace.

### 3.0.0 — `LayoutItem.meta` carries `node.meta`

In a strategy, `item.meta` is now the node's own metadata, as `LayoutNode.meta`
is, and is absent when it has none. It used to be a second name for
`item.placement`. Read placement keys from `item.placement`, and put them there
when building items by hand:

```diff
- { id: 'legend', meta: { floating: true } }
+ { id: 'legend', placement: { floating: true } }
```

### 3.0.0 — `focusNode` refuses a hidden pane

`focusNode` does nothing when the pane or any container above it is hidden. Call
`showNode` first:

```diff
+ store.showNode(id)
  store.focusNode(id)
```

A pane registered but not yet shown still takes focus.

### 3.0.0 — a stateful `LayoutStrategy` must seed its state

`LayoutStrategy<TState>` requires `initialState` when `TState` excludes
`undefined`. Without it the first layout was handed `undefined` typed as `TState`.
Add the hook, or admit the missing state:

```diff
- const s: LayoutStrategy<Ratios> = { name, layout }
+ const s: LayoutStrategy<Ratios> = { name, layout, initialState: () => ({}) }
+ const s: LayoutStrategy<Ratios | undefined> = { name, layout }
```

`StatefulLayoutStrategy` is gone; `LayoutStrategy` now says the same. Code
generic over `TState` that builds a strategy can type it as
`LayoutStrategyHooks`, where `initialState` stays optional.

### 3.0.0 — read-only placement records

`Store.getPlacement` and a node's membership expose read-only placement
records in TypeScript. Use `store.patchPlacement(id, patch)` for placement
edits and `store.setPinned` or `store.unpin` to manage pins. A move's
`arrivalPlacement` cannot include the reserved `pinned` field.

Node metadata and activity records are also read-only. Use `store.setMeta`,
`store.setActivity`, or `store.patchActivity` to update them. Subscribers
can read `store.getPinnedIndex(id)` alongside the published child order.
Use `store.truth.getPinnedIndex(id)` or `store.getPinnedIndexTruth(id)` for
the current slot before pending changes publish.

### 3.0.0 — placement proposals, root nodes, and synchronous transactions

To pin a child, register it and then call `store.setPinned(id, at?)`.
`registerNode` reserves the `placement.pinned` key for the store.

Custom strategies return `PlacementProposal[]` from `dispatchAffordance`.
Each proposal names a child and a placement patch. `ContainerHost` applies
patches for uncontrolled children and sends controlled proposals to their
owners. For a hook that changes a child's size, replace the direct store
write with a return value like `[{ id, patch: { size: { w: width } } }]`.

`createNode` requires `parentId` when `placement` is supplied. For a builder
that produces both roots and children, pass the two fields together only for
children.

`transact` and `withLocksSuspended` take synchronous callbacks. Finish any
`await` before calling either, then do the store work inside.

A machine's subscribers see nested transitions in the order the machine
accepted them, so a `send` from inside a subscriber returns before the
other subscribers hear about it. Read the machine's state in the subscriber
rather than after the nested `send`.

`Machine.state` is read-only. Use `machine.send(event)` to change the state
through its transition table and notify subscribers.

### 3.0.0 — Zone child wrappers in CSS flow

All Zones keep placement wrappers around declarative children, including
flow-only Zones without a `strategyId`. The wrappers use `display: contents`
in flow. Replace direct-child selectors such as `.dock-grid > .windease-panel`
and `.dock-grid > .windease-zone` with selectors that match the pane through
its wrapper. See [Letting CSS do the layout](#letting-css-do-the-layout).

Every store-driven `<Container>` also has a frame div around the element that
receives `className`. Without fitting, the frame uses `display: contents`.
Update selectors such as `.dashboard > .dashboard-grid` to match through the
frame, for example `.dashboard > div > .dashboard-grid`.

### 3.0.0 — declarative Container props

A `<Container>` with JSX children accepts `parentId`, `viewport`, `className`,
`style`, and `sort`. Remove strategy and gesture props from that form. To lay out
store-managed children with those props, use `<Container chrome={...}>`
without JSX children.

The store's `childOrder` follows the declared order of those children, their
`order` props included, as it does under a `<Zone>`. It used to keep the order
they registered in. Pass `sort={preserveStoreOrder}` to keep the store's order;
a container whose config sets `reorder` or `raise` keeps it already.

### 2.5.0 — `LayoutItem.meta` renamed `placement`

A custom strategy reads a child's placement from `item.placement`, which now
holds every key — `pinned`, `x`, `floating`, your own — beside the typed
`size`, `span`, `share`, and `cell`. `item.meta` stayed the same
object until [3.0](#300--layoutitemmeta-carries-nodemeta).

```diff
- if (typeof item.meta?.pinned === 'number') …
+ if (typeof item.placement?.pinned === 'number') …
```

### 2.4.0 — desktop's `overflow` and `resize` renamed

Desktop's config keys now match strip and grid: `overflow` is `overflowMode`
and `resize` is `resizable`, and a window's `placement.resize` is
`placement.resizable`. The old names worked until
[3.0](#300--deprecated-names-removed).

### 2.3.0 — seam join renamed bury

The gesture that destroys or hides a pane pushed past its floor is now called
burying it. Every old name worked until [3.0](#300--deprecated-names-removed):

```diff
- config={{ resizeMode: 'neighbor', joinOnOvershoot: true }}
- config={{ resizeMode: 'neighbor', overshoot: 'join' }}
+ config={{ resizeMode: 'neighbor', overshoot: 'destroy' }}

- joinThreshold                     (strip config, <Workspace>, arrangeWorkspace)
+ buryThreshold

- trackJoin({ join, ... })          + trackBury({ bury, ... })
- commitJoin, JoinState, TrackJoinInput, AffordanceJoin, DEFAULT_JOIN_THRESHOLD
+ commitBury, BuryState, TrackBuryInput, AffordanceBury, DEFAULT_BURY_THRESHOLD

- affordance.join                   + affordance.bury
- [data-join-armed]                 + [data-bury-armed]
```



### 2.2.0 — `placement.share` is per axis

A seam drag on a row of shares now writes `{ share: { w } }` (or `{ h }` on a
column) where it wrote a bare number, keeping the other axis if the pane has
one. Code that reads `placement.share` as a number has to read the object too.
Bare numbers you write are still read, on any axis.

Two layouts change. A pane with no share, beside shares that leave it less than
the mean share, now gets the mean share where it got what was left, often
nothing. And a pane dragged to nothing stores `size: { w: 0 }` where its share
was cleared.

### 2.0.0 — four deprecated APIs removed

Each has had a replacement since the version that deprecated it, and the
replacement is unchanged:

```diff
- store.hasFocus(id)
+ store.canFocus(id)

- useDropTarget(zoneId, ref, (sourceId) => sourceId !== forbidden)
+ useDropTarget(zoneId, ref, { acceptPolicy: ({ sourceId }) => sourceId !== forbidden })
```

`canAccept(sourceId)` on a drop target is gone in all three of its forms: the
option, the bare-callback third argument to `useDropTarget`, and the
`DropTarget` field a host driving `DragEngine` by hand supplies.
`acceptPolicy` sees the prospective child list and the container's config as
well as the source, so it can widen a strategy's answer where `canAccept` could
only narrow it. `registerDropTarget(id, el, options)` accordingly loses its
third positional parameter, which means a call passing `undefined` there drops
that argument.

The other two were type members nothing ever emitted or handled:
`BuiltinAffordanceKind`'s `'keypress'` and `LayoutEvent`'s `kind: 'key'`, with
the `key` field of `LayoutEvent['payload']` that only `'key'` could have
carried. A keyboard resize has always reached a strategy as a synthesized
`'drag'`. Breaking only for code that named either member in an annotation.

### 2.0.0 — `Rect` carries a required `z`

Breaking for anything that builds a `Rect` by hand — a test fixture, a
`GeometrySource`, a custom strategy's placements:

```diff
- { x: 0, y: 0, w: 100, h: 100 }
+ { x: 0, y: 0, z: 0, w: 100, h: 100 }
```

Every rect the library emits sets it, so a *read* site needs no `?? 0` and
nothing that only consumes placements has to change. `0` rather than optional
because a 2D layout genuinely sits at depth zero; making it optional would push
the absent case onto every reader forever to save one field in a fixture.

A strategy is free to emit a non-zero `z`, which is what a depth-aware host
renders. The shipped strategies are all planar and emit `0`.

`windease/react` exported its own four-field `Rect`, shadowing this one. It now
re-exports the core type, so a rect from `useLayoutForSelf` carries the depth its
value always had.

### 2.0.0 — `overflowMode: 'unplace'` renamed to `'unplaced'`

Breaking, on `stripStrategy` and `gridStrategy`. Rename the config value:

```diff
- config={{ overflowMode: 'unplace' }}
+ config={{ overflowMode: 'unplaced' }}
```

The mode fills `LayoutResult.unplaced`, so the value now matches the field it
produces. `configSpec` rejects the old spelling, which surfaces as a `layout`
trace rather than a silent fallback to `'squeeze'`.

### 2.0.0 — a split drop previews as a layout

`<Container splitPreview>` defaulted to `'element'`, which drew a translucent
band over a pane that stayed its full size. It now defaults to `'layout'`: the
pane under the cursor shrinks to the half it will actually get and the dragged
pane's rect fills the other, both placed by running the strategy the new strip
will be created with.

Nothing in the API broke — `splitPreview` gained a union member and
`.windease-split-preview` is still drawn on the half the drop takes, so styling
carries over untouched. What changes is that panes move during a hover, which a
consumer may have been relying on not happening:

- **Chrome that measures itself on resize** now does so mid-drag. The hovered
  pane's box changes once when the cursor enters a band, not continuously, so
  a `ResizeObserver` fires once per band entry rather than per pointermove.
- **A `<Container>` nested in the hovered pane** re-runs its own strategy at the
  halved size, so its children move too.

Pass `splitPreview="element"` for the previous behavior. It is not deprecated —
it exists for exactly this case.

### 1.3.0 — a destroy-locked descendant refuses the whole cascade

`unregisterNode` asserted `lock.destroy` on the id it was handed and then
cleared the subtree with no further checks, so a locked node nested inside a
destroyed subtree died silently — the lock held only when you named that node
directly.

The whole subtree is now checked before anything is removed. Destroying an
ancestor of a destroy-locked node throws `LockedError` naming the descendant
that refused, and writes nothing. `{ force: true }` and `withLocksSuspended`
destroy through it as before — which is what React unmount, `unsplit` and
`hydrate` already use, so nothing inside the library changes behavior. If you
relied on the cascade to clear a locked descendant, force the call.

`destroyBlockedBy(store.truth, id)` is the same check, exported for a gesture that
wants to refuse before it offers.

### 1.3.0 — strategies may declare their config keys

`LayoutStrategy.configSpec` is new and optional. A strategy that declares the
keys it understands gets typos in `container.config` reported as `layout`
traces — an unknown key (with the nearest real one named), a value outside an
enum, a string where a number belongs — instead of silently taking the
default. `strip` and `grid` declare one; a strategy without one is not
checked, so nothing changes for third-party strategies until they opt in.

`checkStrategyConfig(name, config, spec)` is exported for hosts that would
rather assert on config in their own tests than read traces.

### 1.3.0 — `lock.arrange` gates `reorderInParent`

`arrange` governs whether a container's children may be rearranged, and it
already refused `setChildOrder`. `reorderInParent` asserted only `move` on the
node being moved, so the same rearrangement landed or was refused depending on
which method you called: a drop into an arrange-locked container was blocked
and `store.reorderInParent(child, 2)` on that container was not.

`reorderInParent` now asserts `arrange` on the parent as well. If you lock a
container against rearrangement and then reorder its children directly, that
call now throws `LockedError` — pass `{ force: true }` where the reorder is the
lock owner's own doing, which is what `setPinned` does internally.

`graft(store, snap, parentId, { at })` refuses an arrange-locked parent up
front for the same reason, keeping its guarantee that a rejected graft mutates
nothing. Grafting without `at` appends rather than reorders and is governed by
`accept`, as before. `splitNode` and `unsplit` are unaffected: both validate
`arrange` before opening their transaction and run their internals with locks
suspended.

### 1.3.0 — `lock.arrange` applies to any node

`arrange` used to be dropped from the lock set of a node with no container,
which made it bind on every call that rearranges children *except*
`ensureContainer` — the one that decides whether a node gets children at all.
`setLock(panel, { arrange: true })` stored nothing and the panel could still
gain a container.

It is now supported on every node, alongside `destroy`. Two consequences:
`setLock(id, true)` and `createNode({ lock: true })` resolve to a set
including `arrange: true` on a leaf, and that axis is in the snapshot. If you
assert on an exact `LockSet`, update the expectation.

### 1.2.0 — `hasFocus` deprecated in favor of `canFocus`

`store.hasFocus(id)` delegated to `canFocus` from here until 2.0.0 removed it.

The method answers "does this node have a focus machine", the same shape as
`isContainer` / `isMember`. But it sat one method away from `focusedId`, and
`hasFocus(x) === false` reads as "x is not focused" — which it does not mean.
Two separate workstreams building on focus misread it. For the state, compare
`store.focusedId`.

### 1.0.1

`createZone` and `createPanel` are collapsed into one constructor,
`createNode`. The split was arbitrary: a zone with a `parentId` was already
what the removed `createGroup` built, and a panel with a `container` was
already the documented recursive-panel case. `container`, `membership` (via
`parentId`), and `focus` are now independent opt-in fields on one input.

| Removed | Use instead |
|---|---|
| `createZone`, `CreateZoneInput` | `createNode` |
| `createPanel`, `CreatePanelInput` | `createNode` |

Two mechanical rewrites cover every call site:

```ts
// createPanel({ id, parentId, ...rest }) →
createNode({ id, parentId, focus: true, ...rest });

// createZone({ id, strategyId, config, allowsPinning, ...rest }) →
createNode({ id, container: { strategyId, config, allowsPinning }, ...rest });
```

`<Zone>` and `<Panel>` are unchanged — they're React presets over
`createNode` now, but their props and behavior are the same.

### 1.0.0

Breaking. Three exports are removed; each has a direct replacement.

| Removed | Use instead |
|---|---|
| `splitStrategy` (+ `SplitNode`, `SplitOptions`, `SplitMeta`) | `store.split(id, input)` |
| `stackStrategy` | `stripStrategy` with `{ axis: 'y', fill: true }` |
| `createGroup`, `<Group>` | `createZone({ parentId })`, `<Zone parentId kind="group">` |

The `stackStrategy` removed here stacked children along an axis. The name was
reused in 1.3.0 for [tab stacking](#tab-stacking) — an unrelated strategy that
shows one child and withholds the rest. Migrating from 0.9.0 means `stripStrategy`,
not today's `stackStrategy`.

- **`store.split(id, input)` / `store.unsplit(groupId)`.** Split is a verb over
  the node tree rather than a strategy holding its own tree, so registering a
  child, removing one, and dragging one all behave — they are ordinary store
  mutations now. Directions are `'x'`, `'y'`, `'both'` and `'grid'`; all ids are
  caller-supplied.
- **`store.transact(fn, label?)`** emits `transaction.begin` /
  `transaction.end`. Bracket history pushes on that pair to get one undo step
  per composite operation — the `node.*` events are per-mutation and would give
  you one entry per node touched.
- **Snapshots are v5** (v6 [since 3.0](#300--a-pin-is-a-flag)). A v4 snapshot using `splitStrategy` migrates on read:
  its `SplitNode` tree becomes real nested strip groups. Pane *ratios* do not
  survive — strip derives extents from `placement.size` and hints, and a ratio
  has no equivalent — so a migrated layout comes back evenly divided.
  A strict split becomes a strip with no minimum and room to render every
  saved pane. Drops that add a pane to a full pair are refused.
- **Migrating `stackStrategy` requires the `fill: true`.** Strip's default is
  off, which sizes a child with no `preferredSize` to zero. That difference
  between the two strategies is why they were folded together.

### 0.9.0 — `node.lock` added, `pinned` redefined

`node.lock` is a new node-intrinsic `LockSet` restricting what may be done to
a node — see `docs/concepts.md` for the axis table. `membership.placement.pinned`
changes from a boolean (promote to the front of `childOrder`) to a number
(hold that exact index).

- `setAllowsDrop` / `setAllowsDragOut` are removed. Use
  `store.setLock(id, { accept: true })` and `{ dragOut: true }`.
- `membership.placement.locked` is no longer read. Use `store.setLock(id, ...)`,
  which is node-intrinsic and survives `moveNode`.
- `membership.placement.pinned` is a number (the held index), not a boolean,
  and can no longer be written through `patchPlacement` / `setPlacement` —
  both throw. Use `store.setPinned(id, at?)` / `store.unpin(id)`.
- Locking no longer reorders. Previously `locked` implied promotion to the
  front of the parent's `childOrder`; a locked node now stays exactly where
  it is.
- `container.allowsDropChanged` / `container.allowsDragOutChanged` are
  replaced by `node.lockChanged` and `node.pinnedChanged`.
- Snapshots are v4. `deserialize` still accepts v2 and v3 and migrates on
  read.

### 0.9.0 — `slot` renamed to `membership`

The parent-membership capability is now `node.membership`, not `node.slot`.
"Slot" was borrowed from web components, where a slot is a hole the *parent*
exposes; here the capability hangs on the *child* and means "the position I
occupy in my parent," so the direction was inverted from what the word
implies everywhere else. `membership` is the word `docs/concepts.md` already
used in prose to describe the lifetime rule.

| Before | After |
| --- | --- |
| `node.slot` | `node.membership` |
| `SlotCap` | `MembershipCap` |
| `store.isSlotted(id)` | `store.isMember(id)` |
| `CapabilityMissingError.capability === 'slot'` | `=== 'membership'` |
| `InvariantViolationError` code `move-unslotted` | `move-unparented` |
| `InvariantViolationError` code `reorder-unslotted` | `reorder-unparented` |

**Snapshots migrate automatically.** `serialize()` now emits `version: 3`
with a `membership` key. `deserialize()` still accepts `version: 2`
snapshots and maps the old `slot` key across on read, so persisted state
from 0.8.0 and earlier keeps loading. Only the write side changed; there is
no migration step to run.

## The torture suite (`windease/nuts`)

`windease/nuts` — the Novel UI Torture Suite — is 63 layouts taken from real
software, as data: Blender's workspace, i3's tiling, Mac OS 9's desktop,
Photoshop's panels, Excel's frozen headers, a Flickr photo wall. It ships
beside the core rather than in it, because most apps want the primitives, not
somebody else's layout.

Two shapes come out of it. A **preset** is a whole tree that `presetToStore`
turns into a live store you can render:

```ts
import { TREE_PRESETS, presetToStore } from 'windease/nuts';

const i3 = TREE_PRESETS.find((p) => p.id === 'i3-dev-workspace')!;
const store = presetToStore(i3);   // register it, then render it as usual
```

A **scenario** is one container's flat case — items, container size and config —
that `runScenario` feeds to a single strategy. That is how you point the corpus
at a strategy of your own:

```ts
import { GRID_PRESETS, presetScenario, runScenario, overlaps, outOfBounds } from 'windease/nuts';

for (const preset of GRID_PRESETS) {
  const scenario = presetScenario(preset);
  const result = runScenario(myStrategy, scenario);
  expect(overlaps(result.placements)).toEqual([]);
  expect(outOfBounds(result.placements, scenario.container)).toEqual([]);
}
```

`overlaps`, `outOfBounds`, `malformedRects` and `dropped` are the checks the
library's own suite runs: no two same-`z` rects overlapping, nothing outside
the container, no NaN or negative extent, no item silently lost.

The pathology corpora are the deliberately awful cases — `GRID_PATHOLOGY`,
`STRIP_PATHOLOGY`, `DESKTOP_PATHOLOGY`, `FLOATING_PATHOLOGY`,
`STACK_PATHOLOGY`, `PACK_PATHOLOGY_PRESETS` — a zero-size container, 150 tabs,
a monitor unplugged mid-drag. `TEN_THOUSAND` and `PACK_HEAVY_PRESETS` are the
big ones, for timing rather than correctness.

Each preset carries its `source` (the product), its `stress` (what about it is
hard, in one line) and a `description` written for someone who has never seen
the product. `fromI3Layout`, `fromGoldenLayout`, `fromDockview` and
`emacsFrame` convert those products' own layout formats into presets, so you
can bring a layout of your own in the same way.

## Develop

```bash
npm install
npm test
npm run build
npm run lint
npm run ladle    # opens the playground at http://localhost:61000/
```

Design / planning docs live under `docs/superpowers/`. Canonical reference:
[`docs/concepts.md`](docs/concepts.md).
