## The overlap desktop configures title dragging without mounting its handles
- where: src/react/stories/DesktopOverlap.stories.tsx:102 (DropOnTop)
- scenario: Drag Back by the exposed part of its title bar to change the overlap → the window stays put. The story enables desktop title dragging in the store, but the outer Container defaults affordance rendering to false, so it never mounts the title drag handles.
- evidence: read
- severity: low
- fix: src/react/stories/DesktopOverlap.stories.tsx
- size: line
- cause: missing affordance rendering opt-in
- confidence: sure

## Fully covered windows still expose keyboard resize targets
- where: src/react/stories/DesktopControls.stories.tsx:33 (STRATEGIES.desktop.layout)
- scenario: Zoom Mail to fill the desktop, then tab through the desktop → the covered Notes and Palette resize handles remain in the keyboard sequence and can resize windows the user cannot see. The story filters out covered click controls but preserves all in-bounds drag and resize affordances, including those behind the zoomed window.
- evidence: read
- severity: medium
- fix: src/react/stories/DesktopControls.stories.tsx
- size: function
- cause: window occlusion checked only for click affordances
- confidence: sure

## A stoplight covered by two higher windows stays keyboard-operable
- where: src/react/stories/DesktopControls.stories.tsx:34 (STRATEGIES.desktop.layout)
- scenario: Drag Mail and Palette in front of Notes so their adjoining sides meet through the middle of Notes' close light and their bodies cover both halves of the light → no part of the light is visible, but tabbing to it and pressing Enter still closes Notes. Each covering window is tested independently for containing the entire light.
- evidence: read
- severity: low
- fix: src/react/stories/DesktopControls.stories.tsx
- size: function
- cause: occlusion test ignores combined coverage
- confidence: sure

## An attached aura previews as a chip when dragged back into the hand
- where: src/react/stories/ExoticBoard.stories.tsx:908 (YourHand)
- scenario: Play the opening aura onto a unit, then drag its tab back over the hand → the insertion preview reserves space using the tab's 20×26 size and aspect. Releasing opens a full card and moves the neighboring cards again. The native preview projects the aura's current hints, and the move listener at line 1245 restores the full-card hints only after the drop.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: function
- cause: hand preview uses source hints for a destination-specific size
- confidence: sure

## An attached aura changes orientation when another aura starts dragging
- where: src/react/stories/ExoticBoard.stories.tsx:691 (AuraSlot)
- scenario: Click an aura in hand to turn it, attach it to a field unit, then start dragging another affordable aura. The first aura is an upright tab at rest but rotates sideways when the host switches to its live drop Container, and snaps upright again when the drag ends. The move handler preserves its turn hint, the live strip honors that hint, and the resting AuraTab has no equivalent transform.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: function
- cause: resting and live aura layouts interpret the turn hint differently
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DesktopOverlap.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 5 findings, files read: 4 -->
