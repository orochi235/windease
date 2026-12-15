## CSS flow contradicts the split preview instructions
- where: src/react/stories/DropOnEdge.stories.tsx:183 (SplitOnDrop)
- scenario: Check CSS flow and leave the preview on its default layout mode, then drag Alpha to the top edge of Bravo. The measured half-slot overlay appears, but Bravo stays full size because Container's flow branch leaves placement to CSS. The story still tells the user to expect Bravo to shrink and see the actual post-drop layout.
- evidence: read
- severity: low
- fix:
- size: line
- cause: preview instructions ignore the CSS flow setting
- confidence: sure

## Tabbing to a clipped resize handle scrolls the fixed desktop
- where: src/react/stories/DesktopControls.stories.tsx:171 (ControlsDesktop)
- scenario: Drag Mail down until only its title band is visible, then tab to its bottom resize handle. The bar clamp permits Mail's lower edge below the 360px viewport, and the story leaves that handle in the tab sequence. The browser can scroll the overflow-hidden desktop to reveal the focused handle, moving the desktop origin and hiding the title bars above. Keyboard focus should stay usable within the visible desktop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clipped resize controls remain focusable in a scroll container
- confidence: likely

## Keyboard focus stays outside the close confirmation
- where: src/react/stories/DesktopControls.stories.tsx:136 (ControlsDesktop)
- scenario: Select confirm mode, focus the Close affordance for Notes, and press Enter. The prompt appears below the desktop, but focus stays on the original affordance. Tab continues through other desktop controls and the prompt has no dialog semantics or focus handoff to tell a keyboard or screen reader user that an answer is pending. Cancelling from a prompt button then removes the focused button without returning focus to the requester.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inline confirmation has no focus management
- confidence: sure

## Dropping an aura on the visible unit can attach it to the unit underneath
- where: src/react/stories/ExoticBoard.stories.tsx:659 (AuraSlot)
- scenario: Draw and play enough units into the same table row for the strip to overlap their cards. Drag an affordable aura onto the part of a later card that covers an earlier unit. Each unit registers its full rectangle at the same DOM depth. The drag engine resolves ties by first registration, which can select the earlier, covered unit even though the later unit is painted on top at the pointer.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: full unit drop rectangles ignore the row's paint order
- confidence: sure

## Dragging a second aura stretches existing aura tabs across the unit
- where: src/react/stories/ExoticBoard.stories.tsx:659 (AuraSlot)
- scenario: Attach an aura to a unit, then start dragging another affordable aura. The unit switches from its 26px bottom rail to a full-card strip, whose default cross-axis alignment stretches the existing aura placement almost the full height of the card. AuraTab fills that placement, hiding a vertical section of the card until the drag ends. The drop target can expand while the existing tabs stay in their bottom rail.
- evidence: read
- severity: low
- fix: src/react/stories/exotic-board.css
- size: function
- cause: one full-card container doubles as target and tab renderer
- confidence: sure

## A second click during a turn can restart the same turn
- where: src/react/stories/ExoticBoard.stories.tsx:953 (useGameState)
- scenario: Click an upright land, then click it again before its 220ms animation has crossed 45°. Both clicks choose a turn toward 90°, so the second click restarts the animation and the land ends tapped with one mana. Once the animation crosses 45°, the same second click untaps it and takes the mana back. Each click should toggle the requested orientation regardless of how far the animation has progressed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: toggle direction reads the interpolated angle instead of the requested orientation
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 6 findings, files read: 3 -->
