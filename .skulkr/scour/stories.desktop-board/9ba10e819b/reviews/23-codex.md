## The minimize control uses the legacy gray button instead of the yellow stoplight
- where: src/react/stories/DesktopControls.stories.tsx:16 (story stylesheet imports)
- scenario: Open Window Controls with its default arguments. The unminimized Notes and Mail buttons have both desktop affordance attributes and labels beginning with "minimize". The more specific legacy rule in desktop.css paints their pseudo-elements as full-size gray minus buttons, overriding the circular yellow paint in desktop-controls.css. After shading, the label changes to "restore" and the same control finally uses the yellow light.
- evidence: read
- severity: low
- fix: src/react/stories/desktop-controls.css
- size: line
- cause: legacy minimize selector outranks the story's stoplight selector
- confidence: sure

## An aura can attach to a unit underneath a different visible card
- where: src/react/stories/ExoticBoard.stories.tsx:742 (AuraSlot)
- scenario: Fill Your units until the row overlaps, with an artifact or enchantment drawn over a unit. Drag an affordable aura onto the part of the visible artifact or enchantment that covers the unit. The unit registers a full-card drop rectangle, while its covering sibling has no target. The engine selects the deeper unit rect over the band and attaches the aura to the obscured unit. The visible non-unit should refuse the aura.
- evidence: read
- severity: medium
- size: function
- cause: aura target bounds ignore covering sibling cards
- confidence: sure

## Moving onto the exposed top of a magnified hand card collapses it
- where: src/react/stories/ExoticBoard.stories.tsx:991 (YourHand)
- scenario: Hover over a hand card until it grows above the dock, then move straight up toward the visible title or inspect button while staying on the printed face. The pointer sampler treats the protruding portion as outside its height-pinned box and clears the swell input. The face shrinks away before the pointer reaches the printed control. The card should stay magnified while the pointer is over its exposed face.
- evidence: read
- severity: medium
- fix: src/react/stories/exotic-board.css
- size: design
- cause: hand card paint extends above the pointer sampling bounds
- confidence: sure

## Files read
src/react/stories/DesktopControls.stories.tsx
src/react/stories/DesktopOverlap.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 3 findings, files read: 4 -->
