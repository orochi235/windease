## A grafted mounted tab never becomes the active tab when first shown
- where: src/snapshot/graft.ts:106 (graft)
- scenario: Save a mounted subtree root before its first show, graft it into an established tab stack with show: 'dropped', then call showNode on the incoming root. Graft opts out of normal registration activation and its explicit selectArrival call supplies no deferral callback. The mounted root is excluded from the stack at that call, so the subsequent show leaves the old tab active. A normally registered mounted tab records its arrival and activates on first show.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: missing deferred arrival
- confidence: sure

## Legacy split migration lets preferred sizes override the flexible pane's extent
- where: src/snapshot/migrate/v5.ts:169 (restoreSplitSizing)
- scenario: Load a v4 horizontal split in an 800px viewport with a 4px gutter. The first pane stores size.w = 240 and the second has only hints.preferredSize.w = 200. Legacy split gives the second pane the remaining 556px. Migration sees the first pane's explicit size and skips adding shares to the entire row, so strip takes the second pane's preferred 200px as a pixel request and leaves 356px empty. A hidden saved pane with size.w also prevents shares from being assigned to otherwise equal visible panes.
- evidence: read
- severity: medium
- size: function
- cause: row-wide early return on a pixel request
- confidence: sure

## Saving a recursive split before its first layout loses its nested seams
- where: src/snapshot/migrate/v5.ts:245 (migrateToV5)
- scenario: A v4 app registers a recursive split and three visible children, then saves before any layout initializes container.state. The legacy strategy can initialize this snapshot directly from the saved children, yielding a split between the first pane and a nested split holding the other two. Migration sends absent state through the invalid-tree fallback and creates one flat strip. Its seams now operate on a single row instead of independently controlling the outer and nested divisions.
- evidence: read
- severity: medium
- size: function
- cause: absent lazy state treated as malformed state
- confidence: sure

## Files read

src/snapshot/build-node.ts
src/snapshot/deserialize.ts
src/snapshot/graft.ts
src/snapshot/index.ts
src/snapshot/migrate/renames.ts
src/snapshot/migrate/v4.ts
src/snapshot/migrate/v5.ts
src/snapshot/migrate/v6.ts
src/snapshot/parse.ts
src/snapshot/serialize.ts
src/snapshot/types.ts
src/snapshot/validate.ts

<!-- done: 3 findings, files read: 12 -->
