## A stylesheet-only visibility change can strand reveal focus
- where: src/react/reveal-focus.ts:184 (track)
- scenario: A reveal mounts the pane with a class that keeps it hidden until a stylesheet in the document head changes its rule or finishes loading → the wrapper becomes visible without an observed eligibility change, so the handoff times out unless another observed change happens. The caret should move when the already-mounted wrapper becomes visible.
- evidence: read
- severity: medium
- fix: src/react/reveal-focus.ts, src/react/stylesheet-watch.ts
- size: function
- cause: reveal observes wrapper mutations but does not watch stylesheet changes
- confidence: sure

## Clip-path seam bounds discard percentage-dependent CSS math functions
- where: src/react/workspace-clip-path.ts:6 (length)
- scenario: A workspace root has a clip such as inset(min(20px, 10%) 0 0), whose percentage depends on the reference box → the computed min() value returns NaN from length(), so measure discards the entire clip and can place the seam over the clipped-away portion. The handle should use the resolved clip bounds.
- evidence: read
- severity: low
- fix: src/react/workspace-clip-path.ts
- size: function
- cause: CSS length parser omits min()
- confidence: likely

## Deferred preset teardown can clear the replacement store's ownership
- where: src/react/useNodeBinding.ts:428 (teardown in useNodeBinding)
- scenario: A Provider changes stores while keeping the same keyed presets mounted. In the old store a rehoming preset contains a separately rendered JSX child, causing teardown to be queued. The new insertion setup registers the preset in the new store before the old microtask runs → old teardown compares the old node to the new lifecycle, skips unregistering the old node, and clears the lifecycle ref for the new node. The old store retains the preset and subsequent new-store reconciliation and cleanup fail their ownership check.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: function
- cause: deferred teardown reads and clears ownership refs shared with the next binding
- confidence: sure

## A hovered preview keeps stale cursor coordinates when its surface moves
- where: src/react/useContainerLayout.ts:329 (useDropContainerLayout)
- scenario: A cursor-driven preview is active, the pointer stays still, and the host pans the target by scrolling an ancestor or translating it with CSS → the screen cursor is left mapped through the old surface origin. The binding compares the same element and function even if the surface's resize observer fires. The strategy should receive the stationary cursor in the surface's new local coordinates.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts
- size: function
- cause: preview coordinate conversion is keyed to binding identity rather than changes in surface geometry
- confidence: likely

## Workspace seam clipping ignores the overflow clip margin
- where: src/react/workspace-measure.ts:263 (measure)
- scenario: A host puts a root in an intermediate holding frame with overflow: clip and overflow-clip-margin: 12px, with the pane edge inside that extra visible band → the handle geometry is clipped at the frame's padding edge and can disappear even though its pane boundary is visible. The seam should use the expanded clip edge.
- evidence: read
- severity: low
- fix: src/react/workspace-measure.ts
- size: function
- cause: overflow clips always use the padding box
- confidence: sure

## A replaced workspace root leaves an in-flight reveal searching the detached wrapper
- where: src/react/reveal-focus.ts:218 (retry in revealAndFocus)
- scenario: Revealing a workspace root mounts its wrapper before the focusable descendant is ready, then the host replaces that wrapper while the same store node remains shown. The saved fallback still points to the detached element, so without a focus binding the descendant search never reaches the replacement wrapper. The handoff should find the new wrapper and continue waiting there.
- evidence: read
- severity: medium
- fix: src/react/reveal-focus.ts
- size: function
- cause: fallback wrapper is cached without revalidating its connection
- confidence: sure

## Zooming out drops a stylesheet-defined flex basis
- where: src/react/useContainerLayout.ts:760 (zoomedScrollFrame)
- scenario: A Container in a flex row has a scrollRef and a class setting flex: 0 0 400px. When its view is zoomed out, the generated frame becomes the flex item → grow and shrink are copied from computed style, but the basis defaults to auto, so the slot follows the scaled frame width and neighboring items shift. The class's explicit item basis should transfer with the other flex properties, as an inline flex basis does.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts
- size: line
- cause: computed flex basis is omitted from frame item measurements
- confidence: sure

## A stylesheet change can leave overflow origin margins on the wrong side
- where: src/react/useContainerLayout.ts:584 (observeComputedStyles)
- scenario: A Container supplies marginInlineStart and generates a left margin for negative-x overflow. Its inherited direction changes from LTR to RTL when an external stylesheet loads, with its border and content box dimensions unchanged → the hook can keep the previous direction until an unrelated render, omitting the generated physical left margin even though the authored margin now applies on the right. The overflow compensation should follow the new computed direction.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts, src/react/stylesheet-watch.ts
- size: function
- cause: computed-style observer misses stylesheet-only changes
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

<!-- done: 8 findings, files read: 12 -->
