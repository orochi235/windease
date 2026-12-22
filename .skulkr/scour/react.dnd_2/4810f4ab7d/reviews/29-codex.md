## Sticky grid insertion ignores the sticky cell under the cursor
- where: src/react/dnd/useDropIntentTarget.ts:937 (useDropIntentTarget)
- scenario: Scroll a row-major grid until a sticky header overlaps a body row, then drop on the header with index-based insertion and no split or stack. The hook finds the sticky child in stickyAt, but flow.resolve calculates the insertion from the track under the cursor, which can belong to the body row. The seam should be beside the hit header, as it is for a sticky strip.
- evidence: read
- severity: medium
- size: function
- cause: grid resolver takes precedence over sticky insertion
- confidence: sure

## A nested destination can override the requested split preview mode
- where: src/react/dnd/useDropPreview.ts:92 (useDropPreview)
- scenario: An outer Container with splitPreview="element" resolves a split onto a child of an inner Container through dropIntent. The inner Container uses the default layout mode, so it relays out the destination despite the resolver requesting shade only. The nested split should use the resolving target's mode throughout the destination branch.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts, src/react/dnd/useDropPreview.ts, src/dnd/dropIntent.ts
- size: design
- cause: only the none mode travels with the intent
- confidence: sure

## The tab callback refuses to select a visible tab on another assigned page
- where: src/react/dnd/useStack.ts:145 (useStack)
- scenario: A custom tab strip keeps the activate callback from useStack and invokes it for a visible child on another assigned page, for example from a tab search result. The callback returns because stack.includes checks the current page. The store's setActiveChild supports this operation and changes the selected page along with the active tab.
- evidence: read
- severity: medium
- size: line
- cause: active-page membership used in place of tab eligibility
- confidence: sure

## Clearing a descendant's target ref can leave its observer running after the drag
- where: src/react/dnd/useDropTarget.ts:120 (useDropRegistration)
- scenario: A child component conditionally removes the element receiving a ref supplied by a parent that still calls useDropTarget. During a drag the removal observer sees the cleared ref and marks the watch as moved. It sets watched to null, then watch sees null equal to null and returns before disconnecting. Drag teardown repeats that early return, leaving the observer, old ancestry and any slot listeners retained until the hook unmounts or binds another live target.
- evidence: read
- severity: medium
- size: line
- cause: watch invalidation aliases the no-element sentinel
- confidence: sure

## A live grip moved to another shadow root loses its touch styles
- where: src/react/dnd/useReorderSources.ts:179 (bindGripDisplay)
- scenario: A web component moves an inline drag grip between shadow roots while preserving the element and its React binding. The ancestry observer recomputes the grip markers, but the retained stylesheet stays in the previous root. The inline grip can no longer get the box required for touch-action, and the browser can cancel its touch drag.
- evidence: read
- severity: low
- size: function
- cause: shadow stylesheet acquired only at bind time
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 5 findings, files read: 5 -->
