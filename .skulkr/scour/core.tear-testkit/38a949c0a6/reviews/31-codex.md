## A promoted child inherits its floating group’s pre-tear fixed size
- where: src/tear.ts:628 (prepareFloatSlot)
- scenario: Float an auto-unsplitting group with a fixed width of 140px, supplying a tear size. Close one of its two children so the other takes its floating slot, then dock that survivor into a stack. The float record updates `prior` to the survivor’s own preferred size but retains the outgoing group’s `priorPlacementSize`. Docking gives the survivor the group’s old 140px fixed width, even if the survivor had no fixed width before promotion.
- evidence: read
- severity: medium
- size: function
- cause: partial rebasing of inherited float metadata
- confidence: sure

## Float placement combines the selected host’s viewport with another host’s measurements
- where: src/tear.ts:375 (projectFloatDestination)
- scenario: Mount two ContainerHosts for the same destination, with only the first host having a viewport. Give each a different measurement for the same content-sized sibling. A custom float hook that places new children immediately after the measured sibling gets the first host’s viewport and filter but the second host’s measurement, because `naturalSizeFromHosts` searches the hosts in reverse registration order. The pane lands at a different coordinate than the selected host’s layout implies.
- evidence: read
- severity: low
- size: line
- cause: measurements resolved independently of the selected host
- confidence: sure

## Float placement sees an uncollapsed resident that will be empty after the move
- where: src/tear.ts:383 (projectFloatDestination)
- scenario: A floating destination has a resident group with no auto-prune. The group contains an auto-pruning stack with one tab. Configure a collapse policy for the resident group and a float hook that uses the resident’s collapse extent to place arrivals. Tear the stack’s sole tab into the destination. Both placement passes see the resident group as occupied because its stack is still present in the truth tree until settling. The row projects removals for the sibling list but drops those removals when resolving collapse. The saved position uses the occupied extent even though the committed layout collapses the group.
- evidence: read
- severity: medium
- size: function
- cause: departure projection omitted from collapse lookup
- confidence: sure

## An explicitly supplied drag is dropped from the incoming pane’s collapse query
- where: src/tear.ts:411 (evaluateFloatPlacement)
- scenario: Use the headless DragEngine to tear an empty container tab, with a collapse policy that selects its extent based on whether a drag is active. A float hook reading `incoming.collapse` receives the idle extent because this projection takes drag only from a mounted destination host. The residents passed to the same hook use the drag supplied by the engine in `FloatInput.drag`.
- evidence: read
- severity: low
- size: line
- cause: missing drag override in incoming layout context
- confidence: sure

## A formerly headless float strategy can override a mounted tiling strategy during wrapping
- where: src/tear.ts:154 (floatContext)
- scenario: Float a child into a headless container with an app-defined strategy ID. Then mount a host whose registry resolves that same ID to a tiling strategy, such as after switching renderers. Stack the child with a sibling. The float host scan skips the mounted tiling strategy, and the cached headless hook still passes the installation check because the store strategy ID was never changed. Slot replacement uses the old float hook for sizing and cleanup in a container currently drawn by the tiling strategy.
- evidence: read
- severity: low
- size: function
- cause: cached hook fallback ignores an authoritative mounted strategy
- confidence: sure

## A headless desktop loses its implicit window position when stacking
- where: src/tear.ts:157 (floatContext)
- scenario: Draw several visible windows with `runStrategyForContainer` on a headless desktop with cascade enabled. Stack two of them, targeting a window with no explicit x/y whose cascade origin changes when the other window is removed. The layout runner has already registered the strategy and viewport for this parent, but `floatContext` reads only mounted hosts or a previous `floatNode` call. Slot replacement consequently skips the implicit-position hold and the new stack moves with the reshuffled cascade.
- evidence: read
- severity: medium
- size: function
- cause: headless layout context omitted from float resolution
- confidence: sure

## Files read

src/tear.ts

<!-- done: 6 findings, files read: 1 -->
