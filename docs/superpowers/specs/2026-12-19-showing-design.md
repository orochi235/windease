# One answer to whether a pane is showing

**Status: built, 2026-12-20.** Approved by Mike, 2026-12-19: it stays internal for 3.0.0, and this is built last. It ends the `TODO.md` entry "Nothing gives one answer to whether a pane
is showing".

## The problem

Seven places answer it, each from a different mix of sources:

| Where | Lifecycle | Strategy | Last drawn geometry | On doubt |
| --- | --- | --- | --- | --- |
| `shownChildren` (`focus/strategy-visibility.ts`) | no | yes | no | `undefined` |
| `isShownInAncestors` (`focus/successor.ts`) | yes | yes | no | showing |
| `isOpenPane` (`focus/navigable.ts`) | no | yes | yes | depends on the branch |
| `shownBranch` (`focus/announcer.ts`) | yes | yes | yes | showing |
| `measuredPeer`, `reachableArrivals` (`focus/announced-order.ts`) | partly | yes | yes | depends on the branch |
| `dropBranchVisible` (`dnd/DragEngine/branch.ts`) | yes | its own run of it | no | showing |
| `usePublishGeometry` (`react/focus/`) | one node | `unplaced` only | writes it | showing |

They disagree for two reasons:

- **The question differs, and the code does not say so.** Focus needs a pane big enough to enter. A drop needs only a place,
  so a pane collapsed to an edge counts. Both are spelled as a boolean.
- **The sources are from different moments.** The strategy answers for the tree now, and geometry for the last frame. Each
  caller has its own rule for which to believe, and `isOpenPane` alone has twelve exits.

A keyword count finds 110 library defects that pair a hidden, collapsed, or unplaced pane with focus,
navigation, or a drop target (2.6% of 4,228). The entry's 9% came from a looser filter. 106 of the 110 are fixed, one site at a
time. The announcer (13) and `navigable.ts` (10) lead.

## The change

### 1. An answer that says why

```ts
type Showing =
  | 'open'       // drawn, and large enough to enter
  | 'small'      // drawn, under MIN_NAVIGABLE_PX
  | 'collapsed'  // held at an edge by the collapse policy
  | 'unplaced'   // the strategy leaves it out: another tab, page, or zoom, or no room
  | 'filtered'   // the host's includeChild refuses it
  | 'hidden'     // its lifecycle
  | 'unknown';   // nothing has laid this container out, and the strategy cannot say

childrenShowing(view, parent, projection?): ReadonlyMap<NodeId, Showing>;
showingOf(view, id, projection?): { showing: Showing; at: NodeId };  // the outermost ancestor that is not open, or itself
```

`src/showing.ts` holds both. A pane a drag has opened is `'open'`. The projection is today's `VisibilityProjection`, so
succession can ask about a tree after a departure.

### 2. Each caller names what it accepts

```ts
const ENTERABLE = accepts({ open: true, small: false, collapsed: false, unplaced: false,
                            filtered: false, hidden: false, unknown: true });
const DROPPABLE = accepts({ open: true, small: true, collapsed: true, unplaced: false,
                            filtered: false, hidden: false, unknown: true });
```

`accepts` takes a `Record<Showing, boolean>`, so a new state does not compile until every caller has decided. `'unknown'` was
the silent case, and now each caller writes its answer down.

### 3. One rule for geometry

Geometry settles only what the tree cannot:

1. If the tree gives any answer but `'unknown'` or `'open'`, that stands. A stale rectangle cannot bring a pane back.
2. If the tree says `'open'`, geometry may lower it, but only when it was measured from the current tree. A CSS-hidden or
   zero-size element counts here.
3. If the tree says `'unknown'`, geometry decides. With no geometry it stays `'unknown'`.

The second rule needs a rectangle to know its tree, so `GeometrySource` gains an optional `isCurrent?(id)`. The built-in
registry records the store version each host drew from. A custom source without it is believed, as today. This replaces
`isNewlyRevealed` and the announcer's `arriving` exception, which both guess whether a rectangle is stale.

`isPlaced` and `isCollapsed` stay for sources that supply them. Only `src/showing.ts` reads them.

### 4. The cache moves with it

`branch.ts` caches each parent's answers because a drag asks on every pointer sample. That cache moves into
`childrenShowing`, keyed the same way and bypassed for a projection, so navigation gets it too.

### 5. What keeps it from coming back

`scripts/one-showing-reader.grit` refuses `strategy.shownChildren`, `isPlaced`, and `isCollapsed` outside `src/showing.ts`
and the strategies that implement or forward them. A check for `lifecycle.state === 'visible'` stays legal: split and layout
code asks about lifecycle and means it.

## Out of scope

- Whether a DOM element is rendered (`isVisibleFocusTarget`). It feeds geometry, and a core function cannot ask it.
- Whether a pane is scrolled out of view. Such a pane is showing, and focusing it scrolls to it.
- `<Workspace>` roots hidden by a root zoom. They have no parent strategy. `workspace.ts` keeps its answer, and reports it
  through geometry.

## Build order

1. A table test: every `Showing` state, under strip, stack, grid, page, and a wrapped strategy, asked of all seven places.
   Where they differ today, record which answer is right.
2. `src/showing.ts` from the body of `shownChildren`, which becomes a thin filter over it.
3. `dropBranchVisible`, with the cache. Compare drag cost before and after.
4. Succession, then navigation with the geometry rule, then the two announcer files.
5. The lint rule, and a keyword script in `scripts/defect-patterns/` to count again once scour has delved it.

A story: a stack, a paged grid, and a collapsible dock side by side, with arrow keys, closing a pane, and a drag all driven
in one browser test.

## As built

Where the code differs from the design above:

- `showingOf` became `firstRefused(view, id, accepts)`. One answer for a branch hides a fault: a pane on the tab behind,
  inside a container too small to enter, would have read as `'small'`, which a drop takes. It returns the nearest pane the
  caller's table refuses.
- An eighth state, `'mounted'`: registered and never shown. A drop takes it, since a headless target can mount before its
  first pane shows. Focus does not.
- `'small'` also covers a pane drawn at full size that its strategy's own `shownChildren` leaves out. That hook is public
  and says what can take focus. A wrapper around a strategy with no such hook is not asked, because it answers by laying
  out without the hidden children (focus D229).
- Every host drawing a container is asked, and a pane any of them shows is showing (focus D224).
- `isCurrent(id, view)` takes the view, since navigation asks about the published tree and announcements about truth. The
  registry compares what a container was drawn from, in `src/react/focus/drawn-frame.ts`, not a store version: the version
  moves on every unrelated write, and a container that does not redraw would never be current again.
- The announcer still works out what changed since the last frame, in `src/focus/revealed.ts`, for a source with no
  `isCurrent`. Dropping it would have silenced announcements for canvas hosts that work today. It is now one `isCurrent`
  among others and not an exception in each caller.
- A reorder's announcement still believes the geometry for a pane both arrangements show (`believe`), whichever it measured.
- The cache is for truth with no projection. Navigation asks about the published tree, which has no version, and keeps its
  own answers for one key press.

What it costs: one drop-branch check, through a strip, a paged grid, and a stack of 100 tabs, on teitou (2026-12-20).

| | Before, p95 | After, p95 |
| --- | --- | --- |
| Nothing written since the last sample | 1.0 µs | 1.9 µs |
| First sample after a write | 48.8 µs | 122.3 µs |
| A store with a collapse policy, which is never cached | 49.9 µs | 111.9 µs |

It lays out every container on the path, where the old check asked `shownChildren` first and laid out only on a refusal.
