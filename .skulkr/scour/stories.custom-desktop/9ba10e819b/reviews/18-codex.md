## A second touch can invalidate an armed custom seam without disarming it
- where: src/react/stories/CustomSeam.stories.tsx:110 (GripSeam)
- scenario: On a touchscreen, push the Editor–Terminal seam left until it arms Editor, then hold that finger still. Use a second finger on the Files–Editor seam to move it left and widen Editor again. Lift the first finger without moving it. Its release commits the remembered victim even though Editor has room and the first seam is no longer against its floor.
- evidence: read
- severity: medium
- fix: src/react/stories/CustomSeam.stories.tsx
- size: function
- cause: Per-grip gestures can overlap and release only rechecks the victim's destroy lock.
- confidence: sure

## Closing Editor from its right separator drops keyboard focus
- where: src/react/stories/CustomSeam.stories.tsx:190 (GripSeam)
- scenario: Tab to the Editor–Terminal separator, press Left until Editor is armed, then press Enter. Editor and the focused separator keyed to it disappear, leaving focus on the document body. The remaining Files–Terminal separator is the available continuation point for keyboard interaction.
- evidence: read
- severity: medium
- fix: src/react/stories/CustomSeam.stories.tsx
- size: function
- cause: Keyboard commit destroys the focused separator without moving focus to a surviving control.
- confidence: sure

## The drop instructions give the wrong split edges inside a vertical group
- where: src/react/stories/DeclarativeDrop.stories.tsx:294 (DropIntent)
- scenario: Split Bravo by dropping Alpha onto its top edge. Then drag Charlie onto the top or bottom edge of a pane inside the resulting vertical group, following the same on-screen instructions. This offers an insert. Inside that group, splitting uses the left and right edges because the group's main axis is vertical.
- evidence: read
- severity: low
- fix: src/react/stories/DeclarativeDrop.stories.tsx
- size: line
- cause: The instructions describe the horizontal shelf's edge mapping as if it applied to nested panes.
- confidence: sure

## Wheel zoom breaks the pointer-to-layout mapping during a held resize
- where: src/react/stories/Desktop.stories.tsx:630 (FitDesktop)
- scenario: In pan mode, hold a seam in the Panes window, use Ctrl-wheel to zoom in, then move the held pointer horizontally. The wheel listener changes the desktop scale during the gesture, but the resize handle still converts movement using the scale captured on pointerdown. For example, after doubling the scale, a 10px pointer movement can move the seam about 20px on screen when it is away from a clamp.
- evidence: read
- severity: medium
- fix: src/react/stories/Desktop.stories.tsx
- size: function
- cause: The wheel handler changes the view while an affordance gesture is using its press-time scale.
- confidence: sure

## Files read
src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 4 findings, files read: 5 -->
