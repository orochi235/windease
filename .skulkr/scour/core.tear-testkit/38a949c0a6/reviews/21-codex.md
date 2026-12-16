## Concurrent tests capture each other's traces
- where: src/test-utils/capture-trace.ts:35 (refreshCapture)
- scenario: Two Vitest concurrent tests each call captureTrace('store') and await asynchronous work. When the first resumes and emits a store trace while the second capture is active, its capture misses the line and the second test receives it. Each test's assertions should see its own trace output.
- evidence: read
- severity: medium
- size: design
- cause: One module-wide capture stack for overlapping test contexts
- confidence: sure

## A packing candidate can mutate the container fixture used by later cases
- where: src/test-utils/pack-contract.ts:104 (describePackContract)
- scenario: A candidate normalizes the mutable container argument in place, for example subtracting its horizontal gap from container.w. The width assertions compare against that mutated input, and every later case using the shared container starts with the reduced width. The cases should each exercise the declared 400-pixel container independently.
- evidence: read
- severity: low
- size: line
- cause: Only the items argument is cloned
- confidence: sure

## A placement observer can make direct affordance dispatch leave half a resize applied
- where: src/test-utils/dispatch-strategy-affordance.ts:17 (dispatchStrategyAffordance)
- scenario: Drive a two-pane seam with a real Store. Both size patches pass preflight. A node.placementChanged listener on the first pane locks the second pane's resize axis. The helper's second patch throws, leaving the first size committed. ContainerHost freezes the admitted resize decision and completes both writes in this sequence.
- evidence: read
- severity: low
- size: function
- cause: The write loop rechecks locks after preflight and after its first mutation
- confidence: sure

## Imperative float placement misses measurements already held by the destination host
- where: src/tear.ts:263 (floatNode), src/tear.ts:394 (floatPlacementFor)
- scenario: A host reports a content-sized resident's width using setNaturalSize. A custom float strategy seeds its state from that width to choose where to put a new pane. The documented floatNode call with just at sees the resident without natural size and seeds from the fallback. A host layout and a drag tear with the same resident can seed from the measured width.
- evidence: read
- severity: medium
- size: function
- cause: The float projection always supplies a seed that bypasses the host measurement fallback
- confidence: sure

## Float hooks receive raw configs that layout replaces with defaults
- where: src/tear.ts:407 (evaluateFloatPlacement)
- scenario: A Store caller replaces a container's config with an array or a scalar through updateContainerConfig, which takes unknown. ContainerHost normalizes that value to an empty options record. Float placement and its initialState receive the scalar or array, so a custom strategy that checks for the default options record can place differently or reject the float.
- evidence: read
- severity: low
- size: function
- cause: Raw config casts bypass strategyOptions in float, release, and wrapper planning
- confidence: sure

## A float can overwrite a destination state edit made by its own observers
- where: src/tear.ts:365 (floatNode)
- scenario: Float a second window into floatingStrategy. A node.placementChanged or node.hintsChanged listener saves a new position for the first window on the same parent. The float's final setContainerState writes a snapshot that predates the listener, reverting that position. Both windows' position updates should survive.
- evidence: read
- severity: medium
- size: function
- cause: The state freshness check runs before the metadata writes that emit synchronous events
- confidence: sure

## A float applies a stale placement plan after destination configuration changes in transit
- where: src/tear.ts:331 (floatNode)
- scenario: Begin floating into pageStrategy(desktopStrategy()) with an assigned pager whose bar is at the top. A releasing observer switches barSide to bottom. Container state and strategy installation remain the same, so the desktop y coordinate still subtracts the old top bar's height. The new layout uses that offset with the bottom bar and places the window above its drop point.
- evidence: read
- severity: medium
- size: function
- cause: Arrival replanning only compares persisted state
- confidence: sure

## A float clears a fixed size written while its pane is in transit
- where: src/tear.ts:353 (floatNode)
- scenario: Float a pane with placement.size into a desktop using a supplied tear size. Its releasing observer changes the fixed size from 240×160 to 320×200. With destination state unchanged, the precomputed patch clears that live size and saves 240×160 for a later dock. The later size edit is lost even after docking.
- evidence: read
- severity: medium
- size: function
- cause: The arrival patch and size record use the pre-transit placement
- confidence: sure

