## The card-count controls lose keyboard focus at their limits
- where: src/react/stories/Channels.stories.tsx:81 (RecedingRow)
- scenario: Tab to “add card” at eight cards and press Enter. Adding the ninth card disables the focused button, so the browser drops focus from the control. The same happens when “remove card” takes the count from three to two. Focus should stay on the control so the user can continue navigating the toolbar after reaching a limit.
- evidence: read
- severity: low
- fix: src/react/stories/Channels.stories.tsx
- size: function
- cause: native disabled state replaces the focused button's enabled state after its own activation
- confidence: sure

## The controlled placement story rounds away fractional resize proposals
- where: src/react/stories/Controlled.stories.tsx:78 (Placement)
- scenario: Leave “commit what the seam proposes” checked and drag the seam to a fractional layout coordinate, as can happen at browser zoom. A proposal of 220.4px is displayed and committed as 220px, leaving the pane in place even though the story says the host writes the proposed width. The committed state should retain the proposal's precision.
- evidence: read
- severity: low
- fix: src/react/stories/Controlled.stories.tsx
- size: line
- cause: integer rounding is applied to the stored width as well as the readout
- confidence: sure

## Files read

src/react/stories/AcceptPolicy.stories.tsx
src/react/stories/AffordanceTuning.stories.tsx
src/react/stories/Announcements.stories.tsx
src/react/stories/CanvasHost.stories.tsx
src/react/stories/Channels.stories.tsx
src/react/stories/CollapsePolicy.stories.tsx
src/react/stories/ContentSizing.stories.tsx
src/react/stories/Controlled.stories.tsx

<!-- done: 2 findings, files read: 8 -->
