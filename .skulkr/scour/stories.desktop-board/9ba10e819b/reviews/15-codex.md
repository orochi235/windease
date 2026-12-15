## Stoplight dots and their click targets use different slot sizes
- where: src/react/stories/DesktopControls.stories.tsx:118 (chrome)
- scenario: In the default start-side layout, click the center of Notes' green dot. The decoration uses 26px slots starting after a 12px inset and the window border, so the third dot is centered at x=78 relative to the window. The desktop strategy's resized window uses 20px slots starting at x=12, so the zoom hit box ends at x=72. The visible dot should activate zoom at its center.
- evidence: read
- severity: medium
- fix: src/react/stories/desktop-controls.css
- size: function
- cause: decorative controls use title-band height as their slot width
- confidence: sure

## Reopening a window from the keyboard loses focus when Close is disabled
- where: src/react/stories/DesktopControls.stories.tsx:228 (ControlsDesktop)
- scenario: Close Notes, turn Close off in the story controls, then tab to Reopen notes and press Enter. The handler removes the focused Reopen button and skips the focus handoff because Close is disabled. Focus falls back to the document instead of moving to a remaining control or the reopened window.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reopening only provides a focus destination when Close is enabled
- confidence: sure

## A pending focus handoff can steal focus when Close is reenabled
- where: src/react/stories/DesktopControls.stories.tsx:196 (ControlsDesktop)
- scenario: With confirmation enabled, open the confirmation and disable Close through the live story args while the dialog is open. Cancel the dialog. Its Close target is gone, so the immediate lookup and frame retry leave the handoff stored. Reenable Close later. The render restores the affordance and the old handoff takes focus away from the current control. A dismissed dialog's focus handoff should expire if its destination disappears.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unresolved focus handoffs persist across unrelated renders
- confidence: sure

## CSS flow leaves an empty third column after a successful split
- where: src/react/stories/DropOnEdge.stories.tsx:142 (SplitOnDrop)
- scenario: Enable CSS flow and drop Alpha on the top edge of Bravo. The split replaces two root children with one group, so the readout shows two root children, but the story's fixed three-track CSS grid still reserves a third of the workbench for a nonexistent pane. The surviving group and Charlie should fill the workbench row as they do in the placed version.
- evidence: read
- severity: low
- fix: src/react/stories/drop-on-edge.css
- size: line
- cause: the flow grid fixes the track count to the initial pane count
- confidence: sure

## Attached auras can outgrow the unit's bottom edge
- where: src/react/stories/ExoticBoard.stories.tsx:676 (AuraSlot)
- scenario: Draw and pay for several auras and attach them to the same unit. The active slot uses a strip configured to overlap, but after release the story replaces that strip with one nonwrapping flex row. As attachments accumulate, the tabs shrink around their glyph buttons or spill off the host onto adjacent cards. Each attachment should retain a reachable tab within the host's slot.
- evidence: read
- severity: low
- fix: src/react/stories/exotic-board.css
- size: function
- cause: the resting aura row drops the live strip's overflow behavior
- confidence: likely

## Aura drop previews reserve space for a full card
- where: src/react/stories/ExoticBoard.stories.tsx:660 (AuraSlot)
- scenario: Drag a second aura from the hand over a unit that already has one attached. The live strip previews the incoming aura using its hand hints, so it asks for a 107-by-150 card inside the 107px-wide unit and crowds the first attachment. The move listener switches it to a 20-by-26 tab only after release. The preview should make room for the tab that will actually land.
- evidence: read
- severity: low
- fix:
- size: design
- cause: destination-dependent sizing is applied only after commit
- confidence: sure

## Opponent cards start drags that the board always rejects
- where: src/react/stories/ExoticBoard.stories.tsx:377 (makeStore)
- scenario: Drag a face-up opponent land by its face. Its parent's config registers a reorder source and the arrange lock lets the drag start. Dropping it back in the opponent's row or anywhere on your side is rejected by the band and hand ownership policies. Opponent cards should stay in place without starting a drag while still supporting click-to-turn and inspection.
- evidence: read
- severity: low
- fix:
- size: line
- cause: face-up opponent bands inherit the player bands' reorder setting
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 7 findings, files read: 3 -->
