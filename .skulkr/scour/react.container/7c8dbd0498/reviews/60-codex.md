## Workspace arrow presses lose overshoot before a resized root publishes
- where: src/react/AffordanceHandle.tsx:562 (advanceBury)
- scenario: In a Workspace with the documented Store notification throttle, start a sidebar 20 pixels above its floor and press its resize arrow toward the floor repeatedly within a notification window. Dispatch shrinks and then clamps the truth size, but the keyboard path keeps subtracting 20 pixels of travel from each 8-pixel step because the published bounds have not moved. The pushes past the actual floor should count toward arming the hide.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Workspace pending travel is tracked only for pointers
- confidence: sure

## A key hide reports panes whose sizes it did not restore
- where: src/react/AffordanceHandle.tsx:929 (onKeyDown)
- scenario: Use a keyboard seam to resize two panes and arm a hide, then have a seam.resized listener set a new width on the surviving pane while Enter reports the held arrow step. The hide preserves that listener's newer width, as exercised in seam-bury.test.tsx. The second seam.resized event still lists the surviving pane as resized by the restoration because it replays the original resize report. It should describe the panes the hide actually restored.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.ts
- size: design
- cause: restoration report reuses pre-hide resize membership
- confidence: sure

## A controlled keyboard move can lose its announcement when the owner answers after keyup
- where: src/react/AffordanceHandle.tsx:323 (reportResize)
- scenario: Use the controlled desktop keyboard move from desktop-affordances.test.tsx, with its rounded x coordinate applied asynchronously after ArrowRight is released. Keyup releases the report log's handoffs because a move has no resized panes, even though the move announcement still awaits that same step's answer. When the owner applies 110 for the offered 108, dragMoveStands cannot recognize the rounded answer and the live region stays empty. It should announce the accepted position when drawn.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyup releases handoffs still owned by the move announcement
- confidence: sure

## Child order follows light DOM through a closed shadow wrapper
- where: src/react/ParentContext.tsx:152 (compareComposedOrder)
- scenario: Inside a Zone, put two Panel shells in a custom element's light DOM in order A, B. The custom element renders a closed shadow root with the named slot for B before the slot for A. The browser draws B, A, but assignedSlot is null for both shells from outside the closed root. The registry falls back to light-DOM ancestry and reports A, B. For a slotted shell the registry should derive the drawn order or let the caller supply the missing composed-tree information. The README's open-root requirement applies to roots attached to pane wrappers. Here the root belongs to a separate wrapper around the panes.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: design
- cause: composed-order lookup cannot see slots in a closed root
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 4 findings, files read: 6 -->
