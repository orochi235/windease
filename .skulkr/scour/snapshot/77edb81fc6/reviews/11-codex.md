## A registration listener can cause a duplicate-ID throw halfway through graft or hydrate
- where: src/snapshot/graft.ts:109 (visit)
- scenario: A node.registered listener creates a default child under the arriving root using the ID of a child still queued in the snapshot. Initial validation passes and the root is attached. The later saved child registration throws DuplicateNodeError and leaves the graft partially applied. In-place hydrate has the same sequence after discarding the old tree. The loader needs to account for incoming IDs throughout registration so an ordinary initialization listener cannot cause this partial failure.
- evidence: read
- severity: medium
- fix: src/snapshot/deserialize.ts, src/store/lifecycle.ts
- size: design
- cause: ID validation ends before synchronous registration callbacks
- confidence: sure

## In-place hydrate restores focus onto a replacement that rejected the saved node
- where: src/snapshot/deserialize.ts:84 (hydrate)
- scenario: The saved focused node arrives and a node.registered listener unregisters it and installs a different, focus-capable node with the same ID. Hydrate applies the rejected node's saved focus to the replacement and can blur the listener's chosen focus. It should restore focus only to the surviving saved node.
- evidence: read
- severity: medium
- size: function
- cause: focus restoration checks the ID without checking the restored lifecycle
- confidence: sure

## Migrated nested split groups bypass the saved split's drop and drag-out locks
- where: src/snapshot/migrate/v5.ts:246 (convert)
- scenario: Save a legacy split with a nested branch containing B and C, and lock dragOut and accept on the split container. Before migration, B and C were direct members of the locked container. After migration, moving B to an outside container succeeds because its immediate parent is the new unlocked strip group. A move into the new group also bypasses the original accept lock.
- evidence: read
- severity: medium
- size: function
- cause: synthetic containers inherit arrange but omit membership permissions
- confidence: sure

## Removing and reinstalling a container during registration still loads the rejected container's children
- where: src/snapshot/build-node.ts:64 (isLiveSnapshotContainer)
- scenario: A node.registered listener replaces an arriving parent's empty saved strip with a grid by calling removeContainer and ensureContainer on the same node. Hydrate and graft load the strip's saved children into the listener's grid because the node's lifecycle object survives both calls. A replacement container should receive the same treatment as a removed container.
- evidence: read
- severity: low
- fix: src/snapshot/deserialize.ts, src/snapshot/graft.ts, src/store/container.ts
- size: function
- cause: lifecycle identity does not identify a container installation
- confidence: sure

## Migrated split groups leave their own gutter out of the pane's size limits
- where: src/snapshot/migrate/v5.ts:111 (splitGroupHints)
- scenario: Load a horizontal split with a nested horizontal pair, gutterSize 8, and both nested panes at a 100px minimum. The new group tells its outer strip that 200px is sufficient, although its own strip needs 208px to fit both panes. The outer seam can shrink it to 200px and leave its contents overflowing. The same missing gutter in the upper bound can cap the group before both children reach their saved maximum sizes.
- evidence: read
- severity: medium
- size: function
- cause: parallel group bounds sum pane extents without the inner gap
- confidence: sure

## A mounted pane can inflate a migrated strict split's capacity
- where: src/snapshot/migrate/v5.ts:176 (flatten)
- scenario: Save a strict split with two visible panes and a third pane registered but still mounted, before its next showNode call. When the split has no initialized state, migration sets maxItems to three even though the old strategy only admitted a pair and the mounted child did not participate in layout. A third visible pane can now be dropped into the row.
- evidence: read
- severity: low
- size: line
- cause: mounted children are counted as shown when deriving the cap
- confidence: sure

## A deep tree can serialize successfully and then overflow the stack when loaded
- where: src/snapshot/validate.ts:98 (walk)
- scenario: A host represents deeply nested imported groups by registering one container per level, then saves the tree. The serializer walks an explicit stack, and each saved node contains only its immediate links, so neither serialization nor JSON encoding requires deep recursion. Loading the resulting valid file eventually throws RangeError in recursive validation or registration, depending on the runtime stack limit.
- evidence: read
- severity: low
- fix: src/snapshot/deserialize.ts, src/snapshot/graft.ts
- size: function
- cause: recursive walks over an unbounded snapshot hierarchy
- confidence: likely

## Files read

src/snapshot/build-node.ts
src/snapshot/deserialize.ts
src/snapshot/graft.ts
src/snapshot/index.ts
src/snapshot/migrate/renames.ts
src/snapshot/migrate/v4.ts
src/snapshot/migrate/v5.ts
src/snapshot/parse.ts
src/snapshot/serialize.ts
src/snapshot/types.ts
src/snapshot/validate.ts

<!-- done: 7 findings, files read: 11 -->
