## Desktop lights are painted outside their click targets
- where: src/react/stories/DesktopControls.stories.tsx:130 (chrome)
- scenario: Leave the three controls on the start side and click the center of the green light on Notes. The decorative boxes are 26px wide, so the center is about 78px from the window's left edge. With north resize enabled, the 26px title band only has room for 20px control squares below the 6px edge. Zoom's hit box spans 52–72px, so clicking the green center misses Zoom. The chrome should put the light inside its corresponding hit box.
- evidence: read
- severity: medium
- fix: src/react/stories/desktop-controls.css
- size: function
- cause: fixed visual dimensions duplicate adaptive control geometry
- confidence: sure

## Reopening a window by keyboard drops focus when Close is disabled
- where: src/react/stories/DesktopControls.stories.tsx:229 (ControlsDesktop.reopen)
- scenario: Close Notes, disable the Close control in Ladle, then Tab to Reopen notes and press Enter. The handler removes the focused Reopen button and skips its only focus handoff because Close is disabled. Focus falls out of the story's controls instead of moving to a surviving control or the restored window.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: missing focus fallback when the preferred control is absent
- confidence: sure

## CSS flow leaves a blank third of the workbench after a split
- where: src/react/stories/DropOnEdge.stories.tsx:142 (SplitOnDrop)
- scenario: Enable CSS flow and split Bravo by dropping Alpha on its top edge. The root now has two children, the split group and Charlie, yet the flow class assigns three explicit equal columns, leaving a third of the row empty. The group and Charlie should fill the workbench as they do in the placed layout and the initial flow layout.
- evidence: read
- severity: medium
- fix: src/react/stories/drop-on-edge.css
- size: line
- cause: fixed CSS column count despite changes to root child count
- confidence: sure

## A land can promise mana in a row where turning it yields none
- where: src/react/stories/ExoticBoard.stories.tsx:825 (Band)
- scenario: Drop the opening hand's land into Your units and click it. The row accepts it, the card still displays the generated “Turn for one” text, and the card rotates, but the mana pool stays at zero because the credit path only recognizes Your lands. Route the land to an eligible row or show the condition on the card.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: drop eligibility and mana eligibility use different row rules
- confidence: sure

## Attached aura tabs change positions when another aura is dragged
- where: src/react/stories/ExoticBoard.stories.tsx:660 (AuraSlot)
- scenario: Attach an aura to a unit, then drag a second affordable aura. The first tab switches from the idle flex strip with 2px outer insets to a full-card Container. The live strip has 2px layout padding inside the card and positions tabs using strategy geometry. With enough auras to crowd the unit, idle flex shrinks the 20px tabs, while live strip keeps the widths and overlaps them. Existing tabs jump and can become harder to pick out when the drag ends.
- evidence: read
- severity: low
- fix: src/react/stories/exotic-board.css
- size: function
- cause: separate idle and drag-time aura layout algorithms
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 5 findings, files read: 3 -->
