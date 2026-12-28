## Canceling a custom seam drag undoes keyboard edits made on another seam
- where: src/react/stories/CustomSeam.stories.tsx:255 (GripSeam)
- scenario: Hold the Files–Editor grip after resizing, Tab to the Editor–Terminal grip, and press Right to resize that seam while the pointer is still down. Press Escape. The pointer cancellation restores every pane size captured at its press, including the Terminal size written by the keyboard seam. It should roll back only the held grip's writes and preserve the other resize.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation restores a row-wide snapshot without tracking write ownership
- confidence: sure

## Custom seam resizes never publish the documented completion event
- where: src/react/stories/CustomSeam.stories.tsx:163 (GripSeam)
- scenario: Subscribe to `seam.resized` in an app following the custom seam story, then move Files–Editor a few pixels and release, or resize with an arrow and release the key. The pane widths change but only the active UI state ends. The listener should receive a completed resize report naming the panes, as with the built-in seam.
- evidence: read
- severity: low
- fix:
- size: function
- cause: custom gesture tracks final paint but omits resize reporting
- confidence: sure

## Keyboard navigation identifies books by position instead of their displayed titles
- where: src/react/stories/DeclarativeContainer.stories.tsx:80 (SiblingOrder)
- scenario: Focus Atlas with a screen reader, then enable User arranges and move Atlas to the end. The pane's accessible name changes from “panel 1” to “panel 3” even though the same book is focused. Its accessible name should remain “atlas” across the reorder.
- evidence: read
- severity: low
- fix:
- size: line
- cause: panel titles are supplied only to the visual header
- confidence: sure

## Clipping the title bar ends a held window drag while its body is still visible
- where: src/react/stories/Desktop.stories.tsx:235 (BEHAVIOR_STRATEGIES.desktop.layout)
- scenario: In Behavior, choose clip with clamp set to none. Drag win-1 upward until its entire title band crosses the top of the desktop but its body is still visible. Keep the pointer down and reverse direction. The filter removes the title affordance, its unmount ends the pointer session, and the window stays at the last sampled position instead of following the pointer back.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: clipping drops the active affordance from layout
- confidence: sure

## Minimizing into a full clipped icon shelf hides the restore button
- where: src/react/stories/Desktop.stories.tsx:249 (behaviorConfig)
- scenario: In Behavior, choose clip and icon minimize. Add and minimize windows until 29 are minimized alongside the two original icons. The shelf fits six 72px icons per row and five rows in the viewport with the 8px gap. The next icon is on a sixth row outside the clipped desktop, where its restore affordance is removed. A full shelf should decline this icon placement so desktop can use its shaded fallback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: clipped desktop uses an unbounded icon shelf
- confidence: sure

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeContainer.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 5 findings, files read: 6 -->
