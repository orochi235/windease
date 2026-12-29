## Nested limits hooks lose measured content sizes
- where: src/layout-node-adapter.ts:285 (derivedLimits)
- scenario: A custom nested strategy sets its minimum width from a content-sized child's measured width so its outer strip gives the group enough space. The nested host supplies a 240px measurement and the strategy's layout receives it, but its limits hook receives an item with no natural size. The outer strip can allocate less than 240px even though the measurement is available.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts, src/container-host/inputs.ts
- size: design
- cause: limits use a reduced item projection and ancestor layouts do not track nested measurements
- confidence: sure

## Attaching or removing a filtered nested host leaves its ancestor's size limits stale
- where: src/layout-node-adapter.ts:280 (derivedLimits)
- scenario: Compute a root strip's layout with a nested strip whose two visible children have 100px minimum widths. Then attach a ContainerHost for the nested strip with an includeChild filter that excludes one pane. The nested strip now needs only 100px, but the cached root still uses the 200px floor. Registering the nested host asks the root to recollapse, which does nothing without a collapse policy, and the attachment makes no store change to invalidate the root. Detaching the filter can leave the reverse stale result.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts, src/focus/strategy-visibility.ts
- size: design
- cause: ancestor cache has no dependency on nested host attachment
- confidence: sure

## A nested collapse change can leave derived limits stale throughout a drag
- where: src/layout-node-adapter.ts:286 (derivedLimits)
- scenario: An inner strip contains a pane with a 100px minimum and an empty container governed by collapse({ to: 0, dragTo: 120 }). When the empty container accepts a drag, the inner strip needs 220px before spacing. Setting the drag only compares collapse and resize-lock fields on the outer row. Neither field changes on the inner strip's item, so the outer layout keeps the resting minimum and can assign the inner strip too little width.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts
- size: function
- cause: drag invalidation omits derived size hints
- confidence: sure

## Nested limits ignore the intermediate container's strategy registry for unmounted descendants
- where: src/layout-node-adapter.ts:285 (derivedLimits)
- scenario: A root host and its nested group host have different registries. The nested group's registry defines a custom row used by a not-yet-mounted grandchild container. The group's layout can resolve that row and include its child panes' minimum widths. The root's recursion resolves the group through its attached host but passes the root registry on to the grandchild. The root can size the group below the floor its own host applies.
- evidence: read
- severity: medium
- size: function
- cause: recursive lookup retains the ancestor registry after resolving a nearer host
- confidence: sure

## Strip dispatch still refuses an explicit resize lock during lock suspension
- where: src/layout-node-adapter.ts:234 (itemIn)
- scenario: A host gives the first pane of a two-pane strip a resize lock. Inside store.withLocksSuspended, dispatch a positive resize delta on the seam after that pane. The host's lock checks allow the call, but itemIn still copies the pane's raw resize lock into the row and strip dispatch returns before writing the size. The same resize succeeds after clearing the lock, so the lock continues to constrain the authorized imperative call.
- evidence: read
- severity: medium
- size: function
- cause: layout items retain raw locks while store guards use effective locks
- confidence: sure

## Headless drop previews omit the supplied registry when deriving nested limits
- where: src/layout-node-adapter.ts:233 (itemIn)
- scenario: Render a headless drop preview with runStrategyForContainer and supply a registry for a nested group whose strategy provides limits. No host, headless layout note, store registry, or built-in defines that strategy ID. Preview layout uses the supplied registry to run strategies, but the outer row's item projection only takes its registry from an attached host. The nested group's child floors then disappear from the preview sizing.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts, src/run-strategy.ts
- size: function
- cause: preview strategy lookup is omitted from the item projection context
- confidence: sure

## Files read

src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 6 findings, files read: 8 -->
