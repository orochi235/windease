## Closing the focused pane changes focus in the live-region demo
- where: src/react/stories/Announcements.stories.tsx:136 (LiveRegion)
- scenario: Click Editor and close it while Console is still open → unregistering Editor invokes focus succession and focuses Console, but the story says focus stays put and the live region is the only feedback. The description should distinguish close from move and reorder.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: departure conflated with relocation
- confidence: sure

## Seam tuning accepts values that disable or reverse the controls
- where: src/react/stories/AffordanceTuning.stories.tsx:106 (Tuning)
- scenario: Type -8 into the hit pad input or clear the keyboard step input → the story passes -8 or 0 directly to Container, yielding a negative hit-box dimension for a 4px seam or an arrow-key step of zero. Native min and max only constrain validity, so the live controls should keep the applied settings within the displayed ranges.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: unchecked number input conversion
- confidence: sure

## The widening instructions miscount the pane that bypasses capacity
- where: src/react/stories/AcceptPolicy.stories.tsx:196 (WideningTheCap)
- scenario: Follow the first paragraph to bring Lenient from one pane to two → a second pane is already present and was accepted by the strategy's ordinary capacity. The override is demonstrated by bringing in a third, which the instructions should explicitly identify as the third pane or the second incoming pane.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: ambiguous pane count in walkthrough
- confidence: sure

## Send to front silently does nothing for two of the three initial panes
- where: src/react/stories/Announcements.stories.tsx:85 (Controls)
- scenario: Click Editor or Preview, then click the enabled Send to front button as instructed → the focused pane is already at index 0, so reorderInParent returns before emitting node.reordered and the live region says nothing. The control should expose when the action is unavailable or the walkthrough should specify a pane that can move.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reorder control ignores current position
- confidence: sure

## The canvas stays at one backing pixel per CSS pixel on high-density screens
- where: src/react/stories/CanvasHost.stories.tsx:70 (Scene)
- scenario: Open the story on a 2× display or move its window from a 1× display to a 2× display → the 600×300 backing bitmap is stretched over 1200×600 physical pixels, blurring the tile labels and focus ring. The canvas should resize and repaint its backing store at the current pixel ratio while using the same CSS-pixel placements as its proxies.
- evidence: read
- severity: low
- fix:
- size: function
- cause: backing dimensions ignore device pixel ratio
- confidence: sure

## Adding rows eventually hides them in the content-sizing demo
- where: src/react/stories/ContentSizing.stories.tsx:78 (ContentSizedDock)
- scenario: With the pane on content sizing, click Add a row about a dozen times → the three panes' measured heights plus gaps and padding exceed the fixed 420px dock, so the default strip squeezes them and the palette's overflow rule clips rows. Add remains enabled, and there is no scroll path to reach the new rows.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded row control in a fixed non-scrolling dock
- confidence: sure

## Files read

src/react/stories/AcceptPolicy.stories.tsx
src/react/stories/AffordanceTuning.stories.tsx
src/react/stories/Announcements.stories.tsx
src/react/stories/CanvasHost.stories.tsx
src/react/stories/Channels.stories.tsx
src/react/stories/CollapsePolicy.stories.tsx
src/react/stories/ContentSizing.stories.tsx
src/react/stories/Controlled.stories.tsx

<!-- done: 6 findings, files read: 8 -->
