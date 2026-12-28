## Covered title bars still receive keyboard focus in the overlap demo
- where: src/react/stories/DesktopOverlap.stories.tsx:123 (DropOnTop)
- scenario: Drag Front to Back's position so the two equal-sized windows coincide, with Front still on top. Tab through the title-bar handles → Back's fully covered handle remains a tab stop, so focus disappears behind Front. Only exposed title-bar handles should be in the tab sequence.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unfiltered desktop title-bar affordances
- confidence: sure

## A covered unit can receive an aura dropped on the card painted above it
- where: src/react/stories/ExoticBoard.stories.tsx:747 (AuraSlot)
- scenario: Crowd Your units until its strip overlaps cards, with a unit partly under an artifact. Drag an affordable aura onto the part of the artifact covering the unit → the unit's live target covers its whole frame, and the engine prefers that deeper target to the row. The drop attaches the aura to the unit behind the artifact. The covered part should behave like the visible artifact, which cannot take the aura.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: aura targets use full frame bounds without checking which card is painted at the drop point
- confidence: sure

## Files read
src/react/stories/DesktopControls.stories.tsx
src/react/stories/DesktopOverlap.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 2 findings, files read: 4 -->
