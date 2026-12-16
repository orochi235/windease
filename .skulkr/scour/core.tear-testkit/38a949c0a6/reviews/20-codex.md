## A resize made during tear transit is erased and docking restores the older size
- where: src/tear.ts:330 (floatNode)
- scenario: Start a sized tear of a tab with a fixed placement size. In a synchronous releasing listener, call patchPlacement to set a new fixed size. If destination state stays unchanged, floatNode applies the pre-transit patch, which clears the new size and retains the old size in the restoration record. Docking the pane then restores the old fixed size. The tear should account for the latest fixed size before clearing it so docking restores the listener's resize.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: arrival replanning only checks destination state
- confidence: sure

## A tear into a pager can land on a page that is no longer selected
- where: src/tear.ts:330 (floatNode)
- scenario: Float a tab into pageStrategy(desktopStrategy()) with three configured pages, page 2 selected, and no existing residents. In a releasing listener reduce the configured page count to one. The pager's float hook should clamp the arrival to page 0 using the new settings, but the stale plan assigns page 2. The arriving child itself then keeps page 2 in the layout's page count.
- evidence: read
- severity: low
- fix: src/tear.ts
- size: function
- cause: arrival replanning ignores destination config and residents
- confidence: sure

## Wrap acceptance can omit the size the committed wrapper receives
- where: src/tear.ts:565 (floatWrapProjection)
- scenario: A custom strategy keeps float positions in state, declares no placement keys, and implements replace to transfer a slot to the wrapper. It omits the optional floats predicate, which the FloatHook contract says means every child floats. Stack onto a measured content-sized pane. Acceptance projects the wrapper without the measured preferred size, while prepareFloatWrap calls replace and commits a wrapper with that size. A size-based canAccept can therefore answer differently for the projected and committed wrapper.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: projection treats an omitted floats predicate as false
- confidence: sure

## Stack hover can run a full strategy layout on every pointer move
- where: src/tear.ts:575 (floatWrapProjection)
- scenario: Use a hosted custom float strategy with release and place, as exercised by the indexed-slot replacement test in src/tear.test.ts, whose layout sorts its residents. Hover a stack or split over a float without natural or preferred dimensions. The acceptance projection calls layout to find its rectangle on each pointer move, so a strategy using sorting exceeds the O(items) acceptance budget.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/dnd/DragEngine/accept/prospective.ts
- size: design
- cause: hover recomputes the entire destination layout
- confidence: sure

## Clearing a container's state during wrapper registration can resurrect old float slots
- where: src/tear.ts:683 (prepareFloatWrap)
- scenario: Use floatingStrategy and float two tabs. In a node.registered listener for the stack wrapper, call setContainerState(parentId, undefined) to reset the positions. The wrapper replacement takes the pre-reset state as its fallback and writes it back with the wrapped slot renamed. The other tab gets its old position back even though the reset cleared it.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: a reset state falls back to the pre-registration state
- confidence: sure

## A throwing packer can corrupt the shared container fixture for later tests
- where: src/test-utils/pack-contract.ts:104 (describePackContract)
- scenario: Run the contract against a custom layout that mutates the input container while trying to normalize geometry, then throws. The repeated pack calls clone items but share the container, so other cases in the same suite now read the damaged fixture and may fail independently of their own inputs. The harness should isolate the geometry as well as the items.
- evidence: read
- severity: low
- fix: src/test-utils/pack-contract.ts
- size: line
- cause: only item fixtures are cloned
- confidence: sure

## Docking can persist a stale content measurement in the source's first strategy state
- where: src/tear.ts:836 (prepareDock)
- scenario: Use the measurement-seeded custom strategy from src/tear.test.ts with a content-sized sibling measured at 60 px. In the dockNode transaction.begin listener update that sibling's ContainerHost measurement to 200 px. No store node record changes, so recheck keeps the first release plan and persists 60 px when the release should seed from 200 px.
- evidence: read
- severity: low
- fix: src/tear.ts
- size: function
- cause: the release cache compares node records without comparing host measurements
- confidence: sure

## A float transfer can persist a source release seeded from stale siblings
- where: src/tear.ts:305 (floatNode)
- scenario: Transfer a pane between floating containers with FloatInput.from set to the measurement-seeded release strategy in src/tear.test.ts. Neither container has persisted state. In transaction.begin patch a remaining source sibling's x from 100 to 200, as in the existing dock regression. The plan checks destination residents and the source parent record, so it reuses the release seeded before that sibling patch and persists 100. Docking already checks the source resident records in this sequence.
- evidence: read
- severity: low
- fix: src/tear.ts
- size: function
- cause: the float plan cache omits source residents used to seed release
- confidence: sure

## Direct affordance tests observe intermediate placement patches the host never publishes
- where: src/test-utils/dispatch-strategy-affordance.ts:17 (dispatchStrategyAffordance)
- scenario: A custom affordance returns a size patch and a separate position patch for the same pane in one dispatch. The test helper emits two placement changes, exposing the intermediate size with the old position to observers. ContainerHost merges proposals by pane and emits a single placement change. The fixture driver can therefore exercise observer behavior that the corresponding hosted gesture cannot produce.
- evidence: read
- severity: low
- fix: src/test-utils/dispatch-strategy-affordance.ts
- size: function
- cause: proposals are applied individually instead of being merged by node
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 9 findings, files read: 5 -->
