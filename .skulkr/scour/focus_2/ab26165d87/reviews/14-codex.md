## Headless measurements retain every former parent ID of a live pane
- where: src/focus/strategy-visibility.ts:411 (noteHeadlessStrategy)
- scenario: A headless host repeatedly opens a new container with a fresh ID, moves a long-lived content-sized pane into it, draws it with runStrategyForContainer and a natural size, and closes the empty old container. The live pane's reverse measurement index permanently adds one Map entry per former container. Collecting the old measurement maps leaves their WeakRef wrappers and parent IDs in the index, and eventually unregistering the pane scans all those entries. Closing containers should release these index entries.
- evidence: read
- severity: low
- size: design
- cause: strong parent ID keys in a reverse index with no parent teardown
- confidence: sure

## A render-mode change leaves the host input subscription on the old host
- where: src/focus/strategy-visibility.ts:107 (watchHost)
- scenario: Attach a measured ContainerHost and then an unmeasured ContainerHost to the same flow container, and mount an external useStack for it. The hook subscribes to the newer unmeasured host. Switch the container to placed rendering with store.setHints. The store update redraws the hook using the measured host, but watchHost only rebinds on attachment or measurement-presence changes. Resize the measured host from one non-null viewport to another so a flowed stack's pagination changes. The hook is still listening to the unmeasured host and keeps its old tabs until another render.
- evidence: read
- severity: low
- size: function
- cause: subscription invalidation omits render mode even though defaultHost uses it
- confidence: sure

## Files read

src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 2 findings, files read: 4 -->
