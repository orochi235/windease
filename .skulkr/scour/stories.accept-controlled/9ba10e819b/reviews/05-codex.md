## Closing the focused pane changes focus in the announcement demo
- where: src/react/stories/Announcements.stories.tsx:136 (LiveRegion)
- scenario: Focus Editor and press “close focused” → unregistering Editor runs focus succession and selects Console, the remaining focusable sibling. The instructions say focus stays put for all three actions and the live region is their only feedback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: closure described as focus preserving
- confidence: sure

## The tuning inputs accept values that reverse keyboard movement or remove the pointer hit area
- where: src/react/stories/AffordanceTuning.stories.tsx:106 (Tuning)
- scenario: Type -8 into the keyboard step field and press Right on the first seam → the seam moves left. Clearing the field sets a zero step and disables arrow movement. Typing -4 into the hit pad makes the pointer target width 4 + 2 × -4, an invalid negative CSS width. The fields' min and max attributes flag invalid values but do not stop the change handlers from applying them.
- evidence: read
- severity: low
- fix:
- size: function
- cause: number input bounds are left to native form validation
- confidence: sure

## The canvas draws at CSS pixel resolution on high-density displays
- where: src/react/stories/CanvasHost.stories.tsx:68 (Scene)
- scenario: Open the story on an ordinary 2× display or zoom in → the browser magnifies the fixed 600×300 backing bitmap, softening the canvas text and focus ring. The backing store needs to follow the device pixel ratio while placements and focus proxies stay in CSS pixels.
- evidence: read
- severity: low
- fix: src/react/stories/canvas-host.css
- size: function
- cause: a single size is used for both CSS and backing pixels
- confidence: sure

## Fading a card also fades the number that explains the effect
- where: src/react/stories/Channels.stories.tsx:53 (Card)
- scenario: Open the five-card row and read the last card's 0.20 value → the stylesheet composites the text and its background together at 20% opacity, making the small readout low contrast on the default light background. Flipping the fade moves the problem to the first card.
- evidence: read
- severity: low
- fix: src/react/stories/channels.css
- size: function
- cause: opacity is applied to the wrapper containing the readout
- confidence: sure

## Adding rows eventually clips the new content and shrinks the other palettes
- where: src/react/stories/ContentSizing.stories.tsx:19 (makeDock)
- scenario: Repeatedly press “add a row to Palette 1” without touching a seam → once the measured heights exceed the 396px available to the three panes, the default strip squeeze scales their boxes below their content heights. Palette 1's rows spill into the other palettes' space and eventually extend past the clipped dock, even though the story presents the button as a way to make the pane fit its contents.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded content growth inside a fixed non-scrolling strip
- confidence: sure

## The withheld banner reports a prospective drop as a committed capacity result
- where: src/react/stories/AcceptPolicy.stories.tsx:78 (Withheld)
- scenario: Fill Lenient to two, then hover a third pane over its bottom half without releasing → the preview runs strip with three items, and the banner says a pane is already “withheld by maxItems” while the adjacent childOrder still lists two. Drag away or cancel and nothing was ever withheld in the committed layout.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unqualified banner reads prospective layout alongside committed order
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

<!-- done: 6 findings, files read: 8 -->
