## Stack fallback can mistake a tab on the new page for the tab that departed
- where: src/store/move/settle.ts:219 (departureSelection)
- scenario: An assigned page strategy wraps a stack with fallback 'prev' and no activeId. Its child order is B, C, A, with B and C on page 0 and A alone on page 1, which is selected. Hide A. Before the hide A is the active tab. The remaining pages clamp to page 0, but the fallback uses page 0's membership to reconstruct the old selection, identifies B as the previous active tab, and skips fallback. The stack defaults to B instead of selecting C, A's nearest remaining predecessor.
- evidence: read
- severity: medium
- fix: src/focus/arrangement.ts
- size: function
- cause: post-departure page membership used for pre-departure selection
- confidence: sure

## Auto-unsplit can suppress an ancestor's own auto-unsplit after a landing hook removes a sibling
- where: src/store/move/settle.ts:110 (coalesceParent)
- scenario: A non-root autoUnsplit container P holds an autoUnsplit group G and a pane Y. Remove one of G's two panes. G promotes the survivor into P, whose strategy land hook unregisters Y. The coalescing guard suppresses P's check during both Y's removal and G's removal. After G is gone, P holds only the survivor but is never checked again, so P stays wrapped despite the independent removal of Y.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: suppressing reentrant coalescence without recording independent removals
- confidence: sure

## A tab returned by its departure hook still loses selection
- where: src/store/move/settle.ts:190 (fallback)
- scenario: A stack shows A with activeId set to A and fallback set to 'next', with B beside it. Move A to another container. The stack's strategy depart hook immediately moves A back to the stack. The stack has no show-on-drop policy, so the return leaves activeId at A. The outer move still treats A as departed, excludes it from the surviving tabs, and writes activeId B even though A is back in its original stack.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stale departure set after a nested move
- confidence: sure

## Slot restoration can pin a freshly registered node that reused the survivor's ID
- where: src/store/replace-slot.ts:116 (captureSlot.restore)
- scenario: Unsplit a pinned group with one child A. The outer container's land hook unregisters the promoted A and registers a fresh, unpinned child with the same ID in that container. When the group is gone, slot restoration matches only the ID and parent, then moves and pins the new child in the old group's slot. The slot belonged to the removed survivor and the new registration should keep its own position and pin state.
- evidence: read
- severity: low
- fix: src/split/apply.ts
- size: function
- cause: slot restoration checks membership without checking node identity
- confidence: sure

## A landing trial stays cached when another view changes which residents it shows
- where: src/store/participants.ts:121 (landOn)
- scenario: Two ContainerHosts show the same assigned pager. The drag target's view filters out the only page-1 resident. A second view's includeChild callback admits that resident according to a host-side toggle. With stored page 1, preview a cross-parent move while the toggle is off. The landing hook sees only page-0 residents and assigns the arrival to page 0. Turn the toggle on without changing the store, viewport, or host registrations, then repeat the same hover. The cached trial still assigns page 0 even though a fresh landing sees the page-1 resident through the second host and assigns page 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: trial checks track host registration changes but omit their filter answers
- confidence: likely

## Files read

src/store/move/settle.ts
src/store/move/transit.ts
src/store/options.ts
src/store/participants.ts
src/store/patches.ts
src/store/pins.ts
src/store/reads.ts
src/store/replace-slot.ts

<!-- done: 5 findings, files read: 8 -->
