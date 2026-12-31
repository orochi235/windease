## Cancel can retain a controlled resize after an unrelated axis changes
- where: src/drag-log.ts:295 (putBack)
- scenario: A controlled horizontal seam starts at size {w: 100, h: 80}, offers widths 120 and 140, and its delayed owner renders the first offer while the second remains unanswered. The host then updates only the height to 90 before Escape. The current size {w: 120, h: 90} no longer matches the first offer as a whole, so cancel rebases against {w: 140, h: 80} and keeps width 120. It should restore width 100 and preserve height 90.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: whole-value comparison against older offers
- confidence: sure

## An unsplit projection keeps a temporary width that the actual unsplit removes
- where: src/drop-departure.ts:148 (projectPromotion)
- scenario: In a mixed strip, split a turned pane whose preferred size makes the new wrapper take a temporary fixed main-axis extent through turnedSlotRequest. Then take one pane out of the autoUnsplit wrapper. projectPromotion copies the wrapper's fixed size onto the survivor when modeling the outer row. On commit, captureSlot recognizes the recorded temporary extent and clears it. The projected survivor is laid out as a fixed-size item where the real survivor participates in sizing with its own hints.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts
- size: function
- cause: projection omits temporary slot size cleanup
- confidence: sure

## A positioned boxless drop target can escape clipping on paper
- where: src/element-frame.ts:294 (holdingAncestors)
- scenario: A registered target with display: contents and position: absolute contains an ordinary in-flow child in a static overflow-hidden ancestor. dropRect measures the child's rendered bounds through the target's range. holdingAncestors uses the boxless target's computed position as though it had an absolute box and marks the overflow ancestor as escaped. The hit test can accept the portion of the child that the ancestor clips.
- evidence: read
- severity: low
- fix:
- size: line
- cause: initial position is read from an element without a box
- confidence: likely

## A delayed placement owner makes drag history grow with every distinct proposal
- where: src/drag-log.ts:327 (chain)
- scenario: Hold a strip seam down and move it back and forth while a controlled pane keeps its current width until release. Fractional pointer positions keep proposing new widths even within the same travel range. Since the store still holds the original width, old offers are never retired, and every new width scans and copies the accumulated offers. A long press can accumulate unbounded history and increasing work per pointer sample.
- evidence: read
- severity: low
- fix:
- size: design
- cause: offer deduplication has no bound on distinct values
- confidence: sure

## Element frames lose the origin of edge-only host rectangles
- where: src/element-frame.ts:138 (elementFrame)
- scenario: Pass the edge-only element shape used by src/dnd/public-entry.test.ts to the exported elementFrame helper, with edges {left: 20, top: 30, right: 120, bottom: 130}. The frame's box is correct, but its transform reads absent x and y. The returned origin has undefined coordinates and toScreen maps a placement at the origin to NaN instead of (20, 30).
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: function
- cause: transform uses the unnormalized rectangle
- confidence: sure

## Files read
src/drag-log.ts
src/drop-departure.ts
src/element-frame.ts
src/errors.ts
src/events.ts

<!-- done: 5 findings, files read: 5 -->
