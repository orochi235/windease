## A split can move the first pane into a wrapper that is destroyed before the second pane arrives
- where: src/store/wrap.ts:531 (moveIntoWrapper)
- scenario: Listen to node.moved for the first pane of a split or new stack and call the new group's public lifecycle.send('destroy'), as registration listeners can already do. The first move has committed. The second move throws because its destination is destroyed. The first pane remains under the destroyed group and disappears from serialization, while the other pane stays in its old parent. A rejected wrap should leave both panes in their original slots.
- evidence: read
- severity: high
- fix: src/store/move/move-node.ts, src/store/lifecycle.ts
- size: design
- cause: destination validity is checked separately after each pane move
- confidence: sure

## Splitting an active tab loses its selection in a registered stack alias
- where: src/store/wrap.ts:570 (transferWrappedSelection)
- scenario: Mount a ContainerHost with stackStrategy registered as 'tabs', explicit activeId set to the second tab, and fallback set to 'first'. Split onto the active tab from a different container. The transfer skips 'tabs' and the move's fallback recognizes it as a stack, clears the active ID, and shows the first tab. The replacement should inherit the selected slot as it does under the built-in strategy ID.
- evidence: read
- severity: medium
- size: function
- cause: stack recognition uses an exact strategy ID
- confidence: sure

## A nested backward tick leaves the turn running its easing callback on the old clock baseline
- where: src/store/turn.ts:81 (tick)
- scenario: Start two linear 100 ms turns and tick at 0, then 50. From the first turn's easing callback at 50, call tick(10) once to reset the clock baseline. The nested tick resets the second turn to 10 but skips the first. At tick(20), the second turn advances to 60% while the first stays at 50%. The documented backward-sample behavior should reset both baselines without rewinding either animation.
- evidence: read
- severity: low
- size: function
- cause: busy turns skip clock bookkeeping with easing
- confidence: sure

## A new stack overwrites a tab selection made during wrapper registration
- where: src/store/wrap.ts:260 (stackNodes)
- scenario: Register a node.registered listener that seeds the new stack with updateContainerConfig(wrapper, { activeId: ontoId }) and then call stackNodes with show: 'dropped' and no activeId in the call's config. The listener's selection is captured as the baseline after registration, so the final arrival selects the source and overwrites it. An explicit override during registration should survive the default selection, as an explicit choice in the call's config or during node.moved does.
- evidence: read
- severity: medium
- size: function
- cause: selection tracking starts after registration observers run
- confidence: sure

## Wrapping a zoomed tiled pane under floating clears its effective zoom
- where: src/store/wrap.ts:564 (transferWrappedSelection)
- scenario: Run floatingStrategy(stripStrategy) with three tiled children and inner.zoom set to one of them. Split onto that zoomed child from another container. The new group takes the slot, but inner.zoom still names the child that moved into the group. The inner strip can no longer resolve the zoom and shows the other tiled children. The replacement should stay zoomed as it does in an unwrapped strip.
- evidence: read
- severity: medium
- size: function
- cause: replacement selection ignores nested strategy config
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 5 findings, files read: 3 -->
