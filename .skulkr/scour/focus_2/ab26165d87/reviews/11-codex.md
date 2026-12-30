## An older installation's headless draw can be retired a second time
- where: src/focus/strategy-visibility.ts:425 (retiredLayout)
- scenario: Draw a headless stack through a caller-supplied strategy under id A, switch A to B, then switch back to A and away again without drawing A a second time. The second installation of A uses the store's registered strategy because its old draw is no longer current. The announcement's strategy-change observer nevertheless takes the first installation's draw as the retiring layout and uses its strategy, viewport and filter when counting the old reachable peers.
- evidence: read
- severity: low
- fix: src/store/container.ts, src/focus/announcer.ts
- size: function
- cause: retired notes are matched by strategy id without installation identity
- confidence: sure

## Visibility trials that read two attached views validate the first view against the newest one
- where: src/focus/strategy-visibility.ts:362 (recordLayoutSource)
- scenario: Attach two ContainerHosts to one container, then preview a removal whose focus successor is decided by that container's showing table. Showing reads the hosts oldest first. The first read registers the only source check for the container, and the check compares the older host with focusHost, which returns the newer one. The unchanged trial is therefore stale on every reuse attempt while both views stay attached.
- evidence: read
- severity: medium
- size: function
- cause: a per-container dependency conflates a particular drawing host with the default host
- confidence: sure

## Cached trials can keep a focus successor after its host viewport changes
- where: src/focus/strategy-visibility.ts:366 (recordLayoutSource)
- scenario: A drop destination's land hook hides the currently focused pane in another container. Its sibling B and the fallback C are eligible at the first viewport, so the trial focuses B. Resize B's attached container so B is too small to enter, without writing to the store, and repeat the same drop plan. The trial's showing read used the old viewport, but its source check accepts the same host object after the resize. The preview can still return B where fresh succession would pick C.
- evidence: read
- severity: medium
- size: function
- cause: attached visibility dependencies compare host identity without layout inputs
- confidence: likely

## An undated collapsed box can veto a newly opened branch
- where: src/focus/revealed.ts:131 (undrawnGeometry)
- scenario: A canvas host supplies geometry but has no recorded layout for a parent under a custom strategy. Geometry says its empty child container is collapsed and supplies its small box. In one synchronous burst switch the parent to a registered strip and move the focused pane into the empty container, so the strip now shows it open. The old tree returns unknown, and the reveal check only asks whether geometry marked the branch unplaced. A placed collapsed box therefore still counts as current in the move announcement and can suppress the announcement before the canvas redraws.
- evidence: read
- severity: low
- size: line
- cause: unknown prior showing checks stale non-placement but ignores stale collapse
- confidence: likely

## Files read

src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 4 findings, files read: 4 -->
