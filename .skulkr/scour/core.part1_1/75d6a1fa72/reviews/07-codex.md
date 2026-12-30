## Clipping hit tests ignore SVG viewport ancestors
- where: src/clip-box.ts:103 (pointInVisibleBox)
- scenario: Render a hosted HTML pane through an SVG foreignObject that extends beyond an SVG viewport with overflow hidden. A point inside the pane's measured box but outside the SVG viewport passes the ancestor loop because the SVG element is not an HTMLElement. The host can identify the pane at a point where the viewport clips it away.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ancestor clipping restricted to HTML elements
- confidence: likely

## Clipping reads the DOM outside the designated adapter files
- where: src/clip-box.ts:97 (pointInVisibleBox)
- scenario: The container host's pointer hit test invokes pointInVisibleBox, which reads the owner document, window, scrolling element, computed styles, and client dimensions in clip-box.ts. The required boundary places those reads in a DOM adapter.
- evidence: read
- severity: low
- fix: src/container-host/dom.ts
- size: function
- cause: DOM measurements live in the clipping module
- confidence: sure

## Two delayed clamped placement answers can prevent drag cancellation from restoring the pane
- where: src/drag-log.ts:86 (watchAnswers)
- scenario: A controlled pane starts at 100px. Its owner queues an answer of 130px to an offer of 140px and an answer of 150px to the next offer of 160px. Both offers precede both answers. The first answer is recorded against the second offer and removes the watcher for that pane. When the second answer lands and the drag is canceled, 150px matches neither offer nor the recorded answer. putBack treats it as an unrelated change and leaves it at 150px instead of restoring 100px.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: only the latest offer is watched and the first overlapping event settles it
- confidence: sure

## Declined controlled placements retain their proposal and store subscriptions after the gesture
- where: src/drag-log.ts:101 (handOff)
- scenario: A placement owner declines a resize by leaving its controlled placement unchanged. Cancel or finish the gesture, then unregister the placement control while keeping the pane in the store. The outstanding entry keeps its proposal and the store keeps both subscriptions until a matching placement change or node unregister, which may never occur during the lifetime of the store.
- evidence: read
- severity: low
- fix: src/container-host/placement.ts, src/react/AffordanceHandle.tsx
- size: design
- cause: answer watches have no owner or gesture teardown
- confidence: sure

## Distinct unanswered placement offers grow the drag history on each pointer sample
- where: src/drag-log.ts:207 (chain)
- scenario: Slowly drag a controlled strip seam while the owner declines changes or waits for the gesture to stop before updating its placement. Each distinct proposed width extends the offer list even though the store width never changes. Every new sample scans and copies earlier offers, so a long drag accumulates history without a cap and does quadratic bookkeeping across the samples.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: only equal unanswered offers are coalesced
- confidence: sure

## An unsplit projection can expose the departed tab as selected
- where: src/drop-departure.ts:97 (beforePromotion)
- scenario: Put an autoUnsplit stack with fallback next inside a floating layout. Its selected tab leaves, and the sole survivor is visible. The live move runs stack fallback before coalescence, so any collapse policy consulted while capturing the outer row can read the survivor as the stack's selected tab via getNode. The projected capture only changes the stack's childOrder and leaves its config pointing to the departed tab. For example, an empty sibling's collapse policy that reserves room while that survivor is selected supplies different geometry to the two captures.
- evidence: read
- severity: medium
- fix: src/collapse.ts, src/store/move/settle.ts
- size: design
- cause: pre-promotion projection omits departure fallback
- confidence: sure

## An unsplit projection can discard a recent tab that the committed stack retains
- where: src/collapse.ts:309 (projectedRecentIds)
- scenario: A stack with fallback recent shows a group, then zooms another tab while keeping the group as its configured activeId. The group enters recentIds. Removing a pane inside the group promotes its survivor. The commit transfers the recent entry to the survivor and retains it because the zoomed tab is still showing. The projection renames activeId to the survivor and then strips that survivor from recentIds, so a collapse policy reading the projected stack sees different history from the committed stack.
- evidence: read
- severity: low
- fix:
- size: function
- cause: configured activeId is treated as the visible tab under zoom
- confidence: sure

## A zero-width scrollport is treated as having usable width
- where: src/clip-box.ts:72 (clipsAway)
- scenario: Put a pane in a narrow overflow-y scroll frame on a browser with classic scrollbars. When the scrollbar consumes the frame's entire inner width, clientWidth is zero while the frame still has a nonzero border-box width. The fallback counts the scrollbar area as visible pane space, so the host can hit hidden content where it should find an empty horizontal clip.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zero client extent is treated as missing measurement
- confidence: sure

## Files read

src/child-sort.ts
src/clip-box.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drag-log.ts
src/drop-departure.ts

<!-- done: 8 findings, files read: 8 -->
