## A move into a newly visible branch can go unannounced after a strategy switch
- where: src/focus/revealed.ts:88 (rearrangedIntoView)
- scenario: A custom canvas dock supplies no model visibility answer and its undated geometry reports child container B unplaced. In one transaction switch the dock to a stack with B active and move the focused editor from another root into B, before the canvas redraws. The current stack shows B, but the old custom layout produces an undefined shownChildren result, so the old isPlaced(B) answer silences the move into the now-visible branch. The old geometry should settle the old arrangement's unknown answer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: old projection discards the geometry that settled its unknown answer
- confidence: sure

## Detaching the sole child host can leave ancestor size limits stale
- where: src/focus/strategy-visibility.ts:165 (registerFocusStrategies)
- scenario: An outer ContainerHost lays out a nested group using the minimum width reported by its attached inner host's strategy. Destroy the inner host while the group and children remain registered, with a different strategy for the same ID in the outer host's registry and no natural measurements to clear. The last-host release drops the inner registry without notifying ancestors, so an immediate outer layout read reuses the old group width. The ancestor should recompute with the registry that now resolves the group.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: function
- cause: last-host removal skips ancestor limit invalidation along with occupancy invalidation
- confidence: sure

## Redrawing a headless child at a new viewport leaves the outer seam's resize lock stale
- where: src/focus/strategy-visibility.ts:269 (noteHeadlessStrategy)
- scenario: An outer horizontal strip contains a headless vertical strip with overflowMode unplaced and a resize-locked child. Draw the inner strip tall enough for that child and read the outer ContainerHost's layout so it caches the blocked seam. Redraw the inner strip shorter so that child becomes unplaced. The ancestor lock projection now allows the seam because resizing its width cannot bring the locked child back, but the redraw sends no invalidation and leaves the cached seam blocked. An attached inner host's setViewport already invalidates this dependency.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: headless viewport updates skip ancestor limit invalidation
- confidence: likely

## A recorded headless drag calls accepts with the wrong receiver
- where: src/focus/strategy-visibility.ts:264 (noteHeadlessStrategy)
- scenario: A headless drag adapter passes runStrategyForContainer a CollapseDrag whose accepts method checks an instance field holding the allowed targets. The initial layout calls it on the supplied adapter and opens an eligible empty drawer. A later keyboard navigation query follows the recorded drag, but calls the method on a new object with only ids and accepts, so the policy errors or the drawer stays shut.
- evidence: read
- severity: low
- fix:
- size: line
- cause: method copied without its receiver
- confidence: sure

## A throwing ancestor layout subscriber can strand a child host during construction
- where: src/focus/strategy-visibility.ts:158 (registerFocusStrategies)
- scenario: An already drawn outer host has a layout subscriber that reads layout and can throw, for example when its application strategy rejects a new child limit. Construct a ContainerHost for a nested group. Its registration inserts it into the focus host map, then ancestor invalidation runs the outer subscriber synchronously. If the subscriber throws, construction fails before the unregister callback can be owned by wire, leaving the failed child's registry installed and its host retained by the store.
- evidence: read
- severity: low
- fix: src/container-host/wire.ts
- size: function
- cause: notify after registration without exception cleanup
- confidence: sure

## Files read

src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 5 findings, files read: 4 -->
