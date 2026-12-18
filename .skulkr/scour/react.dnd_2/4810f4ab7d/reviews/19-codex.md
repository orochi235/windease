## A stationary drop offer survives a CSS layout change on its target
- where: src/react/dnd/useDropTarget.ts:99 (useDropRegistration)
- scenario: Hover a flow Zone with two cards, then toggle a class on the Zone that changes its flex direction or moves it sideways without a scroll. The observer sees the class edit, but the connected element and its ancestry are identical, so it leaves the previous seam or target highlighted until another pointer sample. The offer should follow the geometry under the stationary pointer.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: mutation callback compares eligibility and ancestry only
- confidence: sure

## Changing the scroll element leaves a stationary offer based on the old scroller
- where: src/react/dnd/useDropIntentTarget.ts:530 (useDropIntentTarget)
- scenario: Rerender a hovered Container with a different mounted ancestor as its scrollRef while keeping the target element and callbacks stable. The controller's bounds clip through the chosen scroll element, but changing between two defined scroll refs does not update the registration or resample. A pointer in the area clipped by the new scroller keeps the old hover until another sample.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: scroll binding absent from resolver dependencies
- confidence: sure

## A rotated flow row uses an insertion axis perpendicular to the cards
- where: src/react/dnd/useDropIntentTarget.ts:732 (useDropIntentTarget)
- scenario: Rotate a CSS flex-row Zone with no layout strategy by 90 degrees. Its two cards are arranged vertically on screen. flowAxis still returns x and the quarter-turn conversion is only enabled for strategy rows. Moving down the cards at a fixed x cannot select their three seams.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: only strategy rows map their local axis to the screen
- confidence: sure

## A visibility-hidden card can receive a split or stack drop
- where: src/react/dnd/useDropIntentTarget.ts:651 (useDropIntentTarget)
- scenario: In a flow Zone with splitOnDrop or stackOnDrop, set one child's CSS visibility to hidden while retaining its space in the row. It still has a client rect and can win the hit test. The resolver should omit the hidden card from the drawn drop candidates.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: DOM rect harvest treats box existence as visibility
- confidence: sure

## A display-contents grip on a shadow host fails to claim touch
- where: src/react/dnd/useReorderSources.ts:146 (bindGripDisplay)
- scenario: Give a custom element inside a reorder="handle" pane the data-windease-handle attribute and display: contents. An open shadow root renders a block grip with no light DOM children. The host has no box on which touch-action can take effect. Its shadow child receives no grip marker or matching style, so a swipe on the grip can become a browser scroll and cancel the drag.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: grip preparation follows light DOM children only
- confidence: sure

## A flowed paged stack reports the wrong active tab outside its layout scope
- where: src/react/dnd/useStack.ts:89 (useStack)
- scenario: Wrap stackStrategy in pageStrategy with mode: 'flowed' and two visible tabs A and B. Each tab gets its own page because the inner stack withholds inactive tabs. Switch to the second page. An external tab strip calling useStack still reports A under the default fallback because its query passes both tabs to stackStrategy. The body shows B.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: fallback selection bypasses flowed pagination
- confidence: sure

## Nested split previews can ignore the hovered container's preview mode
- where: src/react/dnd/useDropPreview.ts:93 (useDropPreview)
- scenario: Set splitPreview="none" on an outer split-enabled Container. Use its documented custom drop resolver to return a split onto a visible child of an inner stack, whose Container retains the default layout mode. The inner Container resolves the same hover as role target and applies the trial layout and shade even though the hovered Container disabled both.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: each destination host chooses a mode independently
- confidence: sure

## A detached drop target stops watching for reinsertion outside its old subtree
- where: src/react/dnd/useDropTarget.ts:105 (useDropRegistration)
- scenario: While dragging, a host temporarily removes a registered target's DOM element, then appends that same element to a different mounted branch on the next frame without rerendering the hook. The removal refreshes the offer and rebinds the observer to the detached element. The later insertion mutates its unobserved new parent, so the target stays out of the stationary hover until another pointer sample.
- evidence: read
- severity: low
- fix:
- size: function
- cause: watching only the detached element after removal
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 8 findings, files read: 5 -->
