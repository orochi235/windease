# One builder for what a layout is run with

**Status: built, 2026-12-18**, for 3.0.0, under Mike's go-ahead for all seven scour optimizations. It ends the last
`[scour]` entry of 2026-12-17 in `TODO.md`, about callers outside the host assembling strategy inputs (about 60 defects).

## The problem

A strategy reads items, hidden slots, state, options, and a pointer. The host builds an item with `layoutItemFor`, which
adds the collapse the policy holds it at, the size measured for it wherever it is drawn, and a lock a nested strip puts on
its resize. Everything else that runs a strategy, or asks it something, starts from `nodeToLayoutItem` and adds what it
remembers:

| Caller | Collapse | Measured size | Nested strip lock | Host's child filter |
| --- | --- | --- | --- | --- |
| `layoutItemFor` (the host) | yes | yes, wherever drawn | yes | yes |
| `projectFloatItems` (`tear.ts`, `replace-slot.ts`) | yes | passed in | **no** | by some callers |
| `itemsIn` (`dnd/DragEngine/accept/check.ts`) | yes | its own two lookups | **no** | **no** |
| `tornSize` (`dnd/DragEngine/commit/tear.ts`) | yes | this parent only | **no** | **no** |
| `shownChildren` (`focus/strategy-visibility.ts`) | yes | this parent only | **no** | yes |
| `proposedPane` (`split.ts`) | yes | passed in | **no** | no |
| `dropBranchVisible` (`dnd/DragEngine/tree.ts`) | **no** | **no** | **no** | through `includes` |
| `useStack`'s fallback tab | yes | **no** | yes | through `members` |
| the four `floats` / `hasImplicitPosition` questions, an arriving float | **no** | one of the five | **no** | not asked |

Every cell that says no is a place where a strategy is asked about a pane that is not the one it draws.

## The change

### 1. A context whose every part must be given

`src/layout-node-adapter.ts` holds the builder:

```ts
/** What a container's layout reads besides the tree. No part is optional, so a caller cannot forget one. */
export interface LayoutContext {
  natural: NaturalSizes | undefined;   // a map, or a lookup by id
  drag: CollapseDrag | undefined;
  includeChild: ((node: Node) => boolean) | undefined;
  pointer: LayoutPoint | undefined;
}
layoutContextOf(store, parent)               // what the container's mounted or headless host uses
layoutItem(view, child, ctx, projection?)    // one child
layoutRow(view, parentId, ctx, projection?)  // { items, hidden }
layoutInput(row, ctx, { container, state, options })   // the whole argument to layout()
UNHOSTED                                     // the context of a container nothing draws
```

A caller passes the host's context, or spreads it and overrides a part. Leaving one out does not compile.

### 2. A projection says what differs from the tree

`RowProjection` is `{ children?, departing?, collapse? }`: the children to lay out when a drop or a departure changes
them, a child to treat as hidden, and the collapse answers for that tree. `shownChildren` and the float destination use
it in place of a loop of their own.

### 3. Who keeps a bare item

`arrangementOf`'s filters ask only which children a wrapper passes inward, from inside the builder's own lock check, so
they read a bare item. They move to `src/focus/arrangement.ts`, the only file besides the builder that may call
`nodeToLayoutItem`. It stays in the public API.

### 4. What keeps it from coming back

The required fields, and `scripts/one-layout-input.grit`, which refuses `nodeToLayoutItem`, and a `layout()` argument
written out by hand, elsewhere in `src`. `src/layout-input.test.ts` records the items every hook is handed and compares
them with the ones the host lays out; before this, five of the six hooks it checks differed.

## Build order

1. `src/layout-input.test.ts`, failing for the gaps in the table.
2. `LayoutContext` and the builder; the host and `runStrategyWithOptions` move onto it.
3. The callers in the table, one file at a time.
4. `arrangement.ts`, the lint rule, and the changelog.
