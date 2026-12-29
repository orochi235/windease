## A cached drop trial can retain a landing computed for the previous pointer
- where: src/container-host/strategy-calls.ts:546 (land)
- scenario: Attach a strategy whose typed land hook stores a left or right lane based on context.pointer, with layout drawing the arriving pane in that lane. Move the host pointer across the lane boundary while a hand-set preview keeps the same insert index and the store stays unchanged. The hook receives the new pointer on the live move, but the cached trial has no check for that pointer input, so the preview keeps the prior lane.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: line
- cause: untracked landing pointer input
- confidence: sure

## A drop trial can reuse stale geometry when detaching a snapped floating pane
- where: src/container-host/strategy-calls.ts:553 (departureLayout)
- scenario: In a floating container with snapToPanes, snap one child to a tiled pane and start dragging the tiled pane to another container. With the drop plan still holding, resize the source host so its inner layout moves the tiled pane without a store write. A destination acceptPolicy that reads the detached origin from the source container's trial state can keep answering from the old viewport. A fresh trial would recompute the origin against the resized source. Natural measurements in the departure row also bypass trial input tracking.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: departure geometry bypasses trial input tracking
- confidence: likely

## The host can return its old container layout during the container's publication event
- where: src/container-host/wire.ts:190 (wire)
- scenario: With throttling enabled, change a grid container's column count, then read host.layout() while publication is held so it caches the old columns again. A throttle.published listener for the grid's own ID reads host.layout() after the store publishes the new config. The publication handler checks children and descendants but skips the host itself, so the listener still gets the old columns until the publisher's catch-all subscription runs.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: line
- cause: missing self-publication invalidation
- confidence: sure

## An outer layout retains a nested host's filtered limits after that host is destroyed
- where: src/container-host/wire.ts:58 (wire)
- scenario: Give a nested strip two visible panes, with the wider one excluded by the only attached inner host's includeChild filter. Read the outer host's layout, then destroy the inner host while keeping both panes in the store. With no collapse policy, the outer host receives no nested invalidation when the last host goes away, and keeps using the smaller limit instead of projecting both children as it did before the filtered host attached.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: line
- cause: last nested host removal skips limit notification
- confidence: sure

## A departure hook can put the outgoing strategy's state back after changing strategies
- where: src/container-host/strategy-calls.ts:572 (depart)
- scenario: A custom depart hook captures the store, calls setStrategy on its container when the last child leaves, and returns its old strategy's state with the child's entry removed. setStrategy clears the outgoing state, then depart force-writes the returned state into the new strategy's container. The new strategy initializes against the outgoing strategy's state shape instead of its own initial state.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: departure result lacks an installation check
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/preview.bench.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 5 findings, files read: 6 -->
