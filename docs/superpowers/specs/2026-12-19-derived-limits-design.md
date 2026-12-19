# A container's size limits come from its children

**Status: built, 2026-12-19.** Approved by Mike the same day: derived maximums ship, and there is no opt-out. It ended the
`TODO.md` entry "A nested group's size limits do not follow its panes" (scour snapshot D58).

## The problem

A seam stops at `hints.minSize` and `hints.maxSize` of the two panes beside it. When one of them is a group, those are the
group's own hints, and nothing inside it counts. Three places work around that by copying limits onto the group once:

| Where | Copies |
| --- | --- |
| `splitGroupHints` (`snapshot/migrate/v5.ts`) | both children's limits, added up along the axis |
| `replacementSizingHints` (`split-fit.ts`) and `splitWrapperHints` (`dnd/structuralDrop.ts`) | the wrapped pane's limits |
| `blenderSplit` and `blender-merge.ts` (a preset) | a floor computed by hand, and again after each merge |

A copy goes stale. Lower a pane's minimum, add a pane, or move one out, and the outer seam still stops at the old number.
A group the app builds itself gets no copy, so its outer seam crushes the panes inside.

## The change

### 1. A strategy says what its children need

```ts
/** The least and most this container can measure with its children inside their own limits. */
limits?(input: { items: LayoutItem[]; options: Record<string, unknown> }):
  { min?: Partial<Size>; max?: Partial<Size> } | undefined;
```

It is pure, like `layout`, and it needs no container size. The children's own limits arrive on `items`, already derived, so
nesting needs no extra code.

| Strategy | Minimum | Maximum |
| --- | --- | --- |
| `strip`, along the axis | the floors added up, with gaps and padding | the same sum, only when every pane has a maximum |
| `strip`, across the axis | the largest floor, with padding | the smallest maximum, with padding |
| `stack` | the largest floor of any tab, with the tab band | none |
| `grid`, `desktop`, `floating`, `page`, a custom strategy without the hook | none | none |

- A strip under `overflowMode: 'scroll'`, `'unplaced'`, or `'overlap'` has somewhere to put panes that don't fit, so it
  derives nothing along its axis. Across it, the floor still holds.
- A stack counts every tab, not just the open one, so switching tabs never moves an outer seam.
- A strip with a `zoom` still counts every pane, so zooming never moves a seam either.
- A collapsed pane counts as the extent it is held at. A hidden or filtered-out pane does not count.
- A turned pane counts its limits as strip reads them today, as the slot's and not the drawn box's.
- Mirror and warp forward the hook. Page does not: its pages are not all on screen.

### 2. The adapter puts it on the item

`itemIn` (`layout-node-adapter.ts`) builds every `LayoutItem`, so it is the only place that derives. When the child is a
container, it combines the two sources:

- minimum: the larger of the group's own and the derived one;
- maximum: the smaller of the two;
- if they cross, the minimum wins.

`node.hints` is never written. Because the builder takes a tree view, a drop preview derives from the outcome tree and
agrees with the commit.

### 3. Code that reads a limit off the node

These read `node.hints` directly and would keep the old answer. Each moves to the item:

- `checkedFloor`, `paneLimits`, and `strictPane` in `split.ts`, so a strict split counts what is inside a group;
- `floorOf` and `ceilingOf` in `workspace.ts`, so a `<Workspace>` seam stops at what a root's panes need;
- `zoomSize`'s caller in `desktop-controls.ts`, which would otherwise disagree with `desktop/place.ts`.

A lint rule, `scripts/one-limits-reader.grit`, refuses `hints.minSize` or `hints.maxSize` read off a node anywhere else in
library code.

### 4. The outer host hears about it

A host re-lays out for its own children. It must now also do so when a hint, a placement, a lifecycle state, or a config
changes deeper down. `stripResizeDependency` already walks this path for resize locks. It becomes `limitsDependency`, and
stops at the first container whose strategy has no `limits`.

### 5. The copies go

The migration and the two wrapper helpers stop copying `minSize` and `maxSize`. They keep `preferredSize`, `aspect`, and
`sizing`, which describe the slot. `stackHints` goes with them, since the stack's own hook adds the band. The Blender preset
drops its arithmetic, and its golden sizes must not change.

## What apps will notice

- An outer seam stops where the panes inside would go under their floors. Today it crushes them.
- A row of nested groups that no longer fits reports `overflow`, as a flat row of the same panes does.
- A snapshot saved after a wrap holds copied limits, and nothing marks them as copies. They still count as the app's own, so
  that group can stay too tight until the app clears them.

This changes visible behavior, so it belongs in 3.0.0.

## Build order

1. Failing tests: D58's scenario, a pane moved out of a group, and a preview against its commit.
2. The hook on strip and stack, with the wrappers forwarding it.
3. The adapter and the invalidation, checked with `compare-stores.mjs`. Only trees with nested limits may differ.
4. The direct readers, one file at a time, then the lint rule.
5. Remove the copies and the preset's arithmetic.
6. A story with nested splits and a control for a pane's minimum, its outer seam dragged in a browser test.

## As built

Where the code differs from the design above:

- A zero maximum across a strip's axis caps nothing. `{ w: 48, h: 0 }` is how every preset says "width only".
- A strip with `justify` other than `start` derives no maximum, since it asks for spare room. One whose panes are all
  collapsed, or that has none open, derives nothing.
- `zoomSize` takes its maximum from the item its dispatcher holds, since a layout module must not import the adapter.
- `stackHints` and `splitGroupHints` are deleted, not changed. `limitHints(tree, node)` is the reader for code with no item.
- The host's dependency walk is `nestedLayoutDependency`.
- `applyStrictFloor` still reads the pane's own floor, because it writes it back. It is the lint rule's one exemption.

What it changed, measured against `main`:

- With panes that have minimums, `compare-stores.mjs` operations changed 536 of 11,250 layouts, every one of them in a
  container with a nested container. Store state and events matched throughout. The committed script sets no hints; that run
  used a copy that gave each pane a `minSize`.
- Of the shipped presets, only `blender-recursive-split` moved: the splits around its innermost areas now keep the header
  floor. Removing the preset arithmetic moved nothing.
- The trading-desk preset restored on a laptop gives its center column the 744 px its ladder row needs. The row used to
  overflow a narrower column.
- A strict split of a row holding a 250 px group now refuses below 300 px, as a flat row does. It accepted 50 px.
- A strict `direction: 'both'` split is accepted beside a fixed-width pane, and with `fill: false`, where it was refused.
