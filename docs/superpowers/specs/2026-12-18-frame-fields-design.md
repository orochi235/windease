# Every geometric field names its kind, and one transformer carries it

**Status: built** 2026-12-18, for 3.0.0, under Mike's go-ahead for all seven scour optimizations. It ends
the `[scour]` entry in `TODO.md` about strategy wrappers (about 80 defects, 2 high).

## The problem

Three wrappers carry the inner strategy's result into their own frame, and each lists the fields itself:

| Field | `desktop/mirror.ts` | `page.ts` | `warp.ts` |
| --- | --- | --- | --- |
| `placements`, `affordance.rect`, `channels` | yes | yes | yes |
| `sticky`, on the result and on an affordance | yes | yes | yes |
| `GRID_SEAM_BANDS` | yes | **no** | yes |
| `overflow` | yes | yes | yes |
| `bounds`, `bury`, `buryTravel`, `seamSlice`, `reveal`, `hitEdge`, `cursor` | yes | not needed: a shift leaves them alone | only `buryTravel` |

A new field added to `Affordance` or `LayoutResult` compiled without any of them knowing. The page gap was live:
`src/layout/wrapper-fields.test.ts` reproduced it. With `bar: 20` on top, the seam moves down 20 and its
bands stay, so a tilt over a page over a grid draws the seam's pieces in the wrong rows. The inward trip has the same
gap: page's `affordance` view shifts only `rect`.

## The change

### 1. A table of field kinds that must be complete

`src/layout/frame-fields.ts`:

```ts
const AFFORDANCE = { id: 'free', rect: 'rect', sticky: 'inset', [GRID_SEAM_BANDS]: 'bands', cursor: 'cursor', ... }
  satisfies Record<keyof Required<GridSeam>, FieldKind>;
const RESULT  = { placements: 'rects', sticky: 'insets', overflow: 'overflow', ... } satisfies Record<keyof Required<LayoutResult>, FieldKind>;
const PAYLOAD = { dx: 'delta-x', point: 'point', grabOffset: 'offset', grabRatio: 'ratio', ... } satisfies Record<...>;
const EVENT   = { layoutPointer: 'point', layoutViewport: 'area', payload: 'payload', ... } satisfies Record<...>;
```

`satisfies Record<keyof ...>` is what forces the decision: a new field does not compile until someone says what kind it
is, and `'free'` is an answer they have to write down.

### 2. One transformer for mirror and page

Both frames are the same map, one per axis: flipped or not, with a leading and a trailing margin.

```ts
interface AxisFrame { flip: boolean; lead: number; trail: number }
interface Frame { x: AxisFrame; y: AxisFrame; inner: Size }
carryResult(result, frame); carryAffordance(a, frame, 'out' | 'in'); carryEvent(e, frame, 'in'); carryPoint(p, frame, dir);
```

It walks the tables and has one handler per kind, so it lists no fields. `mirror.ts` becomes `mirrorOf` returning a
`Frame`; page's `shift`, `shiftInset`, its sticky and overflow blocks, and its `point` / `viewport` / `affordance` views
go. Unscoped resize edges (`desktopResizeEdge`) stay with the `edge` kind.

### 3. Warp reads the same tables

Warp is not a per-axis map: a seam follows its pane, and a sticky inset is measured from its group. `mapResult` keeps
its arithmetic, but as handlers keyed by kind: `satisfies Record<Exclude<FieldKind, 'free'>, Handler>`. A new field of a
known kind is carried; a new kind does not compile until warp handles it.

### 4. Strategies recognized by what they do

These compare an id or a name, so a wrapped or re-registered strategy is missed. Snapshot migrations are exempt: they
read old data.

| Where | Asks |
| --- | --- |
| `focus/strategy-visibility.ts:176,179` (`hasCurrentFocusLayout`) | can it say what it shows without a viewport |
| `focus/strategy-visibility.ts:261,270` (`wrappedSelectionConfig`) | does it show one child (stack), or a row (strip) |
| `focus/navigable.ts:88`, `container-host/outcome-preview.ts:248` | is this a row |
| `split.ts:81` | is this a row along the split's axis, so a split can flatten into it |
| `container-host/strategy-calls.ts:184` | can it bring a hidden child back |
| `react/affordance-hit.ts:34` | do its seams sit between siblings |

Add `arranges?: 'row' | 'stack' | 'grid'` to the strategy, forwarded by the wrappers, and read it through one function,
`arrangementOf(store, node)`, which unwraps through `wrappedStrategy` and falls back to the built-in for an unregistered
id. Making a new group still writes `STACK_STRATEGY_ID` or `SPLIT_STRATEGY_ID`; that is naming, not recognizing.

### 5. What keeps it from coming back

The `satisfies` tables, and two lint rules. `scripts/one-frame-mapper.grit` refuses an affordance copied with a new
`rect` in a wrapper. `scripts/one-strategy-reader.grit` refuses comparing a `strategyId` or a strategy's `.name` to a
literal or a constant.

Two things turned out differently. A reveal is checked by laying out with the pane back, so it asks nothing about the
kind of strategy. And what a wrapper wraps is kept on the strategy under a symbol rather than in a `WeakMap`, so a copy
made by spreading one is still recognized.

## Build order

1. Done: `wrapper-fields.test.ts` reproduces the page gap.
2. The tables and `carryResult` / `carryAffordance` / `carryEvent`, with a test that carries a result holding every field
   out and back and gets the original. Mirror moves first (its tests are thorough), then page. Drop the `it.fails`.
3. Warp's `mapResult` by kind. Its output must not change: compare old and new over the warp test fixtures.
4. `arranges` and `arrangementOf`, one call site at a time, each with a wrapped strategy in its test.
5. The lint rule, README, CHANGELOG, and the strategy guide. A custom strategy that behaves as a row or a stack sets
   `arranges`.

A story: the `Page` story over a resizable grid with a top bar, its seams dragged in a browser test.
