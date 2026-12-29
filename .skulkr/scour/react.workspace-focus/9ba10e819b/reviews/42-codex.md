## Reveal without a focus binding can select a wrapper belonging to a different store
- where: src/react/reveal-focus.ts:240 (revealAndFocus)
- scenario: A standalone strip has a revealed focusable pane whose wrapper mounts after Suspense. A sibling contains a nested Provider rendering a visible pane with the same ID in its own store. The unbound DOM search accepts the nested store's wrapper, ends the handoff, and puts the caret in the nested pane while focusing the original store's node. It should wait for the original pane's wrapper.
- evidence: read
- severity: medium
- size: function
- cause: unbound wrapper search omits renderer ownership check
- confidence: sure

## Reveal can stop watching shadow trees that still contain its target search
- where: src/react/reveal-focus.ts:170 (revealAndFocus)
- scenario: A workspace under a FocusBinding reveals a root and first gives its wrapper the caret. A descendant pane mounts in an existing open shadow tree elsewhere under that same binding, for example a pane rendered via a portal. The bound wrapper lookup searches the whole binding, but after the fallback exists the shadow-tree watch is narrowed to the fallback. The mount emits no mutation in the watched document light tree, so if store registration already happened the handoff expires even though the wrapper is now visible.
- evidence: read
- severity: low
- size: function
- cause: observation scope narrower than lookup scope
- confidence: likely

## A reveal misses visibility changes driven by attributes on neighboring elements
- where: src/react/reveal-focus.ts:186 (revealAndFocus)
- scenario: A strip's revealed pane is initially hidden by host CSS such as `.loading + .strip [data-node="pane"] { visibility: hidden }`, with the loading marker outside the strip and no FocusBinding. The host removes the marker's loading class in place. The marker is neither an ancestor nor a descendant of the tracked strip, no child list or stylesheet changes, and the caret handoff can expire with the pane visible.
- evidence: read
- severity: low
- size: function
- cause: document watch omits selector-relevant attributes outside the scope
- confidence: sure

## A keyed replacement can throw a duplicate-ID error while the old preset is leaving
- where: src/react/useNodeBinding.ts:555 (useNodeBinding)
- scenario: Replace a keyed Zone with a fresh Zone using the same node ID. The old Zone has a valid rehome target and a separately mounted Panel attached to it via explicit parentId, so rehomeWaitsForDeletion postpones teardown to a microtask. The replacement finds the departing owner and waits, but its layout effect runs before that microtask and throws the duplicate-ID error. It should register after the departing owner clears the slot.
- evidence: read
- severity: medium
- size: design
- cause: owner wait treats deferred teardown as a live duplicate
- confidence: sure

## Zooming out suppresses unrelated CSS transitions
- where: src/react/zoomed-footprint.ts:213 (Footprint.holdTransitions)
- scenario: A scroll-bound Container with `transition: all 200ms` uses a sub-1 view scale and changes opacity or background color. The footprint permanently overlays `transition-property: transform` until the zoom ends, so the consumer's fade or color transition snaps even after the footprint has settled.
- evidence: read
- severity: medium
- size: function
- cause: persistent transition override replaces all with transform
- confidence: sure

## Repeated transition prop changes accumulate saved declarations while zoomed out
- where: src/react/zoomed-footprint.ts:220 (Footprint.holdTransitions)
- scenario: While a scroll-bound Container remains zoomed out, the host repeatedly sets its inline transitionProperty to lists that include width, for example toggling between width plus opacity and width plus color on interaction. React replaces the override, and each settle pushes a new saved declaration into the transitions overlay. Unlike the margin overlay, that stack is only drained when the footprint is released, so a long-lived zoomed view retains every overwritten value.
- evidence: read
- severity: low
- size: function
- cause: superseded transition overlay entries retained until release
- confidence: sure

## A zoomed footprint can miss inline size changes to siblings behind its display-contents wrapper
- where: src/react/zoomed-footprint.ts:223 (Footprint.watch)
- scenario: A zoomed Container sits in a flex row. A sibling sits behind its own display:contents wrapper and its real flex box changes size without resizing that wrapper or the row. The direct child ResizeObserver observes the boxless wrapper. If the footprint previously fixed the Container's width and flex basis, the Container also does not resize, so its saved share of the row stays stale.
- evidence: read
- severity: low
- size: function
- cause: observes DOM children instead of layout siblings
- confidence: likely

## A stylesheet link's title can change eligibility without notifying workspace or reveal
- where: src/react/stylesheet-watch.ts:3 (watchStylesheets)
- scenario: A host adds a title to a loaded persistent stylesheet link to turn it into a named sheet that is outside the selected stylesheet set. The sheet's applicability changes without a new load, but the watcher excludes title mutations. A clip or focus visibility rule from the sheet can change with no other observed change.
- evidence: read
- severity: low
- size: line
- cause: incomplete stylesheet attribute filter
- confidence: likely

## Rotating a circular clip can leave a workspace seam active outside the circle's bounds
- where: src/react/workspace-measure.ts:248 (measure)
- scenario: A root or intervening frame has a circular clip and is rotated 45 degrees relative to the workspace. The measurement projects the corners of the circle's enclosing square, producing bounds about 41 percent wider and taller than the circle on each axis. A seam can extend into the extra region even though the root is clipped away there.
- evidence: read
- severity: medium
- size: design
- cause: transforms shape bounding box instead of bounding transformed shape
- confidence: sure

## A pin listener can make a preset apply visibility to a replacement node
- where: src/react/useNodeBinding.ts:568 (useNodeBinding)
- scenario: A mounted Panel changes to pinned with hidden set to false. Its node.pinnedChanged listener unregisters the panel and registers a hidden replacement at the same ID. The pin operation delivers the listener before returning, then the old binding runs lifecycleFor on the replacement ID and shows that replacement. The old binding should stop once the registered lifecycle changes.
- evidence: read
- severity: medium
- size: function
- cause: ownership checked before pin but not after its committed events
- confidence: sure

## Zooming a flex item removes the auto margin that positions it
- where: src/react/zoomed-footprint.ts:162 (Footprint.settle)
- scenario: A fixed-width scroll-bound Container is right-aligned in a wide flex row with margin-left: auto. It is zoomed to one-half scale. The footprint writes the computed auto margin back as a fixed pixel value and pulls in the right margin, so the auto margin can no longer absorb the newly freed space. The drawn box pulls away from the right edge and can also lose alignment when the row's free space changes.
- evidence: read
- severity: medium
- size: function
- cause: footprint freezes auto start margins on flex items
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

<!-- done: 11 findings, files read: 13 -->
