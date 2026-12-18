# A pin is a flag; its slot is its place in the order

**Status: proposed** (2026-12-17). For Mike, and for whoever builds it. It ends the `[scour]` entry in `TODO.md` about
pins and child order holding the same fact (about 130 defects, three of them high).

## The problem

`membership.placement.pinned` is a number, and after every operation it equals the child's index in its parent's
`childOrder`. The two live on different records, so anything that writes an order must then rewrite the pins:

- `clampPins` runs after moves, reorders, removals, and wraps, seven call sites in `src/store`.
- `serializeTrees` has a second pass that renumbers pins after leaving out destroyed children.
- The publisher renumbers pins when it withholds a sibling, and keeps the real number in a `withheldPins` side table.
- Snapshot parsing and the v4 and v5 migrations each renumber them.

A path that forgets leaves a pin pointing at another child's slot. Fixing one such path does not stop the next.

## The change

`placement.pinned` becomes `true` or absent. The slot is `childOrder.indexOf(id)`, so there is no second copy to agree.

- `getPinnedIndex(id)` keeps its signature and derives its answer. `setPinned(id, at?)` and `unpin(id)` are unchanged.
- Holding a slot needs the order from *before* a change. One function in `src/store/move/order.ts` becomes the only
  writer of `childOrder` on an existing container: it takes the new membership and the moving ids, reads the held slots
  from the order the operation started with, and writes the result. `clampPins`, `changePins`' index rewrites, and
  `c.pinnedIndexOf` go.
- An operation that removes several children resolves the held slots once, at the end, against its starting order.
  Doing it per removal would give a different answer from today's when a pin is squeezed and then has room again.
- The publisher's pin projection and `withheldPins`, and the serializer's second pass, are deleted.
- A lint rule, as for pointer sessions, refuses a write to `childOrder` outside that function.

## What breaks

| You relied on | Now |
| --- | --- |
| Reading `placement.pinned` as an index | `store.getPinnedIndex(id)`, or the item's position |
| `node.pinnedChanged` when a pinned child's slot shifts | It fires on pin and unpin. A shifted slot is `node.reordered` |
| Snapshot version 5 | Version 6. Version 5 migrates on load: a number becomes `true` |

`src/layout/capacity.ts` and `grid/cells.ts` ask only whether an item is pinned, so strategies behave the same. None of
weasel, brainhouse, lexitron, rosee, or astv reads a windease pin.

## How it is checked

The existing pin tests pass with only their reads of the raw number changed. A random-operation test runs the same
operations through the store before and after and compares `childOrder` and `getPinnedIndex` at every step, as the
transactions work did. Breaking the writer on purpose must fail it.

## Decision needed

Whether this goes into 3.0.0. It should: it changes a public shape, and 3.0.0 is unreleased and already held for drop
projection.