## Docking leaves a float position behind when the source container ID is empty
- where: src/tear.ts:188 (prepareRelease)
- scenario: Create a floating container with asNodeId('') in a headless Store, float a pane into it, then dock the pane with that floating strategy as from. The pane moves and its metadata is cleared, but the old parent's state retains its position because the empty ID is treated as absent.
- evidence: read
- severity: low
- size: line
- cause: Truthiness check on a string ID
- confidence: sure

## The nearest floating ancestor is missed when its registered strategy key is empty
- where: src/tear.ts:157 (floatAncestor)
- scenario: Register a desktop strategy in the strategy map under the empty string, assign that key to the desktop containing a tear-enabled stack, and drag a tab onto the desktop. The lookup works for layout, but floatAncestor skips the key so the drag cannot tear into that desktop.
- evidence: read
- severity: low
- size: line
- cause: Truthiness check on a strategy key
- confidence: sure

## Wrapping a state-only float can copy a size the hover projection omitted
- where: src/tear.ts:568 (floatWrapProjection)
- scenario: A custom strategy floats every child, omits the optional floats predicate, and stores positions in state with no placement keys. Its replace hook relabels a pane's state entry. With a content-sized pane measured at 300×200 and a 120×80 preferred hint, the hover projection omits the measured outer size, while prepareFloatWrap uses it after replace returns state. A canAccept that inspects the wrapper's preferred size can decide on 120×80 when the operation would create a 300×200 wrapper.
- evidence: read
- severity: medium
- size: function
- cause: Hover treats an omitted optional predicate as false despite the FloatHook contract
- confidence: sure

## A desktop wrapper can disappear when one axis measured zero
- where: src/tear.ts:512 (wrapSize)
- scenario: A desktop pane at explicit x/y has preferred size 120×80 and a reported natural size of 0×80 while its content is empty. Desktop itemSize falls back to the preferred width and renders the pane. Stacking another pane onto it copies 0×80 as the wrapper's preferred size. Before the new wrapper has a measurement, desktop rejects its zero width and reports it unplaced.
- evidence: read
- severity: medium
- size: function
- cause: Wrapper sizing chooses the whole measured size without the desktop's per-axis fallback
- confidence: sure

## Fallback slot replacement passes the outgoing pane as a remaining occupant
- where: src/tear.ts:667 (prepareFloatWrap)
- scenario: A custom floating strategy without replace uses its place hook's items to choose an unoccupied slot, and the current pane is in slot one. Wrapping that pane releases slot one in state but still passes the outgoing pane in items. The hook sees slot one occupied and puts the new wrapper in another slot, even though it is meant to replace the pane in place.
- evidence: read
- severity: low
- size: function
- cause: The replacement hook gets the original resident list after releasing the incumbent
- confidence: sure

## A failed destination replan can leave the tab moved without its float metadata
- where: src/tear.ts:348 (floatNode)
- scenario: A custom floating strategy allocates a slot in place and throws when all slots are occupied. The preflight sees one free slot, then a transit observer reserves it by updating destination state. The arrival replan throws after both parent links have changed, and the catch only traces it. The tab leaves its stack even though the destination declined to place it.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/store/move/move-node.ts
- size: design
- cause: Fallible placement replanning runs after structural commitment
- confidence: sure

## Float hooks see an idle collapse decision during an active drag
- where: src/tear.ts:55 (projectFloatItems)
- scenario: Configure a collapse policy to open an empty resident container while a tab is being dragged, and use a custom float hook that puts the incoming tab beside that resident using its projected collapse extent. The destination host passes the current drag to its layout and renders the resident open. The tear projection and commit pass no drag to the policy and give the hook the collapsed extent, so the tab can land over the resident.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: Float item projection omits the drag input used by host layout
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 15 findings, files read: 5 -->
