## Move announcements name docks that the story never identifies
- where: src/react/stories/Announcements.stories.tsx:35 (makeStore)
- scenario: Focus Console and press “move to the other dock.” The live region names the destination “zone 2,” but neither dock has a displayed or accessible dock name. A user hearing the announcement cannot match that name to a destination in the demo. Give the docks stable names and expose those same names on the dock UI.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unnamed dock roots
- confidence: sure

## The sidebar resize handle has no visible seam
- where: src/react/stories/CollapsePolicy.stories.tsx:115 (Workspace)
- scenario: Open Sidebar That Shuts and try setting the sidebar width before moving Files out. The strip provides a pointer hit box, but the story only styles its frame and groups. The actual resize line is a transparent element, so a pointer user has to hunt for the cursor change to perform the resize the width readout describes.
- evidence: read
- severity: low
- fix: src/react/stories/collapse-policy.css
- size: line
- cause: missing gutter styling
- confidence: sure

## The content-sizing demo leaves its resize controls invisible
- where: src/react/stories/ContentSizing.stories.tsx:88 (ContentSizedDock)
- scenario: Open Content Sized Dock to pin Palette 1 before using “release Palette 1 back to its contents.” The pane boundaries have ordinary gaps and the actual handle rectangles have no paint in the story or the base stylesheet. A pointer user gets a release button with no visible resize control to create the pinned state.
- evidence: read
- severity: low
- fix: src/react/stories/content-sizing.css
- size: line
- cause: missing gutter styling
- confidence: sure

## Fractional keyboard steps produce a misleading width readout
- where: src/react/stories/AffordanceTuning.stories.tsx:69 (widthOf)
- scenario: Type 1.5 into affordanceKeyStep and press Right Arrow repeatedly on the first seam away from its bounds. The input passes 1.5 through and the strip adds 1.5px per press, but rounding each stored width to an integer makes the displayed changes alternate between 1px and 2px. The readout is meant to let the user verify the configured step.
- evidence: read
- severity: low
- fix:
- size: line
- cause: integer readout for fractional steps
- confidence: sure

## The receding-row strategy gives the faintest cards the frontmost stacking ranks
- where: src/react/stories/Channels.stories.tsx:37 (recedeStrategy.layout)
- scenario: With the default five cards and “fade from: front,” the first card has depth 0 and full opacity, while the last has depth 1 and 20% opacity. The strategy writes z=100 for the last card and z=0 for the first, so the React wrapper stacks the card modeled as farthest away on top. The cards are disjoint in the demo, which hides the reversed stacking order.
- evidence: read
- severity: low
- fix:
- size: line
- cause: depth used directly as stacking rank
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
