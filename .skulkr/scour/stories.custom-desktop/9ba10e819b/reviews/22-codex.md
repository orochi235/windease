## A held custom seam can start resizing a different pair of panes
- where: src/react/stories/CustomSeam.stories.tsx:173 (GripSeam)
- scenario: Hold the Files–Editor grip and use the keyboard on the Editor–Terminal grip to close Editor. The first grip keeps its Files-based ID and the same resize kind. Continuing the held drag now resizes Files and Terminal, although Terminal was outside the original gesture. The held drag should end when its neighboring pane disappears.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: live resize validation checks affordance kind without checking the original participants
- confidence: sure

## The custom grip keeps an arm after another grip leaves the endpoint
- where: src/react/stories/CustomSeam.stories.tsx:123 (GripSeam)
- scenario: Hold Files–Editor beyond Editor's floor until it arms. Focus Editor–Terminal while keeping the pointer held, press Right to grow Editor, then Left to return it to its floor. The first grip keeps the close badge throughout and closes Editor on a stationary release. Growing Editor should clear the old arm so reaching the floor again through another grip cannot revive it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: arm invalidation only samples the active grip's own movement and the final endpoint
- confidence: sure

## Fit pan can keep blocking wheel input after the resize loses capture
- where: src/react/stories/Desktop.stories.tsx:653 (FitDesktop)
- scenario: In pan mode, hold a strip seam, then lose its pointer capture while the button is still down. The built-in seam session cancels on capture loss. The story's parallel session never captures and ignores that event, so a subsequent wheel or Ctrl-wheel gesture is still suppressed until the button is released or the parallel session otherwise ends. Wheel input should resume when the resize ends.
- evidence: read
- severity: low
- fix:
- size: function
- cause: wheel gating tracks a separate pointer session that cannot observe the resize session's capture loss
- confidence: sure

## Closing the last custom seam drops keyboard focus to the page body
- where: src/react/stories/CustomSeam.stories.tsx:144 (GripSeam)
- scenario: Close Files with the keyboard, then use the remaining Editor–Terminal grip to close Editor. The grip disappears and the handoff searches only the previous grip list, in which no neighbor survives. The user loses their keyboard position instead of landing on a surviving element in the demo.
- evidence: read
- severity: low
- fix:
- size: function
- cause: focus handoff has no fallback when the final grip disappears
- confidence: sure

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 4 findings, files read: 5 -->
