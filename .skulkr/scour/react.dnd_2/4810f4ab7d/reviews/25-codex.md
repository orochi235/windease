## A target ref rebound in a descendant can leave the stationary hover on the old element
- where: src/react/dnd/useDropTarget.ts:125 (useDropRegistration)
- scenario: A component registers a target using a ref it hands to a child. While the cursor rests over the target, the child switches its ref from one already-mounted element to another in a different location, without rerendering the registering component or modifying any watched DOM attributes or child lists. The registration's reader would return the new element on a hit test, but the old hover and mutation subscriptions persist until an unrelated update. Rebinding should update the geometry and move observation to the new target.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: ref attachment changes have no subscription
- confidence: sure

## The tab activation callback refuses a child on a different assigned page
- where: src/react/dnd/useStack.ts:145 (useStack)
- scenario: Keep a tab ID obtained from useStack on page 0 of an assigned pageStrategy(stackStrategy), then switch to page 1 and invoke activate with that ID, for example from a recent-tab shortcut. The child remains visible in the lifecycle and belongs to the stack, but the hook tests the current page's membership and returns. README.md promises cross-page activation, and Store.setActiveChild tests tab eligibility across pages and brings page 0 back as part of selecting the child.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: current-page membership used for tab activation
- confidence: sure

## A stationary hover can survive the target being hidden by an ancestor's state attribute
- where: src/react/dnd/useDropTarget.ts:140 (useDropRegistration)
- scenario: A target is inside a disclosure whose stylesheet hides the target with `[aria-expanded="false"] .drop-target { visibility: hidden }`. Close the disclosure by changing only its ancestor's aria-expanded attribute during a stationary drag. The observer filters out that attribute, the CSS visibility change does not resize the target, and the hover stays accepted until another hit test. The hidden target should stop being offered immediately.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: geometry observer filters out CSS selector inputs
- confidence: sure

## A fixed-height flex item can make the next drop row claim part of its own row
- where: src/react/dnd/useDropIntentTarget.ts:432 (stretchedFlexTracks)
- scenario: In a 300px-high wrapped row flexbox with align-content: stretch, two full-width items on separate lines each have a fixed 50px height. The first has align-self: stretch and the second align-self: center. The actual lines are y=0–150 and y=150–300, with items at y=0–50 and y=200–250. The hit test treats the first item's 50px definite height as the whole first line, assigns y=50–300 to the second line, and accepts that projection because both items still fit. A drop near the left at y=75 inserts before the second item instead of before the first.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: requested stretch mistaken for measured line height
- confidence: sure

## A grid's scrolling row can take the insertion seam of the frozen row over it
- where: src/react/dnd/useDropIntentTarget.ts:936 (useDropIntentTarget)
- scenario: Use a two-column, index-drop grid with a sticky first row and two ordinary cells in the second row. Scroll until the top row covers y=0–100 and row two covers y=50–150. Hover the right half of the rightmost frozen cell at y=75. The rects overlap across rows, so flowDropResolver groups all four cells into one track and returns the seam after the fourth cell. The separately computed sticky hit already identifies the front cell, so insertion should use the seam after that cell, before the scrolling row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: grid resolver bypasses the sticky insertion anchor
- confidence: sure

## A late-upgraded web component's reorder grip misses touch setup
- where: src/react/dnd/useReorderSources.ts:293 (bindHandlePolicy)
- scenario: Mount a reorder: 'handle' panel containing an as-yet undefined custom element. When its module loads, the upgrade attaches an open shadow root and adds a marked grip entirely inside that root. Attaching the shadow root emits no child-list mutation in the observed light DOM, and its new tree is outside the existing observations. A mouse press can use the grip through the composed event path, but an ordinary touch swipe can scroll and cancel the press because claim CSS was never installed. The upgraded grip should receive the same touch setup as a grip in a root present at mount.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: traversal only observes shadow roots already discovered
- confidence: sure

## Explicit zero-size CSS grid tracks lose their gutters in the drop hit test
- where: src/react/dnd/useDropIntentTarget.ts:354 (cssGridTracks)
- scenario: In a two-column CSS grid with explicit rows of 100px, 0px, and 100px, a 20px row gap, and items in rows one and three, the last row actually occupies y=140–240. The resolver treats the zero track as collapsed auto-fit and reconstructs that row at y=120–220. It still associates the items with that reconstructed row because their bounds intersect it. A drop near the left of the last row at y=230 appends after the grid instead of inserting before the row's first item.
- evidence: read
- severity: low
- fix:
- size: function
- cause: explicit zero tracks conflated with collapsed auto-fit tracks
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 7 findings, files read: 5 -->
