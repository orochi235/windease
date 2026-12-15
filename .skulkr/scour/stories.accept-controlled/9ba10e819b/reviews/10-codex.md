## The seam tuning readout hides valid fractional keyboard steps
- where: src/react/stories/AffordanceTuning.stories.tsx:71 (widthOf)
- scenario: Type 1.5 into affordanceKeyStep and press Right twice on the first seam. The input passes 1.5 to the handler, but the committed-width readout rounds each endpoint to an integer, making the two equal steps appear to have different sizes. The story should either limit the input to whole pixels or display the committed fractional widths.
- evidence: read
- severity: low
- fix:
- size: line
- cause: readout rounds a value the story accepts at fractional precision
- confidence: sure

## The announcement story gives the wrong instruction for triggering a reorder
- where: src/react/stories/Announcements.stories.tsx:140 (LiveRegion)
- scenario: Follow the instruction to click Console to send it to the front. Clicking only selects Console, leaving it behind Editor and producing no reorder announcement. The instruction should include activating the now-enabled “send to front” button.
- evidence: read
- severity: low
- fix:
- size: line
- cause: copy omits the control that calls reorderInParent
- confidence: sure

## The announcement story promises pane focus while its toolbar keeps DOM focus
- where: src/react/stories/Announcements.stories.tsx:141 (LiveRegion)
- scenario: Click Console and then click “move to the other dock.” The store still selects Console, but DOM focus stays on the button because it is outside FocusProvider. Pressing an arrow key after the move therefore cannot navigate from Console as the focus claim suggests. The copy should distinguish retained store selection from keyboard focus.
- evidence: read
- severity: low
- fix:
- size: line
- cause: copy conflates store focus with DOM focus
- confidence: sure

## The channel example assigns foreground stacking to the most receded cards
- where: src/react/stories/Channels.stories.tsx:37 (recedeStrategy.layout)
- scenario: Open the default five-card row. The front card gets opacity 1 and z 0, while the deepest card gets opacity 0.2 and z 100. The renderer treats larger z as foreground, so the story's example produces a stacking order opposite the depth it assigns. The gap conceals the inversion in the default display.
- evidence: read
- severity: low
- fix:
- size: line
- cause: depth mapped directly to foreground stacking order
- confidence: sure

## Maximizing the sidebar hides Main's occupied drop target
- where: src/react/stories/CollapsePolicy.stories.tsx:128 (Workspace)
- scenario: With the sidebar and Main both occupied, focus the divider and press End. The resize bound lets the sidebar take all 712 pixels left after the gap because Main declares no minimum. Main is laid out at zero width, clipping Editor and Terminal and removing the destination for the illustrated Files drag until the divider is moved back. Keep a usable minimum on the destination so the collapse gesture remains available at the divider's advertised endpoint.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: only the sidebar declares a usable resize floor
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
<!-- done: 5 findings, files read: 8 -->
