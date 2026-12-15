## The overlay story gives the wrong reason its labels leave the seam interactive
- where: src/react/stories/AffordanceTuning.stories.tsx:213 (LayoutOverlay)
- scenario: A caller follows the story's explanation and supplies an overlay with an ordinary positioned element covering the seam. Rendering that element after the affordance layer allows it to receive the pointer instead of the seam. The story's own labels work because their CSS sets pointer-events: none, the condition the example should explain.
- evidence: read
- severity: low
- fix: src/react/stories/AffordanceTuning.stories.tsx
- size: line
- cause: paint order mistaken for pointer transparency
- confidence: sure

## The tuning inputs apply fractional values that the browser marks invalid
- where: src/react/stories/AffordanceTuning.stories.tsx:110 (Tuning)
- scenario: Type 4.5 into the grab-pad field or 8.5 into the arrow-step field. boundedInput accepts the fraction, passes it to Container, and preserves it on blur. Both number inputs omit step, so the browser treats these applied values as step mismatches and native stepping can snap them to integers. The controls' accepted values and browser validation should agree.
- evidence: read
- severity: low
- fix: src/react/stories/AffordanceTuning.stories.tsx
- size: line
- cause: implicit integer step with fractional parsing
- confidence: sure

## The announcements instructions conflate store selection with browser focus
- where: src/react/stories/Announcements.stories.tsx:145 (LiveRegion)
- scenario: Select Console, navigate backward with Shift+Tab to “move to the other dock,” and activate it. Console stays selected in the store, but the button is outside FocusProvider and keeps DOM focus. Pressing an arrow key there does not navigate from Console as it would if the pane had kept focus. The instructions should identify which focus stays on the pane.
- evidence: read
- severity: low
- fix: src/react/stories/Announcements.stories.tsx
- size: line
- cause: store selection and DOM focus described as one state
- confidence: sure

## Close and move are enabled when there is no pane to act on
- where: src/react/stories/Announcements.stories.tsx:79 (Controls)
- scenario: Open LiveRegion and activate “close focused” or “move to the other dock” before selecting a pane. Both controls are enabled, but act returns without any change or announcement because focusedId is null. Disable both controls until a pane is selected, as the reorder button already does.
- evidence: read
- severity: low
- fix: src/react/stories/Announcements.stories.tsx
- size: line
- cause: selection guard applied only inside the action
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

<!-- done: 4 findings, files read: 8 -->
