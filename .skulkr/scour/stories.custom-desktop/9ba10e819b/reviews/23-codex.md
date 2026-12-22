## A small pointer correction clears all accumulated seam overshoot
- where: src/react/stories/CustomSeam.stories.tsx:189 (GripSeam)
- scenario: Push the Files–Editor seam 40px beyond Editor's floor, ease the pointer back 1px, and release. The close badge disappears and Editor stays open. The remaining 39px still exceeds the 24px threshold, so the gesture should remain armed.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: direction change discards overshoot before trackBury can subtract the reverse delta
- confidence: sure

## Dropping a card back in its lane slot can still reorder the board
- where: src/react/stories/CustomStrategy.stories.tsx:94 (boardDropIntent)
- scenario: Flip Taxes to Now, leaving stored order Audit, Payroll, Taxes. Drag Taxes and drop it below Audit in Now, where Taxes already sits. The resolver returns the global seam immediately after Audit, so the Board readout changes to Audit, Taxes, Payroll even though the requested lane order was already in effect. A drop back into the original lane slot should preserve stored order, as it does when the source is alone in its lane.
- evidence: read
- severity: low
- fix:
- size: function
- cause: lane-relative no-op detection only covers single-card lanes
- confidence: sure

## Wheel zoom changes the fitted desktop under a held pane reorder
- where: src/react/stories/Desktop.stories.tsx:659 (FitDesktop)
- scenario: In pan mode, drag a pane by its label and keep the pointer down over a neighboring pane. Use Ctrl-wheel or a trackpad pinch. The frame zooms, moving the destination panes and their insertion boundaries under the held pointer. The same interaction over a held seam leaves the transform fixed. A held pane reorder should keep the transform fixed through release too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wheel guard tracks affordance presses only and misses pane drag handles
- confidence: likely

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 3 findings, files read: 5 -->
