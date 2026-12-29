## Canceling the custom gesture during teardown leaves its resize applied
- where: src/react/stories/CustomSeam.stories.tsx:163 (GripSeam)
- scenario: Resize Files with the Files–Editor pointer grip, then, while holding the pointer, tab to the Editor–Terminal grip and use Left and Enter to close Editor. Removing Editor removes the original grip. The unmount cancellation runs the gesture's onEnd, which stops the pointer session without calling its cancel callback, so Files retains the canceled pointer drag's width instead of recovering its starting width.
- evidence: read
- severity: low
- fix:
- size: function
- cause: restoration lives only in the pointer session's cancel callback
- confidence: likely

## Custom seam resizes never emit the resize event
- where: src/react/stories/CustomSeam.stories.tsx:176 (GripSeam)
- scenario: Tab to the Files–Editor grip and tap Right, or drag the grip a short distance and release. Pane sizes change, but a store listener for seam.resized hears nothing. The custom renderer replaces the built-in handle, and dispatch applies the resize without reporting the completed gesture.
- evidence: read
- severity: low
- fix:
- size: function
- cause: custom renderer omits resize reporting
- confidence: sure

## Canceling one custom grip undoes a different grip's keyboard resize
- where: src/react/stories/CustomSeam.stories.tsx:255 (GripSeam)
- scenario: Start dragging the Files–Editor seam a short distance. While the pointer stays down, focus the Editor–Terminal grip and press Right to shrink Terminal by 8px. Press Escape to cancel the pointer drag. The pointer's original whole-row capture also restores Terminal, even though that drag never resized Terminal and the keyboard resize was already applied.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation restores the whole capture without tracking its own writes
- confidence: sure

## The custom grip under-resizes and arms late in a scaled host
- where: src/react/stories/CustomSeam.stories.tsx:228 (GripSeam)
- scenario: Embed the custom seam story in a host scaled to 50%, as windease supports for its layout surfaces. Move the pointer 40 screen pixels right. The grip sends 40 layout pixels and moves roughly 20 screen pixels. The gap from the pointer increases on further movement, and the bury threshold is also applied in the wrong units.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raw client-coordinate delta passed to layout dispatch
- confidence: sure

## The sliver rule changes when the same shelf is scaled
- where: src/react/stories/DeclarativeDrop.stories.tsx:75 (noStackOnSlivers)
- scenario: Render the shelf in a 50%-scaled host and drop Alpha on the middle of Bravo. Bravo has more than 160 layout pixels for its tab strip, but its screen rectangle is less than 160px wide. The story inserts Alpha beside Bravo where the unscaled shelf stacks them. Conversely, at 200% the 90px Sliver passes the same test.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pane width threshold compares screen and layout units
- confidence: sure

## Clip mode ends a title-bar drag before the user releases it
- where: src/react/stories/Desktop.stories.tsx:235 (BEHAVIOR_STRATEGIES.layout)
- scenario: In Behavior, select Clip with Clamp set to None. Drag a visible title bar below the desktop, pause long enough for the layout to paint, then move the still-held pointer back. The story removes the active title-bar affordance when it leaves the viewport. Its unmount ends the pointer session and leaves the window offscreen, so moving back or pressing Escape has no effect.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: visibility filter removes the active pointer handle
- confidence: sure

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeContainer.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 6 findings, files read: 6 -->
