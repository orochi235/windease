## The direct affordance harness throws on a cascade hold for a window removed during reorder
- where: src/test-utils/dispatch-strategy-affordance.ts:16 (dispatchStrategyAffordance)
- scenario: Dispatch desktop raise/lower in a cascade where a move-locked window needs an x/y hold, and unregister that window from a synchronous node.reordered listener. Desktop's atomic callback has already committed setChildOrder when the harness calls assertPlacementPatch for the now absent window. It throws and skips any other holds, leaving the reorder committed. The hosted path skips writes to children that have departed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: applying stale proposals after an observable reorder
- confidence: sure

## Packing contract cases share mutable container geometry
- where: src/test-utils/pack-contract.ts:104 (describePackContract)
- scenario: A strategy under test clamps width by assigning to its layout input container, for example setting a 400px fixture to 200px before packing. The helper clones the items but passes the shared bin by reference. Subsequent cases now run with the altered geometry and width assertions compare against the modified fixture. Each case should run against its original geometry.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete fixture cloning
- confidence: sure

## FakeClock rejects a finite timer batch queued by a callback
- where: src/test-utils/fake-clock.ts:81 (FakeClock.advance)
- scenario: Use the existing 10,001-independent-timer test workload, but schedule the batch at delay zero from a timer callback that starts the work. Each callback simply records its ID. The same-time guard rejects the final callback and leaves it pending even though no timer requeues work. The clock promises to drain all timers due in the window and already accepts the equivalent batch when queued before advance.
- evidence: read
- severity: low
- fix:
- size: function
- cause: counting finite fan-out as recursive timer scheduling
- confidence: sure

## Floating into a pager uses the old bar offset when the bar moves during transit
- where: src/tear.ts:331 (floatNode)
- scenario: Float a tab into pageStrategy(desktopStrategy()) with a 30px top bar. In the tab's releasing listener use updateContainerConfig to move that bar to the bottom. Page's float hook adjusts the anchor using barSide, but the metadata callback only replans when the stored state reference changes. The child is written 30px above the requested Y in the new layout. Positioning should use the destination geometry in effect when the child claims its slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: arrival replan checks state but ignores config
- confidence: sure

## Floating clears a fixed size written by a transit listener
- where: src/tear.ts:353 (floatNode)
- scenario: Float a tab with an existing 240px fixed width and an explicit tear size. During releasing, an observer updates its fixed width to 320px, using the same placement write that the docking regression test exercises. Even though only the old 240px size was planned for removal, arrival applies size: undefined unconditionally. The new width disappears and docking later restores 240px. The change made during transit should survive, as a later fixed size does in dockNode.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: applying a stale size patch and backup
- confidence: sure

## Float can move a substitute node registered under the same ID
- where: src/tear.ts:294 (floatNode)
- scenario: A synchronous transaction.begin listener remounts the tab under the same ID and parent. The destination and source container guards both pass, validate returns the replacement tab, and floatNode replans against it and moves it. Dock under the same circumstances checks the original lifecycle and refuses to apply the old operation to the replacement. Float should also keep its operation attached to the original tab.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing source lifecycle check
- confidence: sure

## Imperative float ignores natural sizes already known to the destination host
- where: src/tear.ts:263 (floatNode), src/tear.ts:394 (floatPlacementFor)
- scenario: Attach a ContainerHost to a custom floating strategy whose initialState or float.place reads a resident's natural width, then measure that resident through setNaturalSize. Call the documented floatNode API with at alone. The supplied seed takes precedence over containerStateFor's host lookup, but that seed has no natural sizes because input.naturalSizeOf was omitted. The hook sees different inputs from the host's normal layout and from a drag tear with a measurement resolver.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overriding automatic measurement lookup with an unmeasured projection
- confidence: sure

## Wrap acceptance gives an implicitly floating pane a different size from the committed wrapper
- where: src/tear.ts:565 (floatWrapProjection), src/tear.ts:675 (prepareFloatWrap)
- scenario: In a custom strategy whose float hook omits floats because all panes float, use a replace hook that relabels a state-only slot. Give the pane a preferred width of 100px and a content measurement of 200px. The acceptance projection sees neither placement keys nor a floats predicate, so it offers the wrapper with 100px preferred width. Commit sees replace return state and builds the wrapper with 200px preferred width. An acceptance policy bounded at 150px admits a wrapper it would reject at its committed size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inconsistent floating ownership tests for projection and commit
- confidence: sure

## Removing a measurement host leaves other hosts' incoming previews stale
- where: src/tear.ts:103 (registerFloatHost)
- scenario: A destination host caches an incoming preview using a content measurement from a source host. Destroy that source host while keeping the source node and the destination preview alive. Host destruction clears the natural map and unregisters the provider without notifying the destination. A fresh projection would use another host's measurement or the preferred size, but the cached preview keeps the destroyed host's value until some unrelated invalidation.
- evidence: read
- severity: medium
- fix: src/container-host/host.ts
- size: function
- cause: host removal bypasses measurement invalidation
- confidence: sure

## A transfer can persist an out-of-date seed for its source strategy
- where: src/tear.ts:305 (floatNode), src/tear.ts:198 (prepareRelease)
- scenario: Extend the measurement-based release fixture in tear.test.ts to transfer a floating child into a second floating parent. Leave the old parent's strategy state unset and have a floatNode transaction.begin listener update a remaining source sibling's natural width from 100px to 200px via its host. Only a source measurement changes, so floatNode reuses the release prepared with the old seed. After departure it persists 100px instead of 200px in that strategy state. Dock already rechecks the source residents when preparing a release from an unpersisted state, and a transfer also needs to account for measurement changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cached release ignores changes to its source seed inputs
- confidence: sure

## A direct seam dispatch can commit only half a resize when a placement observer locks its peer
- where: src/test-utils/dispatch-strategy-affordance.ts:17 (dispatchStrategyAffordance)
- scenario: Use the harness's two-pane seam fixture with both panes unlocked when the dispatch starts, and have a synchronous node.placementChanged listener lock the right pane when the left pane is resized. Both patches pass the preflight, then the write to the right pane throws LockedError and leaves the left pane resized. The hosted path admits both writes together, so a lock added after the first write applies to the next gesture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rechecking resize permissions after an earlier patch emits events
- confidence: sure

## The packing contract misses a placement-order change with rotation disabled
- where: src/test-utils/pack-contract.ts:373 (describePackContract)
- scenario: A packer preserves input order with rotate omitted but builds its map in packing order only when rotate is explicitly false, with identical rectangles for all IDs. The assertion compares Maps using toEqual, which ignores their iteration order, so the false branch passes despite violating the packers' input-order result contract. The other equivalent-option checks use expectSameLayout to verify key order explicitly.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unordered map equality for an ordered result
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 12 findings, files read: 5 -->
