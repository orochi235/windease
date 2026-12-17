## The 60px Repel control acts like zero drift at the default gap
- where: src/react/stories/Repel.stories.tsx:172 (Repel.argTypes)
- scenario: Leave gap at 8px, select 60px drift, and add windows at any of the supplied anchors. Distinct anchor positions already clear one another, while two windows at the same anchor need at least 80px of travel (72px height plus 8px gap). Every placement is therefore identical to the 0px setting. The finite nonzero setting should let a visitor demonstrate both repulsion and its distance limit with the supplied controls.
- evidence: read
- severity: low
- fix:
- size: line
- cause: drift option below the fixture's minimum separation
- confidence: sure

## The folder selector exposes its selection only visually
- where: src/react/stories/Reorder.stories.tsx:158 (Handle)
- scenario: Tab to Drafts and activate it. The highlight changes through data-selected, while the focused button's accessible state stays the same. The updated output names the selection separately, but returning to the button later still gives no indication that it is selected. The folder button should expose its current selection state.
- evidence: read
- severity: low
- fix:
- size: line
- cause: selection stored in a CSS-only attribute
- confidence: sure

## Native text-selection scrolling can bypass the edge-scroll demo's Off setting
- where: src/react/stories/Scrolling.stories.tsx:148 (paneChrome)
- scenario: In Chromium, select off, start a mouse drag on the selectable pane title, and hold close to the scroller's bottom edge. The browser's native selection autoscroll can move the scroller even though maxRate is zero. The preset story's draggable panel at line 310 exposes the same selectable text. The existing Playwright fixture in e2e/capabilities.spec.ts explicitly avoids the last 10px to avoid this behavior.
- evidence: read
- severity: low
- fix: src/react/stories/capabilities.css
- size: line
- cause: selectable text on the whole-pane drag surface
- confidence: likely

## Showing a hidden pane removes the keyboard user's focused control
- where: src/react/stories/SeamBury.stories.tsx:211 (HiddenPanes)
- scenario: Hide Sidebar with the seam keyboard controls, tab to Show Sidebar, and press Enter. Showing the pane removes the focused button from the document. The story supplies no focus destination, so the user loses their position instead of returning to the restored pane's seam or another surviving control.
- evidence: read
- severity: low
- fix:
- size: function
- cause: conditional removal of the focused restore button
- confidence: sure

## The Unsplit button stays enabled when it has no group it can dissolve
- where: src/react/stories/SplitOperation.stories.tsx:183 (SplitAndUnsplit)
- scenario: Click split x on the initial panel. The root already runs an x-axis strip, so the operation inserts a sibling directly and attempt records no group. Unsplit is still enabled and silently does nothing. After split both and one Unsplit, the two column groups also remain on screen without a tracked group. The control should show when a group can be dissolved and account for surviving groups that the demo created.
- evidence: read
- severity: low
- fix:
- size: function
- cause: enabled control backed by a partial group list
- confidence: sure

## Files read

src/react/stories/RecursiveZones.stories.tsx
src/react/stories/Reorder.stories.tsx
src/react/stories/Repel.stories.tsx
src/react/stories/Scrolling.stories.tsx
src/react/stories/SeamBury.stories.tsx
src/react/stories/SplitOperation.stories.tsx
src/react/stories/Stack.stories.tsx

<!-- done: 5 findings, files read: 7 -->
