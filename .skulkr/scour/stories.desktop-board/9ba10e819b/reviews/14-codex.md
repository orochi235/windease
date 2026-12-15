## Unshaded stoplights drift away from their clickable controls
- where: src/react/stories/DesktopControls.stories.tsx:126 (chrome)
- scenario: Open the default story and click the center of the green light on Notes. The chrome draws each light in a fixed 26px slot, but the live resize edges reduce the control boxes below 26px. The offset accumulates across the three lights, putting the green center outside the zoom button and over the title drag area. Each visible light should sit inside its own button.
- evidence: read
- severity: medium
- fix: src/react/stories/desktop-controls.css
- size: function
- cause: fixed chrome slots ignore computed control bounds
- confidence: sure

## Reopening a window from the keyboard drops focus when Close is disabled
- where: src/react/stories/DesktopControls.stories.tsx:228 (ControlsDesktop)
- scenario: Close Notes, turn off Close in the story controls, then Tab to Reopen notes and press Enter. The button disappears and the story skips its entire focus handoff, even though the restored window still has a title drag affordance. Focus should transfer to an available control or to the restored window.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reopen focus restoration requires an enabled Close button
- confidence: sure

## A zoomed window leaves covered controls in the keyboard sequence without revealing them on focus
- where: src/react/stories/DesktopControls.stories.tsx:23 (STRATEGIES.layout)
- scenario: Zoom Mail to fill the desktop, then Tab to a Notes control. Notes is behind Mail, but its controls still pass the viewport test and remain tabbable. The focus outline is covered, and Enter can act on the unseen window. Focusing a covered control should reveal its window or skip that control until it is visible.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: visibility filter checks the viewport but ignores window stacking
- confidence: sure

## The opponent's units and lands start drags that cannot land anywhere
- where: src/react/stories/ExoticBoard.stories.tsx:392 (makeStore)
- scenario: Drag one of the opponent's lands by its face. The row exposes reorder grips and its arrange lock leaves drag initiation enabled. The opponent's rows reject the drop, the player's rows and hand reject the source as unowned, and the scaffolding refuses all drops. The opponent card should stay put without starting a drag.
- evidence: read
- severity: low
- fix:
- size: line
- cause: arrange lock permits dragging out
- confidence: sure

## Attached auras lose their overlap layout as soon as the drag ends
- where: src/react/stories/ExoticBoard.stories.tsx:673 (AuraSlot)
- scenario: Draw and attach several auras to the same unit. During the drag the host uses the strip strategy's overlap and peek rules. After release it switches to a single flex row of buttons, with no overlap or wrapping. Once the tabs exceed the unit's width, their labels are squeezed or the tabs spill onto neighboring cards. The settled view should keep the attached auras inside the host with each tab still reachable.
- evidence: read
- severity: low
- fix: src/react/stories/exotic-board.css
- size: function
- cause: idle and live aura views use different placement rules
- confidence: likely

## A tapped land loses its unspent mana when moved out and does not contribute on return
- where: src/react/stories/ExoticBoard.stories.tsx:984 (useGameState)
- scenario: Tap a land in Your lands, move it to Your units, and move it back without spending any mana. It still shows as tapped, but the pool has lost its contribution. The same inconsistency occurs when tapping a land in hand before playing it into Your lands. A land that arrives tapped should contribute if its current tap has not already been spent, or the move should reset its tapped status.
- evidence: read
- severity: low
- fix:
- size: function
- cause: move listener debits on departure without reconciling tapped status on arrival
- confidence: sure

## Files read
src/react/stories/DesktopControls.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 6 findings, files read: 3 -->
