## Reopening an unregistered window can leave it completely covered
- where: src/react/stories/DesktopControls.stories.tsx:265 (reopen)
- scenario: Select the unregister close action, close Notes, raise Mail by pressing its title bar and zoom it to fill the desktop, then activate Reopen notes. Notes is registered at its original position with rank zero, behind the raised Mail. The reopen button disappears and Notes is completely covered, so the requested window cannot be used until Mail is moved or unzoomed. Reopening a hidden Notes in the same setup raises it above Mail.
- evidence: read
- severity: medium
- fix: src/react/stories/DesktopControls.stories.tsx
- size: line
- cause: only the hidden-window reopen path raises the restored window
- confidence: sure

## A completely obscured stoplight can still receive keyboard activation
- where: src/react/stories/DesktopControls.stories.tsx:62 (STRATEGIES.desktop.layout)
- scenario: Drag Mail in front of the Notes close button so Mail covers its centered red light and all but a pixel of the button's outer square. The visibility filter retains the button because that pixel is uncovered. Tab can still land on Close notes and Enter can close Notes even though its red light is entirely hidden.
- evidence: read
- severity: low
- fix: src/react/stories/DesktopControls.stories.tsx, src/react/stories/desktop-controls.css
- size: function
- cause: keyboard visibility uses the hit square instead of the painted light
- confidence: sure

## A covered unit can accept an aura through the card in front of it
- where: src/react/stories/ExoticBoard.stories.tsx:742 (AuraSlot)
- scenario: Crowding Your units slides adjacent cards over one another. Put a unit immediately before a non-unit such as an artifact, with the artifact covering part of the unit. Drag an affordable aura over the part of the artifact that covers the unit. AuraSlot registers the unit's full rectangle as a drop target. The artifact registers no aura target, and the band is shallower than the unit's target, so the drop attaches the aura to the unit behind the visible artifact. The covered portion should not accept an aura.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: function
- cause: aura target admission ignores foreground cards without targets
- confidence: sure

## Starting an aura drag resets the scroll position of other units' aura tabs
- where: src/react/stories/ExoticBoard.stories.tsx:742 (AuraSlot)
- scenario: Attach enough auras to a unit that its resting tab row scrolls, scroll to its later tabs, then start dragging an aura from a different unit and cancel. The first unit replaces its scrolled tab row with a live Container as soon as the drag begins, even if the pointer never reaches that unit. When the drag ends the resting row mounts at its start, losing the player's place despite no change to the attachments.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: function
- cause: drag toggles between unrelated tab row elements
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DesktopOverlap.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 4 findings, files read: 4 -->
