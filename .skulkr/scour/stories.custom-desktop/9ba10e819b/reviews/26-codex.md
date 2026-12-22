## Closing the last custom seam strands keyboard focus
- where: src/react/stories/CustomSeam.stories.tsx:148 (GripSeam)
- scenario: Use the keyboard to close Files, then use the remaining Editor–Terminal seam to close Editor. The focused separator disappears and there are no connected seams in the saved list, so focus falls to the document body. It should move to a surviving control or a focusable element in the story.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: focus handoff has no fallback after the final seam disappears
- confidence: sure

## Returning a card to its original lane position can reorder the board
- where: src/react/stories/CustomStrategy.stories.tsx:86 (boardDropIntent)
- scenario: Drop invoice from Inbox below audit, then flip invoice to Later and payroll to Now. The order starts audit:now, invoice:later, payroll:now. Drag audit back to its original top row. The resolver inserts it immediately before payroll, after invoice, even though its lane position never changed. The readout changes, and flipping invoice back to Now now puts it before audit.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: the resolver preserves the original index only when the source is alone in its lane
- confidence: sure

## The pane body starts the drag advertised as header-only
- where: src/react/stories/DeclarativeDrop.stories.tsx:82 (PaneBody)
- scenario: Press and move the pointer over the text in a pane body. The full-height DragHandle starts the same structural drop gesture as the header, although the story directs users to the header as the grip. The header should own the drag binding.
- evidence: read
- severity: low
- fix: src/react/stories/declarative-drop.css
- size: function
- cause: the drag handle wraps both the header and the body
- confidence: sure

## Pan and zoom remain active during a fit pane reorder
- where: src/react/stories/Desktop.stories.tsx:659 (FitDesktop)
- scenario: In pan mode hold a pane label and drag it over another pane, then wheel or Ctrl-wheel with the pointer still down. Only presses on div[data-affordance-hit] enter heldHandles. The frame can translate or scale under the active reorder, moving the insertion seam away from the pointer before release. The view should remain fixed during a pane drag just as it does during a window or seam drag.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the wheel guard tracks strategy affordances but omits pane drag handles
- confidence: sure

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 4 findings, files read: 5 -->
