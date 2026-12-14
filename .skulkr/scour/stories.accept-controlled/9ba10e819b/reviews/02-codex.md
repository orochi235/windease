## Clearing the keyboard step silently disables arrow-key resizing
- where: src/react/stories/AffordanceTuning.stories.tsx:118 (Tuning)
- scenario: Clear the step field to type a replacement, then tab away without entering one. The field snaps to 0 despite its minimum of 1, and the seam ignores arrow keys because their computed delta is zero. Typing a negative value also reverses the arrow directions. The control should preserve or restore a valid positive step.
- evidence: read
- severity: low
- fix: src/react/stories/AffordanceTuning.stories.tsx
- size: function
- cause: Numeric input constraints are not enforced before forwarding the value
- confidence: sure

## Typing a negative hit pad makes the visible gutter undraggable
- where: src/react/stories/AffordanceTuning.stories.tsx:106 (Tuning)
- scenario: Type -2 in the hit-pad input. The story forwards it despite the minimum of 0, so the 4px gutter has an outer hit width of 4 + 2 × -2 = 0. Its visible inner element has pointer events disabled, so dragging the drawn line no longer works. The pad should stay within its advertised range.
- evidence: read
- severity: low
- fix: src/react/stories/AffordanceTuning.stories.tsx
- size: line
- cause: Unvalidated hit-pad input
- confidence: sure

## The announcements story tells users that closing a focused pane leaves focus in place
- where: src/react/stories/Announcements.stories.tsx:135 (LiveRegion)
- scenario: Click Editor and press “close focused.” Unregistering Editor invokes focus succession and selects its next visible sibling, Console. The story says none of its actions moves focus and that only the live region reports them. The explanation should account for focus succession on close.
- evidence: read
- severity: low
- fix: src/react/stories/Announcements.stories.tsx
- size: line
- cause: Close grouped with focus-preserving operations
- confidence: sure

## The canvas focus proxy demo draws a low-resolution surface on high-DPI displays
- where: src/react/stories/CanvasHost.stories.tsx:70 (Scene)
- scenario: Open the story on a DPR 2 laptop. The 600×300 CSS-pixel canvas has only 600×300 backing pixels, which the browser upscales, blurring the pane labels and focus ring. The canvas should size its backing store to the display density while drawing in layout coordinates.
- evidence: read
- severity: low
- fix: src/react/stories/CanvasHost.stories.tsx
- size: function
- cause: Backing dimensions fixed to layout dimensions
- confidence: sure

## The accept-policy boards put drop targets beyond reach of a touch drag on narrow screens
- where: src/react/stories/AcceptPolicy.stories.tsx:157 (Board)
- scenario: Open either accept story in a phone-width browser and try the instructions from the first column. Each target is 220px wide and the shared flex row never wraps, so the next target is partly or entirely offscreen. The drag handle claims touch movement and the story supplies no drag scrolling, so swiping the held pane cannot reveal an offscreen target. The board should lay out the targets so the demonstrated cross-zone gestures are reachable.
- evidence: read
- severity: medium
- fix: src/react/stories/accept-policy.css, src/react/stories/AcceptPolicy.stories.tsx
- size: function
- cause: Fixed-width drop targets in a single nonwrapping row
- confidence: sure

## The content-sizing demo keeps adding rows after the dock starts clipping them
- where: src/react/stories/ContentSizing.stories.tsx:68 (ContentSizedDock)
- scenario: Keep pressing “add a row to Palette 1” without resizing a gutter. The measured heights eventually exceed the 396px pane budget, so strip squeezes the panes and the palettes' hidden overflow cuts off rows, including rows in the other palettes. The demo should give the measured content room to grow, allow scrolling, or stop adding rows before they become inaccessible.
- evidence: read
- severity: low
- fix: src/react/stories/ContentSizing.stories.tsx
- size: function
- cause: Unbounded content growth inside a fixed, clipped strip
- confidence: sure

## An accepted third pane can displace a pane already visible in Lenient
- where: src/react/stories/AcceptPolicy.stories.tsx:196 (WideningTheCap)
- scenario: Move Alpha into Lenient, then drop Bravo in the top half of Lenient's first pane. The insertion puts Bravo first in childOrder. Strip places the first two entries, so Bravo becomes visible at half-height and the old second pane disappears into the withheld readout. The walkthrough says nothing resizes, but the incoming pane shrinks from its full-height source and which pane is withheld depends on where the drop lands.
- evidence: read
- severity: low
- fix: src/react/stories/AcceptPolicy.stories.tsx
- size: line
- cause: Walkthrough omits insertion order from the capacity outcome
- confidence: sure

## The fade makes the channel values themselves hard to read
- where: src/react/stories/Channels.stories.tsx:57 (Card)
- scenario: Open the default five-card row on a light background. The final card's 0.20 opacity applies to its numeric label as well as its background, leaving near-white text on a pale card. The label is the demo's readout and should stay legible while the card fades.
- evidence: read
- severity: low
- fix: src/react/stories/Channels.stories.tsx, src/react/stories/channels.css
- size: function
- cause: The opacity channel is applied to the label and the decorative surface together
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

<!-- done: 8 findings, files read: 8 -->
