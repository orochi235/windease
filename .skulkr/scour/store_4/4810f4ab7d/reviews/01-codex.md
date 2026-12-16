## A turn can be anchored to a stale timestamp when an easing callback ticks again
- where: src/store/turn.ts:81 (tick)
- scenario: Start two linear 100 ms turns and tick at 0. On the first turn's 25 ms easing sample, the callback drives a nested tick at 50 ms, as supported by the nested-tick tests. The second turn advances to 50 ms, but the busy first turn retains its 25 ms baseline and sample. Both are still active, yet after the driver has delivered the 50 ms tick the first pane still shows its 25 ms angle. The outer tick can land its 25 ms sample but also needs to account for the newer nested timestamp.
- evidence: read
- severity: low
- fix: src/turn.store.test.ts
- size: function
- cause: busy turns skip the nested clock sample completely
- confidence: sure

## A wrapper destroyed by the first pane's move listener leaves a half-completed wrap
- where: src/store/wrap.ts:531 (moveIntoWrapper)
- scenario: A host uses the lifecycle machine's public destroy event from a synchronous observer, as in the wrapper registration rejection tests. If it destroys the new wrapper in the first pane's node.moved observer instead, that pane has already changed parent. The next move throws move-destroyed-parent. The first pane remains under the destroyed wrapper and the target slot, transferred selection, and second pane can be left in their intermediate state. A refused wrap should preserve the original tree or finish without exposing this invalid intermediate state to the observer.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store.split-into.test.ts
- size: design
- cause: panes are transferred separately across synchronous observers
- confidence: sure

## Stacking onto a tab in an aliased stack creates a nested tab group
- where: src/store/wrap.ts:181 (stackNodes)
- scenario: Register stackStrategy under 'tabs' with a ContainerHost, as in the aliased-stack move tests, then stack an external pane onto a tab in it. The aliased strategy displays tabs and gets stack fallback on ordinary moves, but stackNodes takes its new-wrapper branch. The target tab disappears into a new nested stack instead of gaining a sibling tab in the existing stack. The drag intent and destination guard make the same literal-ID assumption.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/tree.ts, src/store.stack.test.ts
- size: function
- cause: stack identity checked by registration key instead of the resolved strategy
- confidence: sure

## Splitting the active tab in an aliased stack switches away from the split
- where: src/store/wrap.ts:570 (transferWrappedSelection)
- scenario: Host stackStrategy under 'tabs' with visible children [A, B, C], activeId B and fallback 'next'. Split an external pane onto B. The wrapper replaces B, but transferWrappedSelection skips the alias. Moving B out invokes the alias-aware fallback, which selects C, leaving the newly created split hidden. The replacement should inherit B's active slot, as under the canonical strategy ID. The preceding zoom check likewise skips aliased stacks and strips, leaving zoom pointing at the departed child.
- evidence: read
- severity: medium
- fix: src/store.split-into.test.ts
- size: function
- cause: selection transfer recognizes only canonical strategy IDs
- confidence: sure

## A new stack overrides a tab selection explicitly cleared during the wrap
- where: src/store/wrap.ts:270 (stackNodes)
- scenario: Build a new stack with show 'dropped' and no activeId. An observer of the pane moves selects the target tab and then clears activeId to return to the default first tab. The wrapper contains the target first, but its default selection matches the captured undefined value, so stackNodes auto-selects the dropped source anyway. An explicit selection change during arrival should win, as it does for moveNode's selection-write tracking.
- evidence: read
- severity: low
- fix: src/store.stack.test.ts
- size: line
- cause: selection guard compares values instead of tracking writes
- confidence: sure

## Strict split checks the temporary floating size before docking restores the pane's larger size
- where: src/store/wrap.ts:458 (splitInto)
- scenario: Float a pane with a preferred width of 180 px using floatNode with an 80 px tear size, then horizontally split it onto a grid pane that has a preferred width of 140 px and occupies a 240 px slot. Pass that slot size in strict and set overflowMode to 'unplaced'. Both checks see widths of 80 and 140 and admit the split. The wrap then docks the floating pane and restores its 180 px hint. The resulting strip needs 320 px and withholds a pane even though the strict check accepted both. Admission should use the hints that the split will actually commit.
- evidence: read
- severity: medium
- fix: src/split.ts, src/tear.ts, src/store.wrap-floating.test.ts
- size: design
- cause: strict fit runs before projecting docked hints
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 6 findings, files read: 3 -->
