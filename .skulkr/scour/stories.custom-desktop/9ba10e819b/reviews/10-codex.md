## A fast seam drag can cross the floor without arming the close
- where: src/react/stories/CustomSeam.stories.tsx:112 (GripSeam)
- scenario: Drag the Files seam 200px right in one pointermove from its initial position and release. Editor reaches its 80px floor and the pointer goes 40px beyond it, past the 24px close threshold, but Editor stays open. Making the same movement in smaller steps can close it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing travelToEnd in trackBury input
- confidence: sure

## A returning Later card previews in Later but drops into Now
- where: src/react/stories/CustomStrategy.stories.tsx:44 (lanesStrategy.layout)
- scenario: Move Payroll from Later to the Inbox, then drag it back over the Board. The preview carries Payroll's retained lane and opens a slot in Later. The insert resolver and the landing hook both put the card in Now, so release fills a different column from the one the preview opened.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: layout reads the incoming card's old lane during insert preview
- confidence: sure

## Keyboard focus skips the selected tab's panel
- where: src/react/stories/DeclarativeDrop.stories.tsx:141 (Tabs)
- scenario: Stack Alpha and Charlie, focus the selected tab, then press Tab. The panel itself has no tab stop and the pane contains only a non-focusable drag handle and text, so focus leaves the tab widget without entering the selected panel. The panel needs a tab stop for this content.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing tabIndex on a tabpanel with no tabbable content
- confidence: sure

## The JSX-owned metadata button leaves its mutation visible until another action renders the panel
- where: src/react/stories/DeclarativePlayground.stories.tsx:142 (MixedProvenance)
- scenario: Press “setMeta(jsx-b) (should revert)” and dismiss the alert. The pane's accessible name changes to mutated-from-outside and stays there. The control updates the store, but its story subscription selects only whether imp-1 exists and the Panel's strategy selection is unchanged, so the Panel binding does not render and reapply the declared title until an unrelated action, such as adding an imperative panel.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mutation demo does not trigger the render it needs
- confidence: sure

## Raising an added window swaps cascade positions with other windows
- where: src/react/stories/Desktop.stories.tsx:364 (BehaviorZone)
- scenario: Add two windows at the default settings. Click an exposed part of new-1's body. The raise moves it after new-2 in childOrder, and since both have no saved coordinates, the next layout puts new-1 at (40,40) and new-2 at (0,0). A raise should only change their overlap order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cascade coordinates remain derived from mutable stacking order
- confidence: sure

## The visible minimize glyph extends outside its actual button
- where: src/react/stories/Desktop.stories.tsx:345 (behaviorChrome)
- scenario: With the default resize and minimizable controls enabled, press the right-hand portion of the glyph area in a window header. The minimize affordance leaves the 12px northeast corner inset free, while the glyph's 18px span still sits 5px from the right edge. Pressing at 9px from the right and mid-title height lands on the title drag region instead of minimizing. The drawn control and its hit area should agree as resize and minimize options change.
- evidence: read
- severity: low
- fix:
- size: function
- cause: title chrome positions the glyph independently of the strategy control
- confidence: sure

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx
<!-- done: 6 findings, files read: 5 -->
