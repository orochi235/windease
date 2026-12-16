## Changing the drop resolver leaves the old offer under a stationary pointer
- where: src/react/dnd/useDropTarget.ts:58 (useDropRegistration)
- scenario: While a pointer rests over a target, a React mode toggle replaces `getDropIntent` with a callback that rejects the same point. With the same ref, no policy change and a resolver present in both renders, the memoized options are identical. The displayed accepted offer and preview persist until another sample even though a release rechecks the new callback. The same path affects index callbacks and declarative `dropIntent` changes.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: registration invalidation only tracks callback identity for acceptance policy
- confidence: sure

## The documented custom split resolver puts panes on the opposite side in a mirrored layout
- where: src/react/dnd/useDropIntentTarget.ts:675 (useDropIntentTarget)
- scenario: Apply `scaleX(-1)` to a vertical container and use the README's `resolveDropIntent` callback. A drop at the physical left edge returns `edge: 'start', axis: 'x'` from its measured screen rect. The custom result skips the reflection correction, so the new pane occupies layout start on the physical right. The equivalent built-in resolver puts it on the physical left.
- evidence: read
- severity: medium
- size: function
- cause: screen-to-layout split edge conversion applies only to built-in results
- confidence: sure

## Wrapped flex children with margins can be merged into a single drop row
- where: src/react/dnd/useDropIntentTarget.ts:366 (flowDropIntent)
- scenario: A 300px horizontal wrapping flex container has two 100px cards with left margins of 60px and 180px. Their outer widths force separate rows, but their border boxes at x=60–160 and x=180–280 run in sequence and total only 200px. The heuristic merges both rows. A pointer at x=50 on the second row resolves before the first card instead of before the second.
- evidence: read
- severity: medium
- size: function
- cause: flex line room ignores item margins
- confidence: sure

## A CSS grid percentage gap moves drop seams into the wrong row
- where: src/react/dnd/useDropIntentTarget.ts:279 (cssGridTracks)
- scenario: A flow grid is 400px high with two 100px rows, two columns and a `row-gap: 10%`. Its rows occupy y=0–100 and y=140–240. The resolver treats the gap as 10px. It still assigns the second row's cards to the reconstructed row at y=110–210, so it never falls back to their measured rectangles. A drop to the left of the second row's first card at y=220 appends after the whole grid instead of inserting before that card.
- evidence: read
- severity: medium
- size: function
- cause: percentage track gaps parsed as pixel values
- confidence: sure

## Ancestor class changes leave reorder grips with stale display overrides
- where: src/react/dnd/useReorderSources.ts:111 (bindHandlePolicy)
- scenario: A flow Zone uses `reorder: 'handle'` with an inline span grip. The hook adds an attribute that forces `display: inline-block !important`. An application toggles a class above the Zone to make the grip a block in its expanded mode. The observer watches only the reorder source's subtree and the window does not resize, so the grip stays inline-block and can lose its intended full-width hit area. The reverse class change can leave a plain inline span unable to claim touch movement.
- evidence: read
- severity: medium
- size: function
- cause: computed display invalidation omits ancestors
- confidence: sure

## A same-stack split preview marks the dragged tab active
- where: src/react/dnd/useStack.ts:70 (useStack)
- scenario: In a stack with split drops enabled and auto-unsplit disabled, tab A precedes active tab B. Drag inactive A from its tab handle onto B's split band. The split layout contains both B's body and A's preview rectangle, with A drawn as the dragged placeholder. The tab model selects A because it is the first tab with a placement. The visible body still belongs to B, so tab selection jumps to the wrong tab until the hover ends.
- evidence: read
- severity: low
- size: function
- cause: selection treats a split placeholder as a shown stack body
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 6 findings, files read: 5 -->
