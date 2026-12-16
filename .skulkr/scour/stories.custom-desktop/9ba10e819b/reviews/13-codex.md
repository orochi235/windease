## A second seam can grow a pane that the first seam still marks for destruction
- where: src/react/stories/CustomSeam.stories.tsx:148 (GripSeam)
- scenario: On a multitouch display, hold the Files–Editor seam past Editor's floor until Editor is armed. With a second finger, move the Editor–Terminal seam right to grow Editor again. Release the first finger at its last sampled position. The first grip skips its zero-delta release sample and commits the old candidate even though Editor is no longer at its floor. The grips should exclude simultaneous gestures on the row or invalidate the armed candidate when the other grip changes its geometry.
- evidence: read
- severity: low
- fix: src/react/stories/CustomSeam.stories.tsx
- size: design
- cause: independently armed grips sharing pane geometry
- confidence: sure

## Dropping the sole card in a lane back in place changes its stored order
- where: src/react/stories/CustomStrategy.stories.tsx:76 (boardDropIntent)
- scenario: In the initial board, drag Audit a few pixels and drop it back in its Now slot. The target excludes Audit from its rects, and the loop finds no other Now card, so it moves Audit behind Payroll and Taxes. The readout changes and flipping Audit to Later now puts it last, even though the earlier drag did not move it relative to any card in its lane. Keep the original seam when reordering a card with no lane peers.
- evidence: read
- severity: low
- fix: src/react/stories/CustomStrategy.stories.tsx
- size: function
- cause: empty lane fallback also handles same-board reorders
- confidence: sure

## The tab strip has no accessible name
- where: src/react/stories/DeclarativeDrop.stories.tsx:101 (Tabs)
- scenario: Stack Alpha and Bravo and navigate to their tab list with a screen reader. The tabs and panel have names, while the tab list itself has no accessible name identifying the group. Give the tab list its own accessible name.
- evidence: read
- severity: low
- fix: src/react/stories/DeclarativeDrop.stories.tsx
- size: line
- cause: missing tablist label
- confidence: sure

## Raising a cascaded window restarts the cascade for the next addition
- where: src/react/stories/Desktop.stories.tsx:343 (BehaviorZone)
- scenario: Add two windows in Behavior. They appear at (0, 0) and (40, 40). Click an exposed part of the first window to raise it, then add a third. The host saves the original coordinates of both earlier windows to hold them in place through the raise. The next layout excludes these now-positioned windows from its cascade count, so the third appears at (0, 0) and covers the first instead of continuing to (80, 80). Turning wrap off still produces the overlap.
- evidence: read
- severity: medium
- fix: src/react/stories/Desktop.stories.tsx
- size: function
- cause: new-window cascade depends on siblings retaining implicit positions
- confidence: sure

## Behavior gives drag instructions when dragging is disabled
- where: src/react/stories/Desktop.stories.tsx:367 (BehaviorZone)
- scenario: Set the story's drag control to false. The title-band drag affordance disappears, while the help still tells the visitor to drag a window by its title bar. The same paragraph describes the minimize control as rolling up the window even when the icon mode sends it to the shelf. The instructions should follow the active settings.
- evidence: read
- severity: low
- fix: src/react/stories/Desktop.stories.tsx
- size: function
- cause: static help for live behavior options
- confidence: sure

## Mixed Provenance leaves all three draggable JSX panes visually anonymous
- where: src/react/stories/DeclarativePlayground.stories.tsx:100 (MixedProvenance)
- scenario: Open the story and try to locate jsx-b after using the reorder controls or dragging panes. All three JSX panels render empty because their names are supplied only through meta, which the preset uses for the accessible name. The preset renders a visible header from its title prop. A sighted visitor has no visible way to identify the pane named by the jsx-b mutation control or to track it through reordering.
- evidence: read
- severity: low
- fix: src/react/stories/DeclarativePlayground.stories.tsx
- size: line
- cause: pane names supplied only as metadata
- confidence: sure

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 6 findings, files read: 5 -->
