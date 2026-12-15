## A single pointer move past the pane floor loses its bury overshoot
- where: src/react/stories/CustomSeam.stories.tsx:112 (GripSeam)
- scenario: Push the Files–Editor seam right in one fast pointer move from its initial position to more than 24 pixels beyond Editor's 80px floor, then release. Editor shrinks to its floor but the seam never arms, so Editor stays open. The same travel delivered in smaller events that continue after the floor closes Editor.
- evidence: read
- severity: medium
- size: line
- cause: missing remaining travel in the trackBury input
- confidence: sure

## An armed custom seam can close a pane after moving away from its floor
- where: src/react/stories/CustomSeam.stories.tsx:109 (GripSeam)
- scenario: Push the Files–Editor seam to Editor's floor, then 48px farther to arm it. Reverse 8px and release. The dispatch grows Editor from 80px to 88px, but the overshoot accumulator still holds 40px and release destroys Editor. The seam can only stay armed while it is pushing against the floor.
- evidence: read
- severity: medium
- size: function
- cause: resize dispatch retreats from the clamp without clearing accumulated overshoot
- confidence: sure

## A stack's tabs spill out of their slot after a seam resize
- where: src/react/stories/DeclarativeDrop.stories.tsx:99 (Tabs)
- scenario: Stack Alpha and Bravo in DropIntent, then resize their group to about 60px with the surrounding strip seam. The two tab buttons have more combined minimum width than the group. The tablist has no overflow handling, so the controls extend over the neighboring slot or are clipped at the shelf edge, even though the stack depends on them to reach its inactive pane.
- evidence: read
- severity: low
- fix: src/react/stories/declarative-drop.css
- size: line
- cause: tablist has no narrow-width overflow behavior
- confidence: likely

## Raising an added desktop window changes the positions of other windows
- where: src/react/stories/Desktop.stories.tsx:363 (BehaviorZone)
- scenario: Add two windows in Behavior. The new windows cascade to (0, 0) and (40, 40). Click the uncovered left part of new-1 to raise it. Its order changes, the next layout assigns new-2 to (0, 0) and new-1 to (40, 40), and both jump. Raising should change their stacking order while preserving their positions.
- evidence: read
- severity: medium
- size: function
- cause: cascade position is recalculated from stacking order for added windows
- confidence: sure

## Restoring an icon can leave focus on a window above the restored one
- where: src/react/stories/Desktop.stories.tsx:132 (DesktopWindow)
- scenario: In IconMinimize, minimize win-1, click win-2 to raise it, then activate the win-1 icon. The icon click only clears minimized. Win-2 stays focused in the store and above win-1 in the overlap, even when the story transfers DOM focus to win-1's restored button. Activating the icon should focus and raise the restored window.
- evidence: read
- severity: low
- size: function
- cause: restore button bypasses the window's focus and raise handler
- confidence: sure

## A card returning from the inbox previews a slot in the wrong lane
- where: src/react/stories/CustomStrategy.stories.tsx:49 (lanesStrategy.layout)
- scenario: Move Payroll from Later to the inbox, then hold it over the board again. The inbox card retains lane: later, and the cross-parent preview uses that placement, so it opens a slot in Later. The drop resolver picks a Now seam and land writes lane: now, so Payroll appears in Now on release. The preview should open the slot the drop will fill.
- evidence: read
- severity: medium
- size: line
- cause: preview layout applies the carried lane before the arrival rule resets it
- confidence: sure

## A fitted desktop window can be dragged out of reach
- where: src/react/stories/Desktop.stories.tsx:546 (useFitStore)
- scenario: In the default Fit story, grab Notes by its title bar and drag down until the bar sits below the bottom of the frame, then release. The unclamped desktop stores the off-frame position. The frame clips the bar and has no pan gesture in contain mode, so the user loses the control needed to move Notes back within that mode.
- evidence: read
- severity: medium
- size: line
- cause: unclamped title-bar dragging in a clipped fitted frame
- confidence: sure

## Clicking a title bar in Behavior does not raise the window
- where: src/react/stories/Desktop.stories.tsx:387 (BehaviorZone)
- scenario: With the default drag setting, click win-1's exposed title bar without moving the pointer. Win-1 remains below win-2 where they overlap. The title-band drag affordance receives the click in a sibling layer, so it cannot bubble through the window wrapper's click-to-raise handler. Clicking the body raises the same window.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx, src/react/affordances.tsx
- size: function
- cause: title-band hit target bypasses the window wrapper's click handler
- confidence: sure

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx
<!-- done: 8 findings, files read: 5 -->
