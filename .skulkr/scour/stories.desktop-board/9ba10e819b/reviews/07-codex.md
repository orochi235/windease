## CSS flow gives the same split preview in layout and element modes
- where: src/react/stories/DropOnEdge.stories.tsx:183 (SplitOnDrop)
- scenario: Enable CSS flow and leave splitPreview on layout, then drag Alpha over the top edge of Bravo. The band overlays Bravo at its original size, while the story tells the reader Bravo will shrink and show the committed geometry. Container explicitly falls back to the element overlay in flow, and the story's browser test asserts that Bravo stays full-size.
- evidence: read
- severity: low
- fix:
- size: line
- cause: preview explanation omits the flow fallback
- confidence: sure

## Overlapping units can attach an aura to the unit behind the visible target
- where: src/react/stories/ExoticBoard.stories.tsx:660 (AuraSlot)
- scenario: Play enough units into Your units for the strip to overlap them. Drag an affordable aura onto the part of a front unit that covers a previously mounted unit. Both full-face targets qualify at the same DOM depth. The drag engine breaks that tie by registration order, so the earlier unit takes the aura even though the later unit is painted over it at the drop point.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: overlapping card faces register independent rectangular targets that ignore paint order
- confidence: sure

## Card faces have no standard keyboard action for opening the lightbox
- where: src/react/stories/ExoticBoard.stories.tsx:766 (CardFace)
- scenario: Tab to a regular card on a keyboard without a working context-menu shortcut and try to inspect its printed details. Enter and Space turn the card, and there is no reachable inspect action. Right-click opens the lightbox, and attached aura tabs already expose their lightbox through standard button activation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: card inspection is bound only to contextmenu
- confidence: sure

## A second close request silently replaces the first pending confirmation
- where: src/react/stories/DesktopControls.stories.tsx:137 (ControlsDesktop)
- scenario: Set onClose to confirm, request Close on Notes, then request Close on Mail before answering. The desktop is still interactive, and the Mail request overwrites the Notes request. Canceling the Mail prompt leaves both windows open with no way to answer the outstanding Notes request. Each accepted request should remain answerable, or further requests should be blocked while a confirmation is open.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one replaceable confirmation slot with active background controls
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 4 findings, files read: 3 -->
