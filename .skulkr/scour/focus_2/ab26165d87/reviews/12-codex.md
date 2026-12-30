## A headless redraw can install inputs from a retired strategy under a new installation
- where: src/focus/strategy-visibility.ts:320 (noteHeadlessStrategy)
- scenario: On a throttled store, draw a container with strategy A. Within one transaction, set its strategy to B and back to A, then call runStrategyForContainer before commit. The helper draws from the old publication, which still has A and its old state. Its identity and string-id checks pass. The note captures the new truth installation token, so after commit, focus can use the caller-held state from the retired installation. For example, a caller-held page selection can still hide pages after changing the strategy cleared its state.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts, src/store/container.ts
- size: function
- cause: drawn inputs are stamped with the current truth installation
- confidence: sure

## A collapsed-width flow pane is omitted from the move announcement after layout opens it
- where: src/focus/revealed.ts:131 (undrawnGeometry)
- scenario: A measured destination renders in flow, and CSS gives its existing pane a zero-width box. Geometry reports that box and leaves isPlaced undefined. In one transaction switch the destination to strategy layout and move the focused editor after the existing pane. The measured strip now places both panes at usable widths. The historical flow answer for the existing pane is unknown, so intoView only checks isPlaced. Its old zero-width box is treated as current and the move announces position 1 of 1 instead of 2 of 2.
- evidence: read
- severity: medium
- size: function
- cause: the unknown-layout branch checks missing placement but overlooks a stale undersized box
- confidence: sure

## A cached drop check can keep using the previous viewport when it consults focus eligibility
- where: src/focus/strategy-visibility.ts:365 (recordLayoutSource)
- scenario: A drop target's acceptPolicy uses the public chooseSuccessor to keep another focusable pane available if the editor closes. That other container has one mounted grid host. Resize the host so the candidate goes from placed to unplaced, without changing the store, target registration or drop plan. Focus projection reads the host's viewport, but the trial's source check only compares host identity, so hover can keep the old acceptance after the candidate disappears. A fresh release check can then refuse the same drop.
- evidence: read
- severity: medium
- size: function
- cause: mounted layout inputs are omitted from trial dependencies
- confidence: likely

## Consulting focus eligibility across two views invalidates an otherwise unchanged drop trial
- where: src/focus/strategy-visibility.ts:362 (recordLayoutSource)
- scenario: Install two measured ContainerHosts for a grid and consult its showing state with chooseSuccessor inside an acceptPolicy. Visibility asks the hosts oldest first. The trial records the older host under the shared source key, drops the newer host's dependency, and immediately compares the older host against the newest one on cache lookup. Each repeat of the same hover reruns the trial and policy even if neither host nor the plan changed.
- evidence: read
- severity: low
- size: function
- cause: views share a dependency key whose validator assumes the newest host
- confidence: sure

## Files read

src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 4 findings, files read: 4 -->
