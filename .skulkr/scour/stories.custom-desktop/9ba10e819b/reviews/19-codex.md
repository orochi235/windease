## Closing Files from the keyboard drops focus out of the seam demo
- where: src/react/stories/CustomSeam.stories.tsx:109 (GripSeam)
- scenario: Tab to the Files–Editor separator, press Left until Files is armed, and press Enter. Destroying Files removes the focused separator because the strip keys it by Files, leaving focus on the document body even though the Editor–Terminal separator survives.
- evidence: read
- severity: medium
- fix: src/react/stories/CustomSeam.stories.tsx
- size: function
- cause: no focus handoff before removing the focused grip
- confidence: sure

## A custom seam can close a pane after the primary button has been released
- where: src/react/stories/CustomSeam.stories.tsx:148 (GripSeam.samplePointer)
- scenario: Start dragging with the left mouse button, press the right button while still holding the left, then release the left. Pointer Events keeps the same pointer active until the last button goes up. Moving with only the right button held still resizes and can arm Editor, and releasing the right button then destroys it. The gesture should stop sampling when the initiating primary button is released.
- evidence: read
- severity: low
- fix: src/react/stories/CustomSeam.stories.tsx
- size: function
- cause: pointer identity checked without checking the initiating button
- confidence: sure

## The generated tab list has no accessible name
- where: src/react/stories/DeclarativeDrop.stories.tsx:101 (Tabs)
- scenario: Stack Alpha and Charlie, then navigate by groups in a screen reader. The tab buttons have names, but the tablist itself is announced without a name identifying the panes it switches.
- evidence: read
- severity: low
- fix: src/react/stories/DeclarativeDrop.stories.tsx
- size: line
- cause: tablist omits an accessible label
- confidence: sure

## The first Minimize button receives keyboard focus underneath another window
- where: src/react/stories/Desktop.stories.tsx:168 (DesktopZone)
- scenario: Tab into Shade or Icon Minimize on a fresh load. The first window's Minimize button sits in the overlap with win-3, which paints above it. The hidden button remains a tab stop, and focusing it leaves the window underneath win-3, so the user gets an invisible focus target until activation.
- evidence: read
- severity: medium
- fix: src/react/stories/Desktop.stories.tsx
- size: function
- cause: overlapping windows raise on click without presenting the keyboard-focused control
- confidence: sure

## Raise Policy exposes three counter buttons with the same initial accessible name
- where: src/react/stories/Desktop.stories.tsx:453 (RaiseWindow)
- scenario: Open the screen reader's buttons list in Raise Policy. All three controls are named “0”, so the user cannot tell which window a button belongs to or what pressing it does. Each accessible name should identify the window and the counter action.
- evidence: read
- severity: low
- fix: src/react/stories/Desktop.stories.tsx
- size: line
- cause: the current count is the button's entire accessible name
- confidence: sure

## Clipping the Behavior desktop leaves off-screen window controls in the tab order
- where: src/react/stories/Desktop.stories.tsx:354 (BehaviorZone)
- scenario: Set overflowMode to clip and keep clamp at none. Win-3 spans x=-300 to -100, outside the clipped scroller, but the story still renders its layout affordances with tab stops. Tab can land on the invisible Minimize button and Enter can act on the hidden window.
- evidence: read
- severity: medium
- fix: src/react/stories/Desktop.stories.tsx
- size: function
- cause: visual clipping is applied without excluding controls outside the scrollport
- confidence: sure

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 6 findings, files read: 5 -->
