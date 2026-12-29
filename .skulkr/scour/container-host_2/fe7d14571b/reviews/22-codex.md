## Grid span drags leave the caller's resize write set empty
- where: src/container-host/placement.ts:239 (applyPlacements)
- scenario: Drag a grid tile's span handle far enough to add a column. The grid returns a `span` patch and the store grows the tile, but neither the direct-write branch nor the controlled-placement branch adds it to `written`. The React affordance handler therefore treats the step as having made no resize, even though the drag log records it as one.
- evidence: read
- severity: medium
- size: function
- cause: inconsistent set of resize keys
- confidence: sure

## A locked fill proposal throws instead of refusing the gesture
- where: src/container-host/placement.ts:176 (applyPlacements)
- scenario: A strategy provides a divider or click affordance that transfers a strip's fill role and returns `{ fill: true }` for a resize-locked sibling outside the affordance's direct `affects` set. The proposal gate misses `fill` and calls the store's validator without force, so the event throws `LockedError` instead of refusing the whole proposal as it would for a `size`, `share`, or `span` patch.
- evidence: read
- severity: low
- size: function
- cause: host and store disagree on resize keys
- confidence: sure

## A measurement refreshed during a delayed move survives the child's departure
- where: src/container-host/wire.ts:97 (removeBinding)
- scenario: A headless host uses `setNaturalSize` while drawing a child. With `throttle: { notifyMs: 32 }`, move that child to another parent and report a changed measurement while the published tree still draws it in the source. At publication the source has no DOM release callback, and its measurement is a different object from the size captured at the move. Cleanup skips it. The source retains data for a departing child and can reuse that stale size if the child returns before it is measured again.
- evidence: read
- severity: medium
- size: function
- cause: measurement value identity used as binding identity
- confidence: sure

## An outer layout misses descendant hint changes used by a custom limits hook
- where: src/container-host/wire.ts:210 (wire)
- scenario: Put a custom container inside a strip and have its `limits` hook use the preferred widths of its visible children to return a width floor. After the outer host caches its layout, raise a grandchild's `preferredSize.w` with `setHints`. The adapter passes that field to `limits` on a fresh layout, but the outer host drops the hints event because `preferredSize` is absent from its carried-key list. The subscription backstop also sees the same outer container and direct children, so the old floor stays in use until an unrelated invalidation.
- evidence: read
- severity: medium
- size: function
- cause: incomplete nested layout dependency keys
- confidence: sure

## Flowed page navigation drops the pointer used to lay out the pages
- where: src/container-host/strategy-calls.ts:429 (command)
- scenario: Wrap a pointer-aware strategy in a flowed pager. For example, let it reserve half the row for hover details and withhold overflow while the pointer is over the row. Two panes that fit on one page without the pointer now occupy two pages, and the pager draws the second page button. A headless shortcut using `host.command({ type: 'next' })` while the pointer is there still clamps to the first page. The pager's command repaginates without a pointer, while its layout paginates with the host's pointer.
- evidence: read
- severity: low
- fix: src/layout-types.ts, src/layout/page/strategy.ts
- size: design
- cause: command context drops the layout pointer
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/preview.bench.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 5 findings, files read: 6 -->
