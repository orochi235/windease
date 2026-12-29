## A reveal misses a visibility change driven by a sibling's class
- where: src/react/reveal-focus.ts:191 (revealAndFocus)
- scenario: A reveal button shows a pane whose wrapper remains hidden until a sibling outside the focus root gets a readiness class, with a selector such as `.shell:has(.loader.ready) .pane`. Changing the loader's class during the handoff makes the pane visible, but the document observer only watches child-list changes and the loader is outside the attribute observers. With no other event, the handoff times out instead of focusing the now-visible pane.
- evidence: read
- severity: medium
- size: function
- cause: attribute observation excludes elements that affect visibility through selectors
- confidence: sure

## Replacing a keyed zone can throw a duplicate-id error while its previous instance is leaving
- where: src/react/useNodeBinding.ts:555 (useNodeBinding)
- scenario: A zone with `rehome` has a mounted pane declared in a separate React branch with an explicit `parentId`. Replace the zone by changing its React key but retaining its store id. The old binding schedules teardown in a microtask to allow separately mounted children to unmount first. The new binding sees the departing owner and waits, then its layout effect throws a duplicate-id error before the queued teardown runs. Only one zone with that id exists in the new JSX tree.
- evidence: read
- severity: medium
- size: function
- cause: departing owners and live duplicate owners share the same wait state
- confidence: sure

## A slanted overflow clip is ignored for workspace seams
- where: src/react/workspace-measure.ts:269 (measure)
- scenario: Place a workspace root inside a frame rotated 30 degrees with `overflow-x: clip; overflow-y: visible`. The frame clips the root to a diagonal strip, but with only one axis clipped the code clears both clip flags. The workspace seam and its click target can remain over an area where the root is clipped away.
- evidence: read
- severity: medium
- size: design
- cause: projecting only axis-aligned overflow constraints
- confidence: sure

## Rotating a circular clip inflates the workspace seam bounds
- where: src/react/workspace-measure.ts:248 (measure)
- scenario: A 200px-square frame has `clip-path: circle(50px)` and a 45-degree rotation. The visible circle still spans 100px each way, but the code projects its 100px-square bounding box and reports about 141px each way. A seam can extend past even the visible circle's horizontal and vertical limits.
- evidence: read
- severity: low
- fix: src/react/workspace-clip-path.ts
- size: design
- cause: bounding the clip before applying its transform
- confidence: sure

## Computed-style watching stays attached to the old slot ancestry
- where: src/react/stylesheet-watch.ts:104 (watchComputedStyle)
- scenario: A container slotted into a shadow tree is reassigned to another slot under a different wrapper. Later the new wrapper changes class to switch inherited direction. The observer still follows the original ancestor list, so margin-axis consumers can keep the previous direction until a separate resize or render.
- evidence: read
- severity: low
- size: function
- cause: composed ancestors captured only at subscription time
- confidence: sure

## Zooming out shifts a container in a reversed flex row
- where: src/react/zoomed-footprint.ts:189 (Footprint.settle)
- scenario: A horizontal scroller is an 800px-wide `display: flex; flex-direction: row-reverse` parent with an 800px container at its start. At scale 0.5 with zero translation the footprint adds a -400px right margin. In this row the right margin is on the starting edge, so the container moves 400px right before it is scaled about its top-left corner. The content pans right even though the view changed only scale.
- evidence: read
- severity: medium
- size: function
- cause: a physical right margin can be the flex main-start margin
- confidence: likely

## Zoomed footprint suppression disables unrelated CSS transitions
- where: src/react/zoomed-footprint.ts:220 (Footprint.holdTransitions)
- scenario: A scrollable container uses `transition: all 200ms` and a hover class changes its background color. While zoomed out, the inline overlay changes the transition property to `transform` for the lifetime of the footprint. Hover colors snap even though the footprint only changes sizing and margins.
- evidence: read
- severity: low
- size: function
- cause: substituting a single property for the entire transition
- confidence: sure

## A reveal without a focus binding can take the caret into another store
- where: src/react/reveal-focus.ts:243 (revealAndFocus)
- scenario: A workspace has a strip in store A and a nested provider for store B that also renders a pane named `editor`. Put B's earlier in DOM order, then keyboard-reveal A's hidden `editor` from the strip without a surrounding FocusProvider. The wrapper search spans the workspace and accepts B's visible match before A's pane mounts. The handoff focuses A in the store but can send the DOM caret into B.
- evidence: read
- severity: medium
- size: function
- cause: unbound wrapper lookup uses only the id and visibility
- confidence: sure

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/reveal-focus.ts
src/react/strategies.tsx
src/react/styles.css
src/react/stylesheet-watch.ts
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts
src/react/workspace-clip-path.ts
src/react/workspace-measure.ts
src/react/zoomed-footprint.ts

<!-- done: 8 findings, files read: 13 -->
