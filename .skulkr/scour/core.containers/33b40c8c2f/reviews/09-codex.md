## A close request can reach an unregister listener even when a descendant blocks the cascade
- where: src/close.ts:24 (requestClose)
- scenario: A desktop window contains a child with lock.destroy. The app uses a documented close listener that answers by calling store.unregisterNode(id). Closing the visible, unlocked window returns true, but the listener's unregister call throws LockedError for the child and the emitter logs it. The close gate should account for the same cascade lock that the documented unregister response checks.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: destroy check only examines the requested node
- confidence: sure

## Formatting a policy exception can throw instead of leaving the container open
- where: src/collapse.ts:114 (resolveCollapseFor)
- scenario: A custom policy throws a Symbol sentinel for an empty child container. Template interpolation in the catch throws TypeError before trace runs, even with tracing disabled. Layout fails instead of leaving the container open as documented.
- evidence: read
- severity: low
- fix:
- size: line
- cause: implicit conversion of an arbitrary thrown value
- confidence: sure

## DropConfig accepts a fit rule with no cell mode to enforce it
- where: src/container-config.ts:43 (DropConfig)
- scenario: A caller types a grid's drop settings as DropConfig and supplies { cell: false, fit: 'refuse' }. Both preset and store-driven React hosts skip requireCell when cell mode is off, so an ordinary insertion can still land. The type should require cell mode when a fit rule is supplied.
- evidence: read
- severity: low
- fix:
- size: design
- cause: cell mode and its dependent fit rule are independent optional fields
- confidence: sure

## createNode accepts a placement pin that its documented registration step rejects
- where: src/constructors.ts:36 (CreateNodeInput)
- scenario: A caller constructs a pane with parentId and placement: { pinned: 0 } to hold the documented placement pin slot. createNode accepts the typed input and returns a Node, then store.registerNode throws pinned-reserved. The constructor input should exclude the reserved key so the caller is directed to setPinned after registration.
- evidence: read
- severity: low
- fix:
- size: design
- cause: unconstrained placement input includes a store-managed key
- confidence: sure

<!-- src/container-host.ts is absent at d6ae7f8ee50b8ec56e675bb5c1638b1191c61a58. Commit 90cc5eed split it into src/container-host/. -->

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts

<!-- done: 4 findings, files read: 5 -->

