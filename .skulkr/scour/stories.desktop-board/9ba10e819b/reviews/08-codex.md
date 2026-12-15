## CSS flow leaves the target pane full-size despite the layout preview instructions
- where: src/react/stories/DropOnEdge.stories.tsx:183 (SplitOnDrop)
- scenario: Check CSS flow, leave layout selected, and drag Alpha to the top of Bravo. The overlay shades half of Bravo, but Bravo stays full-height. The instructions promise that layout shrinks Bravo to show the post-drop geometry. The CSS-flow branch of Container only draws FlowSplitPreview, and the story's CSS-flow browser spec asserts the unchanged height.
- evidence: read
- severity: low
- fix:
- size: line
- cause: preview instructions omit the flow fallback
- confidence: sure

## Existing aura tabs expand to the full height of their host during another aura drag
- where: src/react/stories/ExoticBoard.stories.tsx:659 (AuraSlot)
- scenario: Attach an aura to a unit, then pick up a second affordable aura. The existing bottom-edge tab remounts inside a full-card Container. The unit's strip uses the default stretch alignment, so the 26px preferred chip height becomes the full available cross-axis height and its button covers a vertical slice of the host's art and text. The full-card drop hit area should coexist with the existing compact bottom-edge tabs.
- evidence: read
- severity: low
- fix:
- size: function
- cause: full-card hit area doubles as the chip layout viewport
- confidence: sure

## The card lightbox cuts off the card in narrow portrait viewports
- where: src/react/stories/ExoticBoard.stories.tsx:1121 (Lightbox)
- scenario: Open a card in a 320×850 CSS-pixel viewport. The dialog is 320px wide, while the frame takes min(42vh, 330px), or 330px. The centered preview extends outside the viewport, cropping the same printed card the lightbox is meant to make readable.
- evidence: read
- severity: low
- fix: src/react/stories/exotic-board.css
- size: line
- cause: preview width is bounded by height alone
- confidence: sure

## Opponent cards refuse pointer reordering but allow the same move from the keyboard
- where: src/react/stories/ExoticBoard.stories.tsx:811 (Band)
- scenario: Try swapping two adjacent opponent lands. A pointer drop is rejected by the band policy because the band is outside YOURS. Focus an opponent land's wrapper and press Shift+Arrow toward its neighbor and FocusProvider's same-parent move calls reorderInParent. The opponent's band and cards carry no arrange or move lock, so the order changes through one control path only.
- evidence: read
- severity: low
- fix:
- size: function
- cause: opponent-side restriction exists only in the drop policy
- confidence: sure

## Files read
src/react/stories/DesktopControls.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 4 findings, files read: 3 -->
