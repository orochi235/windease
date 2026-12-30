## Pointer layout remains active inside a content-visibility:hidden ancestor
- where: src/clip-box.ts:97 (pointInVisibleBox)
- scenario: Hover a container using box pointer tracking, then set content-visibility: hidden on an ancestor while keeping its box and the pointer stationary. Measuring the descendant can still return its box, and containsPaint only clips against the ancestor's edges. A point inside those edges still reaches the layout even though the ancestor suppresses all its contents.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: suppressed content treated as ordinary clipping
- confidence: likely

## Box pointer tracking misses overflow clips on SVG ancestors
- where: src/clip-box.ts:103 (pointInVisibleBox)
- scenario: Render a pointer-reactive HTML container inside an SVG foreignObject that extends beyond a nested SVG viewport with overflow hidden. The observer compares screen points from the document to the HTML container's full box and skips the SVG ancestor. After hovering the visible part, move the SVG viewport so that it clips the stationary pointer. The position recheck can keep the layout active at a point where the container is invisible.
- evidence: read
- severity: low
- fix:
- size: function
- cause: overflow checks restricted to HTMLElement ancestors
- confidence: likely

## The clip-box module reads browser state outside the designated adapter boundary
- where: src/clip-box.ts:97 (pointInVisibleBox)
- scenario: The box hit path follows ownerDocument and reads ancestors' DOM geometry and computed style in src/clip-box.ts, outside src/react and the DOM adapter modules. A headless caller cannot use this hit calculation with plain measurements.
- evidence: read
- severity: low
- fix: src/container-host/dom.ts, src/dnd/DragController.ts, src/react/workspace-measure.ts, src/react/clip-box.test.ts
- size: function
- cause: browser measurement in a core path
- confidence: sure

## Collapse projections retain strategy state for children that have left
- where: src/collapse.ts:207 (projectCollapseNodes)
- scenario: Use a floating parent with a positioned floating child and an empty sibling container. A policy reads the parent's stored floating positions via getNode and reserves room in the empty sibling while the floating child is there. When projecting the floating child's departure, childOrder loses it but state keeps its position. The real floating strategy's depart hook removes the position, so the projected and settled layouts can collapse to different extents.
- evidence: read
- severity: medium
- fix: src/drop-departure.ts
- size: design
- cause: departure projection settles order and config without strategy state
- confidence: likely

## Controlled resize proposals leave store listeners installed when the owner ignores them
- where: src/drag-log.ts:77 (watchAnswers)
- scenario: Register a placement control that ignores a resize proposal, as in the placement-control tests. Finish the gesture and release the control or destroy the host while keeping the node and store. The pending handoff and both store subscriptions remain until a matching placement change or node removal, neither of which need happen.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/react/AffordanceHandle.tsx
- size: function
- cause: handoff subscription has no gesture or control teardown
- confidence: sure

## Canceling a mixed resize can overwrite an owner's newer size
- where: src/drag-log.ts:446 (undoDrag)
- scenario: Resize a seam with one controlled and one uncontrolled pane, then cancel. A placement listener responding to restoration of the uncontrolled pane updates the controlled pane's width while the gesture had changed its height. The cancel patch for the controlled pane already captured the old width, and its deferred callback delivers that stale size after the listener's write. An owner that applies the callback loses its newer width.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: function
- cause: deferred owner patch computed before commit listeners
- confidence: sure

## An arrival that dissolves its destination has the wrong parent in pre-promotion records
- where: src/drop-departure.ts:104 (beforePromotion)
- scenario: Drag a pane from the only child wrapper of an autoUnsplit destination into the destination itself. The wrapper auto-prunes and the destination's sole remaining child is the arriving pane. The projection puts that pane in the destination's childOrder, but its record still points at the pruned wrapper. A collapse policy consulted while capturing the destination's slot can follow that membership and see a different tree from the real unsplit, where the pane already belongs to the destination.
- evidence: read
- severity: medium
- fix: src/collapse.ts
- size: function
- cause: child order projected without the matching arrival membership
- confidence: sure

## Canceling a controlled resize can undo an unrelated placement edit
- where: src/drag-log.ts:89 (watchAnswers)
- scenario: The owner declines a proposed height of 150px for a pane currently at 100px. While the pointer stays down, the app changes that pane's height to 200px independently. The watcher treats the first change to the size key as an owner answer, so Escape sends the owner 100px and can erase the app's 200px change.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: design
- cause: matching event keys used as proposal acknowledgement
- confidence: sure

## Distinct declined controlled resize proposals accumulate for the life of the gesture
- where: src/drag-log.ts:206 (chain)
- scenario: Keep resizing a pane whose owner defers or declines updates while a high-resolution pointer supplies distinct dimensions. The store stays at the original size. Every new offered size is retained, since deduplication only combines equal offers, and each subsequent move scans and copies the growing list. The work on pointermove grows with gesture history even though only one pane is being resized.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unbounded history of distinct unanswered values
- confidence: sure

## Box pointer tracking ignores the page viewport
- where: src/clip-box.ts:105 (pointInVisibleBox)
- scenario: A wide pointer-reactive container extends beyond its document viewport. Press a child that uses pointer capture and drag out of the viewport while staying inside the container's geometric box. Captured pointermove still reaches the box observer, and the clip check skips the page scroller without testing the viewport. The strategy continues receiving a point outside the visible area.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: page clips skipped without a viewport test
- confidence: sure

## Files read

src/child-sort.ts
src/clip-box.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drag-log.ts
src/drop-departure.ts

<!-- done: 10 findings, files read: 8 -->
