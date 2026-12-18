## Reopening an unregistered window can leave it behind a zoomed sibling
- where: src/react/stories/DesktopControls.stories.tsx:269 (ControlsDesktop)
- scenario: Select Unregister, close Notes, click Mail's title grip to raise it above Palette, and then zoom Mail. Activate Reopen Notes. Recreated Notes starts at rank zero, behind the full-desktop Mail, and the story filters out all of Notes' controls. The Hide path raises a reopened window into view and lets keyboard focus return to it.
- evidence: read
- severity: medium
- fix: src/react/stories/DesktopControls.stories.tsx
- size: line
- cause: raise only runs in the hidden-window branch
- confidence: sure

## A drop on a covering card can attach an aura to a unit underneath it
- where: src/react/stories/ExoticBoard.stories.tsx:742 (AuraSlot)
- scenario: Play enough cards into Your units for the strip to overlap them, with an artifact immediately after a unit so the artifact paints over the unit's right edge. Drag an affordable aura onto the artifact in that overlap. The artifact registers no card-level target, so the unit's rectangular aura target wins over the shallower band and accepts the aura. The covered part of the unit should refuse the drop.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: function
- cause: card-level targets cover geometrically overlapped areas without testing which card is in front
- confidence: sure

## Starting or canceling an aura drag discards the attached tab's focus
- where: src/react/stories/ExoticBoard.stories.tsx:742 (AuraSlot)
- scenario: Focus an attached aura tab, start dragging it, and press Escape. Its own host accepts the aura and replaces the resting tab row with a Container as soon as the drag starts. The previously focused button is removed. Cancel mounts a fresh resting row and leaves focus off the tab, even though the aura is still attached to the original host.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticBoard.stories.tsx
- size: function
- cause: the drag target replaces the focused tab subtree
- confidence: sure

## Files read
src/react/stories/DesktopControls.stories.tsx
src/react/stories/DesktopOverlap.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx
<!-- done: 3 findings, files read: 4 -->
