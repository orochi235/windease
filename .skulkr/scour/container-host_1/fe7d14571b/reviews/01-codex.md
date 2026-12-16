## Content-sized width stays stale when a web font loads without resizing the measurement box
- where: src/container-host/dom.ts:155 (observeNatural)
- scenario: A horizontal content-sized pane renders a single-line label with an explicit line height. The initial measurement uses a fallback font. When the web font loads, the label's unwrapped width changes, but the measurement wrapper still fills the assigned pane width and has the same height. Font loading does not mutate the subtree, so neither observer measures the new width and layout keeps using the fallback font's width.
- evidence: read
- severity: medium
- size: function
- cause: intrinsic width is measured on box resize and DOM mutation only
- confidence: sure

## Pointer coordinates stay stale when an animated transform preserves the bounding box
- where: src/container-host/dom.ts:217 (observePointer)
- scenario: Move the pointer inside a square layout element driven by a pointer-aware strategy, then keep it still while a centered CSS scale animation on an ancestor switches from scaleX(1) to scaleX(-1) with a step timing function. Both states have the same bounding rect and the animation changes computed style without mutating an observed attribute. The pointer stays at its old layout x even though the reflected transform maps it to the opposite side.
- evidence: read
- severity: low
- size: function
- cause: frame tracking compares only the axis-aligned bounds
- confidence: sure

## Responsive chrome padding can leave the natural extent stale
- where: src/container-host/dom.ts:145 (observeNatural)
- scenario: Observe an inner content box inside a fixed-width pane shell. The inner box has an explicit width and height, and a media query changes the shell's horizontal padding while the host retains the same viewport. With border-box sizing the shell keeps its external dimensions, and neither observed box resizes. No class or style attribute changes, so the host retains the old padding contribution.
- evidence: read
- severity: medium
- size: function
- cause: chrome observation misses computed padding changes that preserve its border box
- confidence: sure

## An incoming preview applies the destination filter to the source's old membership
- where: src/container-host/compute.ts:73 (compute)
- scenario: A destination host includes only children without a placement.cell, so it lays out the flow lane. Preview moving a pane with an explicit cell from another grid into that lane by an ordinary insertion seam. The host checks includeChild against the source before the move clears its old cell and suppresses the preview. After the move the pane has no cell and appears in the destination's regular layout.
- evidence: read
- severity: medium
- size: function
- cause: admission predicate sees the source record before landing
- confidence: sure

## Reusing an insertion request can leave its geometry cached after an item changes
- where: src/container-host/inputs.ts:92 (setPreview)
- scenario: A headless host previews an incoming item with hints.preferredSize.w of 80 in a strip, reads layout, edits that same nested width to 120, and passes the request back to setPreview. The saved item shares the hints object with the caller, so the equality check sees two copies of 120 and skips invalidation. Layout continues to report the placement computed with width 80.
- evidence: read
- severity: medium
- size: function
- cause: the retained preview shares its nested item data with the caller
- confidence: sure

## Drag acceptance changes leave a promoted pane's preview at its old collapsed extent
- where: src/container-host/inputs.ts:120 (collapseKey)
- scenario: A strip holds an autoUnsplit group containing the dragged pane and a visible, empty container. An insertion preview into the strip lifts the empty survivor into the group's slot. With collapse({ to: 0, dragTo: 40 }), change only the drag's acceptance of that survivor and call setDrag again. The cached key still checks the occupied group and the incoming pane, so the preview keeps a zero-width survivor instead of opening it to 40 pixels.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts, src/layout-node-adapter.ts
- size: design
- cause: collapse invalidation fingerprints the current children instead of the preview's projected children
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts

<!-- done: 6 findings, files read: 5 -->
