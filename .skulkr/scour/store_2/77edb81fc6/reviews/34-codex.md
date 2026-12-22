## Batch moves skip fallback for a named tab moved before its first show
- where: src/store/move/move-nodes.ts:211 (moveNodes)
- scenario: In a stack with fallback 'prev', show A and B, then register C with show 'dropped' so activeId names C while C is still mounted. Move C out with moveNodes([C], destination). The source treats A as its default active tab and retains the stale activeId C. The equivalent moveNode call recognizes the named but unshown arrival and selects B.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: batch departure eligibility omits named unshown tabs
- confidence: sure

## A mounted child moved into a filtered stack misses drop activation
- where: src/store/move/settle.ts:234 (showArrival)
- scenario: Use the visibility-only includeChild predicate from src/store.policies.test.ts with a stack configured for show 'dropped'. Register a child under a different parent, move it to the stack, then show it. The move tests eligibility while the child is still mounted, and showing it leaves the previous tab selected. Direct registration into the same stack defers the selection until show.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/store/container.ts, src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: function
- cause: move arrival omits the first-show retry
- confidence: sure

## Auto-unsplit rolls back a departure hook's transfer out of a cascade
- where: src/store/move/settle.ts:107 (coalesceParent)
- scenario: Unregister a root containing an autoUnsplit group ordered [A, B, C]. In A's strategy departure hook, move B to a separate surviving root, using the membership-changing hook pattern exercised in src/store.participants.test.ts. A is already detached, so transferring B leaves only C. Auto-unsplit tries to lift C into the root being unregistered, and assertParentStays throws removing-parent. The hook's transfer rolls back and B is destroyed with the cascade. Automatic coalescence should leave the doomed group alone while B exits.
- evidence: read
- severity: medium
- fix: src/store/core.ts
- size: function
- cause: coalescence checks lifecycle but ignores pending removal
- confidence: sure

## Batch landing treats a replacement with the same ID as a moved pane
- where: src/store/move/move-nodes.ts:162 (moveNodes)
- scenario: Move A and B to an assigned pager showing page 0. In A's source departure hook, unregister B and register a new B directly under the pager with placement.page 1. Both operations are already supported from departure hooks. When the batch reaches B, it finds the replacement's slot by ID, emits node.moved for the old transfer, and sends the replacement to the pager's land hook. The hook overwrites the replacement's explicit page with page 0. The replacement was registered in the pager and should retain page 1.
- evidence: read
- severity: medium
- fix: src/store/participants.ts
- size: function
- cause: arrival checks drop lifecycle identity
- confidence: sure

## Files read

src/store/lifecycle.ts
src/store/move/arrival-config.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/order.ts
src/store/move/reorder.ts
src/store/move/settle.ts
src/store/move/transit.ts
src/store/options.ts
src/store/participants.ts
src/store/patches.ts

<!-- done: 4 findings, files read: 11 -->
