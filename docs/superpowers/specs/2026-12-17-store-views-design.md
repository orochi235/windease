# A computation reads one view of the store

**Status: built** 2026-12-17, for 3.0.0, under Mike's go-ahead for all seven scour optimizations ("all of these
changes will go into the next version. keep working through them"). It ends the `[scour]` entry in `TODO.md`
about choosing between truth and the published view (about 120 defects, seven of them high).

## The problem

A throttled store holds two trees: truth, and the published tree its subscribers last saw. Each read picks one by
method name, and the names don't say which:

| Method | Reads |
| --- | --- |
| `getNode`, `getChildren`, `getParent`, `getAncestors`, `getContainerView`, `rootIds`, `focusedId` | published |
| the same nine with a `Truth` suffix | truth |
| `getPlacement`, `getMeta`, `getActivity`, `getContainerState`, `getLock`, `isLocked`, `getPinnedIndex`, `isContainer`, `isMember`, `canFocus` | truth |

So `store.getNode(id)` and `store.getPlacement(id)` can describe different moments. Helpers take the whole `Store`, so a
caller cannot say which tree it is asking about, and one computation ends up mixing both. `resolveCollapse` reads
published and `resolveLiveCollapse` truth; `shownChildren` takes a `published` flag; `drawnParentOf` reaches back
through `tree.store` for the other tree.

Most of the parts of a fix exist already, one per subsystem: `LayoutTree`, `TruthReader`, `CollapseSource`, and
`NodeLookup` are all "a tree to read from".

## The change

One interface, `StoreView`, with two branded kinds:

```ts
interface StoreView {
  readonly view: 'truth' | 'published';
  readonly store: Store;              // policies, hosts, and commands; never records
  readonly nodes: ReadonlyMap<NodeId, Node>;
  readonly rootIds: readonly NodeId[];
  readonly focusedId: NodeId | null;
  getNode(id): Node | undefined;      // and getChildren, getParent, getAncestors, getRoot,
                                      // getContainerView, getPlacement, getPinnedIndex, getLock, …
  stateOf(machine): state;            // a trial's records hold live machines
}
interface TruthView extends StoreView { readonly view: 'truth' }
interface PublishedView extends StoreView { readonly view: 'published' }
```

- `store.truth` and `store.published` return them. A trial's outcome is a `TruthView`, as it is in effect today.
- `LayoutTree`, `TruthReader`, `CollapseSource`, `publishedTree`, `liveLayoutTree`, and `outcomeTree` are replaced by it.
- A function that computes from the tree takes a view, not the store. Where either will do it takes `StoreView`; where
  only one is right it names it, and passing the other is a type error. Commands, and checks made on a command's
  behalf, take `TruthView`.
- The nine `*Truth` methods go. `store.getNode` and the other published reads stay as the store's own shorthand,
  because that is what an app reading its store wants, and the ten truth-only reads stay for the same reason. Library
  code may use neither.
- A lint rule refuses a record read off a `Store` in library code, so the choice is always made by naming a view.

A few computations really do compare the trees: a keyboard move waits while they differ, and focus goes only to a pane
that is in both. Those take both views as two arguments.

## What stays apart

The entry also asks for dependent records to publish as one group. Pins were the main case, and a pin no longer has a
second record to agree with. Order and membership already publish together (`linkChanges`). Nothing else is changed in
the publisher; if defects of that kind are still being filed after the next delve, that is a separate entry.

## What breaks

`store.getNodeTruth(id)` becomes `store.truth.getNode(id)`, and likewise for the other eight. Checked 2026-12-17: none of
weasel, brainhouse, lexitron, astv, or collego calls one.

## Order of work

Each step leaves the suite passing and is its own commit.

1. `StoreView`, `store.truth`, `store.published`, and the trial's reader as a `TruthView`.
2. Layout and collapse: `LayoutTree` and `CollapseSource` become `StoreView`.
3. Focus, then drag and drop, then the container host, then split, tear, and move.
4. React and the snapshot code.
5. Remove the `*Truth` methods, and add the lint rule.

## How it is checked

The types do most of it: after step 5 a mixed read does not compile or does not lint. Behavior is compared as it was for
pins, with the same random operations through the old and new bundles, this time on a throttled store with a fake clock,
comparing both views after every step. A difference is either a bug in the change or one of the mixed reads this is
meant to remove, and each is looked at.

## Decided while building

- Code that really compares the two trees (`focus/navigable.ts`, `focus/resolve.ts`, `dnd/seamIndex.ts`,
  `DragEngine/landing.ts`) takes the store and names the view at each read, rather than taking both views as two
  arguments: two arguments could come from two stores. Commands and host code do the same.
- `resolveCollapse`, `isEmptyContainer`, `childToLayoutItem`, `getLayoutNodes`, `accessibleName`, `chooseSuccessor`, and
  `destroyBlockedBy` are exported, so taking a view breaks them. The README lists each.
- `published.getPinnedIndex` reads the published tree. The old published layout tree read pins from truth.
- A raise that holds implicit positions, and the item a host makes for an arriving pane, read truth throughout. They
  read lifecycle and locks from the published tree before.
- The lint rule goes by name: it refuses a record read on anything called `store`. With the store's shorthand reads made
  private for one typecheck, the library had no other read that went around a view.

Checked with `scripts/compare-stores.mjs` against `55a65d11`: 10,000 unthrottled operations and 70,000 throttled ones
gave the same truth, published tree, and host layouts after every step. The published tree was behind truth after about
90% of the throttled ones.
