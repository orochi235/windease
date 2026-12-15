## A single pointer move can pass the close threshold without arming the seam
- where: src/react/stories/CustomSeam.stories.tsx:113 (GripSeam.move)
- scenario: Move the Files–Editor seam right 200 px in one pointermove, then release. Editor has 160 px of travel from 240 px to its 80 px floor, so the move overshoots by 40 px, above the 24 px close threshold. The resize reaches the floor but release leaves Editor open. The same travel delivered across multiple events can close it.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: missing remaining travel in the trackBury input
- confidence: sure

## The board previews a returning Later card in the wrong lane
- where: src/react/stories/CustomStrategy.stories.tsx:43 (lanesStrategy.layout)
- scenario: Drag Payroll from Later to the inbox, then hover it over the board again. The inbox move preserves its lane, and the tentative layout opens a slot in Later from that retained placement. The drop intent searches Now, and releasing lands Payroll in Now because land resets its lane. The preview should use the lane the drop will commit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: incoming preview reads placement before the landing rule
- confidence: sure

## The custom shelf resolver picks the wrong seam after a reorder
- where: src/react/stories/DeclarativeDrop.stories.tsx:71 (noStackOnSlivers)
- scenario: Move Sliver just before Bravo so the shelf lays out Alpha, Sliver, Bravo. Then drag Alpha over the left half of Sliver's center band. The preset still supplies Bravo before Sliver in DOM order. The fallback midpoint scan encounters Bravo first and returns a seam before Bravo, leaving Alpha to the right of Sliver. The left half of Sliver should insert Alpha to its left.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: midpoint scan uses retained DOM order
- confidence: sure

## The custom separators announce internal IDs instead of the panes they resize
- where: src/react/stories/CustomSeam.stories.tsx:182 (GripSeam)
- scenario: Tab to the seam between Files and Editor with a screen reader. Its accessible name is “resize resize-x-cs-files”, so the listener is given a strategy ID and no name for Editor. The custom handle should identify the adjacent panes by title, as the built-in handle does.
- evidence: read
- severity: low
- fix:
- size: line
- cause: accessible label interpolates the affordance ID
- confidence: sure

## Raising a shaded window moves its focused toggle out of focus
- where: src/react/stories/Desktop.stories.tsx:102 (RaiseOnFocus)
- scenario: In Shade, Tab to the Minimize button for win-1 and press Enter. The click bubbles to the window, focuses it in the store, and the effect moves its wrapper to the end of the container's DOM order. Moving the focused subtree blurs the button. Shade never changes iconified, so the focus handoff does not run and a second Enter cannot restore the window.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: manual raise reorders DOM without the configured raise policy's stable slots
- confidence: sure

## Part of the drawn minimize box hits the resize or drag affordance
- where: src/react/stories/Desktop.stories.tsx:345 (behaviorChrome)
- scenario: In Behavior with the defaults, win-1 is 200 px wide and the minimize hit box is at x=168–188 relative to the window. The visible box reserves 18 px near the right border, about x=177–195. Press near its right edge or start a slight drag there and the resize or title affordance can get the gesture instead of the minimize control.
- evidence: read
- severity: medium
- fix: src/react/stories/desktop.css
- size: function
- cause: glyph position ignores the control rect and resize insets
- confidence: sure

## The desktop tells users to scroll to win-3 when clipping disables that route
- where: src/react/stories/Desktop.stories.tsx:395 (BehaviorZone)
- scenario: Set overflowMode to clip and leave clamp at none. win-3 is wholly left of the desktop and the clip path reports no scroll extent, but the hint still says to scroll left to reach it. The hint should describe the route available with the current controls.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional scroll instructions
- confidence: sure

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 7 findings, files read: 5 -->
