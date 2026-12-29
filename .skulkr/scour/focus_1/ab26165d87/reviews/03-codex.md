## An arrival before focus is set is omitted from the next move announcement
- where: src/focus/announcer.ts:167 (bindAnnouncer)
- scenario: A headless renderer supplies undated geometry and has drawn Notes as unplaced in its original container. In the same synchronous burst, move Notes to a measured strip while focus is null, focus Editor in another container, then move Editor into the strip after Notes. The strip lays out both, but the first event was discarded before recording Notes as an undrawn arrival. Its old isPlaced=false survives the geometry check and Editor is announced at position 1 of 1 instead of 2 of 2.
- evidence: read
- severity: medium
- fix: src/focus/announcer.test.ts
- size: function
- cause: focus guard also skips geometry bookkeeping for other arrivals
- confidence: sure

## A sibling leaving during a reorder is counted in the old visible order
- where: src/focus/announced-order.ts:29 (visibleOrder)
- scenario: With Editor focused in [A, Editor, B], run a transaction that reorders Editor to the front and then moves A to another container. The final order is [Editor, B], and Editor stayed ahead of B. The historical order still counts A because its lifecycle is visible in its new container, so the announcer says Editor moved to position 1 of 2. A departure alone would give precisely that position and is silent, just as when A hides after the reorder. The measured previous-order projection has the same membership omission.
- evidence: read
- severity: medium
- fix: src/focus/announcer.test.ts
- size: function
- cause: old-order projection keeps nodes that are visible in another parent
- confidence: sure

## Files read

src/focus/announced-order.ts
src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts

<!-- done: 2 findings, files read: 8 -->
