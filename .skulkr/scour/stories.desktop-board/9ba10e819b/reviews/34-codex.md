## Stoplights move ahead of their windows when zooming
- where: src/react/stories/DesktopControls.stories.tsx:314 (ControlsDesktop)
- scenario: Click Mail's green light with reduced motion off. The story uses the default 150 ms placement transition for Mail, but its title-band affordances and the story's occlusion filter immediately use the final fullscreen rectangle. The lights jump to the upper left while Mail's title is still moving there, and controls on other windows disappear while those windows are still exposed. The controls and their visibility should follow the painted windows.
- evidence: read
- severity: low
- fix: src/react/stories/DesktopControls.stories.tsx
- size: line
- cause: animated windows with unanimated affordance geometry
- confidence: sure

## Starting an aura drag resets the scroll position used for insertion
- where: src/react/stories/ExoticBoard.stories.tsx:747 (AuraSlot)
- scenario: Attach enough auras to a unit for its tab row to scroll, scroll to the later tabs, and pick one up to reorder it. The resting row saves its scroll offset, but the live Container that renders the insertion targets has no corresponding scroll binding or restoration. It lays out the tabs from the start again, and dropIntent uses those replacement midpoints. The neighboring tab the player was aiming beside can move away or disappear at drag start. The live target should preserve the visible run used to begin the gesture.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: design
- cause: live and resting aura rows use separate scroll positions
- confidence: sure

## Table cards still ease toward a new box on every animation frame of a turn
- where: src/react/stories/ExoticBoard.stories.tsx:931 (Band)
- scenario: Tap a land in a crowded table band. The RAF driver updates its turn and strip footprint each frame. The wrapper rotates to the new angle immediately, while its size and position and the neighboring cards' positions keep restarting the default 150 ms settle transition. The card and its neighbors trail the footprint strip has reserved for the current turn, then continue moving after the turn ends. The band's placement should track the same animation frame as its rotation, as the hand already does.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: line
- cause: settle transitions layered over a frame-driven turn
- confidence: sure

## The hand's drop outline is drawn below its actual drop target
- where: src/react/stories/ExoticBoard.stories.tsx:928 (Band)
- scenario: Drag a card from the table back into the hand. The accepted highlight goes on the empty band that reserves the bottom 216 pixels of the main column. YourHand registers the separate dock, which is 216 pixels tall and sits 22 pixels above the bottom. The highlighted lower edge includes space below the dock, while the top of the dock is outside the outline. The outline should mark the same region that accepts the drop.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: function
- cause: hover styles attached to the placeholder band
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DesktopOverlap.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 4 findings, files read: 4 -->
