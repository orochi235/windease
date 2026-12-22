## Batch moves emit two placement changes for a single arrival patch
- where: src/store/move/move-nodes.ts:146 (moveNodes)
- scenario: Reorder a celled grid child and pass an arrivalPlacement with a new span. The batch path reports a cell removal and a span change in two node.placementChanged events for the child. The same operation through reorderInParent emits one batched change containing both keys, as the Events documentation describes.
- evidence: read
- severity: low
- size: function
- cause: implicit cell removal is applied separately from the arrival patch
- confidence: sure

## Unsplit can shift a pinned sibling without reporting its new slot
- where: src/store/move/order.ts:44 (arrange)
- scenario: A container that allows pinning has child order [empty group, ordinary pane, pinned pane], with the pin at index 2. Explicitly unsplit the empty group. The replacement run places the group last and clamps the pinned pane to index 1. The run emits no reorder for the pin, and the later group removal sees the pin already at index 1. A listener never hears about the slot shift.
- evidence: read
- severity: medium
- size: function
- cause: replacement runs omit reorder events for incumbent pins they displace
- confidence: sure

## Moving a selected tab before its first show applies fallback only on the single-node path
- where: src/store/move/move-nodes.ts:212 (moveNodes)
- scenario: In a stack with show 'dropped' and fallback 'next', start with two visible tabs and register a new tab after initial population. Reorder that still-mounted tab between the visible ones. Registration has made it the configured activeId. Move it to another parent before calling showNode. moveNode treats the named pending tab as the departure and selects the visible tab to its right. moveNodes with the same one ID never calls fallback because it discards the pending tab during its preliminary active-tab lookup. The stale activeId remains and the stack displays the tab to the left.
- evidence: read
- severity: medium
- size: function
- cause: batch departure lookup omits the named pending selection recognized by single departure
- confidence: sure

## A departure hook can erase an already completed batch move from the event stream
- where: src/store/move/move-nodes.ts:162 (moveNodes)
- scenario: Batch-move A and B from S to D. In S's departure hook for A, move B from D to a third container. The outer batch has already committed B's membership and order changes in truth before the hook runs. It later skips the S-to-D event for B because B is no longer in D. Listeners receive B's D-to-third move with no S-to-D event, and a host tracking departures from S can retain B's bindings.
- evidence: read
- severity: medium
- size: function
- cause: move event generation rechecks live destination order after earlier departure hooks have run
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
