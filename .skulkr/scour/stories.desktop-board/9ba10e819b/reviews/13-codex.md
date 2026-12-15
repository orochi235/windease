## Desktop stoplights are painted at different coordinates from their click targets
- where: src/react/stories/DesktopControls.stories.tsx:119 (chrome)
- scenario: Open Window Controls with its default resize handles enabled. The painted lights occupy 26-pixel slots at the top of the header, but the desktop strategy offsets the hit boxes below the north resize edge and shrinks each square to the remaining title-band height. The discrepancy grows across the row, so clicking the center of the green light can begin a title-bar drag instead of zooming. The lights should follow the actual control rectangles.
- evidence: read
- severity: medium
- fix: src/react/stories/desktop-controls.css
- size: function
- cause: fixed decorative geometry duplicates strategy geometry
- confidence: sure

## Reopening a window with Close disabled loses keyboard focus
- where: src/react/stories/DesktopControls.stories.tsx:229 (ControlsDesktop reopen)
- scenario: Hide Notes, disable Close in the story controls while leaving Minimize and Zoom enabled, then Tab to Reopen Notes and press Enter. The focused reopen button is removed and the handoff is skipped because args.close is false, so focus leaves the desktop control sequence even though the restored window has usable controls. Reopening should hand focus to an available control or a stable desktop target.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reopen handoff requires the close affordance
- confidence: sure

## Opponent cards start pointer drags that cannot land anywhere
- where: src/react/stories/ExoticBoard.stories.tsx:380 (makeStore)
- scenario: Press and move on a face-up opponent land or unit. Its band inherits reorder: true, and the arrange lock does not prevent a pointer drag from starting. Every story destination then rejects that source, so the card enters a drag that can only snap back. On touch the wrapper also claims the swipe, preventing ordinary page scrolling over those cards.
- evidence: read
- severity: low
- fix:
- size: line
- cause: opponent rows inherit the player drag-source configuration
- confidence: sure

## A magnified hand card separates from its layout box and attached aura tabs
- where: src/react/stories/ExoticBoard.stories.tsx:93 (STRATEGIES.hand)
- scenario: Attach an aura to a unit, return the unit to hand, and move the pointer across the unit. Swell computes height from the magnification at the card center and width from the average magnification across the card. The printed face derives its height from width, so it ends above the bottom of the taller layout box and the aura strip, which is positioned at that box's bottom, hangs below the face. The face and its attachments should move together at the printed aspect ratio.
- evidence: read
- severity: medium
- fix: src/react/stories/exotic-board.css
- size: function
- cause: layout and face use different heights during magnification
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 4 findings, files read: 3 -->
