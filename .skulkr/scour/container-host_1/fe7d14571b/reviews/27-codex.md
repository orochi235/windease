## Hand-set grid previews ignore a change in the flowed insertion anchor
- where: src/container-host/inputs.ts:107 (sameHandDrop)
- scenario: Set a hand preview with a grid cell returned by the grid's cell hook and then replace its `flowBefore` with another flowed pane, keeping the cursor and cell coordinates fixed. The host keeps the first preview and its insertion order because the comparison omits `flowBefore`. The new anchor should determine the order.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: omitted cell field in preview equality
- confidence: sure

## A split preview reports absolute edges as excess scroll extent
- where: src/container-host/outcome-preview.ts:365 (previewLayout)
- scenario: In a 500-by-300 host, preview a split whose flattened panes reach x=520. The host emits an overflow width of 520 and a height of at least 300 when the outer strategy reported no overflow. React adds those amounts to the viewport and makes a 1020-by-600 box. The right excess is 20 and there is no bottom excess if the panes fit vertically.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mixed absolute bounds and excess extents
- confidence: sure

## A max-content measurement can drop another pane's ancestry update
- where: src/container-host/dom.ts:32 (maxContentWidth)
- scenario: Reparent a measured pane and cause a second pane's intrinsic-size mutation in the same DOM update, with the second pane's MutationObserver delivered first. Measuring the second pane drains the first pane's pending child-list records. Its queued callback only remeasures, so it keeps watching its old ancestors. A later class change on its new ancestor can change its unwrapped width while leaving the constrained content box the same, and the cached natural width stays stale.
- evidence: read
- severity: low
- fix:
- size: function
- cause: drained mutations bypass ancestry refresh
- confidence: sure

## Reassigning a slot can leave a pane's intrinsic width measured against the old slot
- where: src/container-host/dom.ts:242 (observeNatural)
- scenario: Observe a light-DOM pane in max-content mode inside a shadow host. Rename its current slot so a different slot with different inherited font styling takes the pane's existing slot name. The observer watches current ancestors for class, style, and slot attributes, so the slot's name change does not refresh ancestry. If the pane keeps the same constrained box dimensions, its natural width remains stale and subsequent style changes on the new slot go unobserved.
- evidence: read
- severity: low
- fix:
- size: function
- cause: slot assignment changes are unobserved
- confidence: sure

## Drag updates miss collapse changes on a promoted pane rendered through its former group
- where: src/container-host/inputs.ts:155 (collapseKey)
- scenario: A host's includeChild predicate selects a direct group by ID. Preview moving one of two children out of that group so it auto-unsplits and its remaining child, an empty container, is promoted into the host's row. Preview layout applies the predicate to the former group and draws the survivor. Change only the CollapseDrag so the policy now expands the promoted container. The invalidation check applies the predicate to the survivor's own ID, excludes it from the key, and leaves the preview at its old size.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: preview rendering and collapse invalidation use different child filters
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 5 findings, files read: 6 -->
