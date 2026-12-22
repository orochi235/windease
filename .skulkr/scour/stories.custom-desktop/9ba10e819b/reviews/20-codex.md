## Closing Editor with the keyboard drops focus from the replacement seam
- where: src/react/stories/CustomSeam.stories.tsx:144 (GripSeam)
- scenario: Tab to the Files–Editor seam, press Right until Editor is armed, then press Enter. The custom renderer's key includes both affected panes, so the Files–Editor grip unmounts and a new Files–Terminal grip takes its place. The focus handoff only runs when the victim is the seam's leading child, so focus falls back to the document body. Focus should move to the replacement seam so the user can continue resizing.
- evidence: read
- severity: medium
- fix: src/react/stories/CustomSeam.stories.tsx
- size: function
- cause: focus restoration assumes an unchanged leading child keeps the original grip mounted
- confidence: sure

## A drop that preserves a card's row can change its stored order
- where: src/react/stories/CustomStrategy.stories.tsx:87 (boardDropIntent)
- scenario: Flip Taxes to Now, then drag Audit to the top half of Taxes, where the seam puts Audit back in the first Now row. The resolver inserts Audit immediately before Taxes in the shared child order, moving it behind Payroll. Flip Audit to Later afterward and it appears below Payroll, although the drag left Audit in its original lane slot. Preserving that slot should also preserve the stored order, as it does when a card is alone in its lane.
- evidence: read
- severity: low
- fix: src/react/stories/CustomStrategy.stories.tsx
- size: function
- cause: a seam between lane peers is mapped to shared child order without recognizing an unchanged lane slot
- confidence: sure

## Losing pointer capture leaves wheel input blocked after the resize ends
- where: src/react/stories/Desktop.stories.tsx:665 (FitDesktop)
- scenario: In pan mode, hold a nested strip seam and lose pointer capture before releasing, for example if browser tooling releases the captured pointer. The real resize cancels on lostpointercapture. The separate wheel guard never captures the pointer, so startPointerSession ignores that event for the guard. Wheel input is still swallowed while the pointer remains down, even though the resize has ended. The wheel guard should follow the lifetime of the actual gesture.
- evidence: read
- severity: low
- fix: src/react/stories/Desktop.stories.tsx
- size: function
- cause: independent pointer session cannot observe capture loss from the session it shadows
- confidence: sure

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 3 findings, files read: 5 -->
