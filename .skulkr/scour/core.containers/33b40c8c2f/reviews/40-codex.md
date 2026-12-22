## A rotated scrollport clips drop targets using the wrong screen rectangle
- where: src/element-frame.ts:123 (elementFrame)
- scenario: Put a drop target inside a 200×100 overflow-hidden ancestor with a 20px left border, rotated 90 degrees clockwise. DragController uses the frame's client box to clip the target. The left border becomes a top inset on screen, but clientBox applies it as a horizontal inset. This can exclude a visible target against the screen-left edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: client bounds use axis scales instead of the affine frame
- confidence: sure

## Element measurement sits outside the designated DOM adapter boundary
- where: src/element-frame.ts:96 (elementFrame)
- scenario: DragController and the React measurement code share elementFrame, which invokes getBoundingClientRect and reads scroll and client metrics from a core-path module. The repository's DOM boundary for this review requires these reads to live in a DOM adapter. holdingAncestors in the same module also reads computed style.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts, src/react/dnd/overlayMount.ts, src/react/workspace-measure.ts, src/react/focus/placement-scroll.ts, src/react/element-frame.test.ts
- size: design
- cause: DOM measurement in a non-adapter path
- confidence: sure

## A stale active tab ID suppresses the projected transfer to a promoted tab
- where: src/collapse.ts:212 (projectCollapseNodes)
- scenario: In a stack with activeId still naming a removed tab and fallback unset, let its first remaining tab be an autoUnsplit group with two children. Move one out so the other, an empty tray, is promoted. The live stack falls back to the first tab and renameChild gives activeId to the tray. The collapse projection treats the stale ID as authoritative and leaves it in config. A collapse policy returning 24px for the active tray and 0px otherwise sees a closed tray in projection and a 24px tray after the move.
- evidence: read
- severity: medium
- fix: src/layout/stack.ts
- size: function
- cause: raw configured ID bypasses effective tab selection
- confidence: sure

## Projected promotion omits the position captured from a cascaded desktop window
- where: src/drop-departure.ts:75 (projectPromotion)
- scenario: Mount a desktop ContainerHost with a viewport and put an autoUnsplit group on its cascade without explicit x or y. Move one of the group's two children out. captureSlot uses the group's rendered position and desktop's float.place to set x and y on the survivor. projectPromotion only copies the group's original placement, so a collapse policy examining the survivor's position through getNode sees missing coordinates before the move and numeric coordinates afterward.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts, src/tear.ts
- size: design
- cause: projected promotion skips floating slot transfer
- confidence: sure

## A host-filtered container is treated as occupied when none of its children reach layout
- where: src/collapse.ts:79 (emptyContainer)
- scenario: Mount a nested strip with ContainerHost's includeChild excluding its only child, which has a visible lifecycle. Its layout receives zero children, but the parent's collapse policy is skipped because emptyContainer checks lifecycle alone. The empty strip holds its full extent despite the policy asking empty containers to collapse.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: emptiness check ignores host child filtering
- confidence: sure

## Wrapped inline content gets oversized layout bounds under a 45-degree rotation
- where: src/element-frame.ts:175 (elementFrame.rectOf)
- scenario: Measure a span wrapping across two lines inside a container rotated 45 degrees, with no transform of its own. Each text fragment's flattened screen bounds is a square, so fragmentBoxSize cannot recover its dimensions. The fallback inverse-transforms that square's bounding box and uses the result as the fragment size, giving both axes the sum of the actual width and height. The resulting layout rectangle extends substantially beyond the text.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: design
- cause: inverse bounds applied to already flattened fragments
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts
src/element-frame.ts

<!-- done: 6 findings, files read: 7 -->
