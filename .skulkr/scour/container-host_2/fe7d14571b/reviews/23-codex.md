## A custom affordance that changes fill throws under a resize lock
- where: src/container-host/placement.ts:176 (applyPlacements)
- scenario: A consumer supplies a strip affordance whose dispatch proposes `{ fill: true }` for the pane it makes fill the row, then locks that pane's resize axis. If the pane is an indirect target outside the handle's affects list, the proposal reaches applyPlacements. The store classifies fill as a resize write and throws LockedError at validation, while equivalent locked size, share and span proposals are quietly refused by the host.
- evidence: read
- severity: low
- size: function
- cause: host and store disagree on which placement keys resize a pane
- confidence: sure

## Span-changing affordances leave the resize write set empty
- where: src/container-host/placement.ts:239 (applyPlacements)
- scenario: A grid extension exposes a resize handle that returns a placement proposal changing the pane's span from one cell to two, without changing strategy state. The host patches the span and recognizes it in its resize log, but leaves the caller's written set empty. AffordanceHandle uses that set and the strategy-state return value to detect whether the step resized anything, so it treats the step as a no-op for overshoot and omits the pane from the captured resize writes. The same omission occurs when the span is handed to a placement owner.
- evidence: read
- severity: low
- size: function
- cause: resize write accounting omits span
- confidence: sure

## A landing hook that updates config loses its returned strategy state
- where: src/container-host/strategy-calls.ts:490 (land)
- scenario: A custom strategy's landing hook records the arriving pane as active with updateContainerConfig, as in src/layout/wrapper-forwarding.test.ts, and also returns new strategy state with the pane's initial placement. Move a pane into the mounted container. The config write replaces the config object, so the host's isCurrent check discards the returned state even though the same strategy is still installed. The active selection lands without the state that gives the pane its placement.
- evidence: read
- severity: medium
- size: function
- cause: config identity is treated as strategy installation identity after a hook allowed to write config
- confidence: sure

## A publication listener can read a layout cached against the previous published tree
- where: src/container-host/wire.ts:166 (wire)
- scenario: Use a throttled store with a visible child that is then hidden. Read host.layout() after the truth event while publication is held, caching the still-visible pane. When throttle.published fires, a listener that calls host.layout() still gets the cached pane even though store.published reports it hidden. The change handler only sets publishedChild and waits for store.subscribe, which runs after the publication event.
- evidence: read
- severity: low
- size: function
- cause: publication marks a flag without invalidating the cache before event delivery
- confidence: sure

## Atomic placement handoff runs ahead of placement observers during event delivery
- where: src/container-host/strategy-calls.ts:406 (dispatchAffordance)
- scenario: A store event listener dispatches an atomic desktop drag for an uncontrolled pane beside a locked implicit neighbor. A node.placementChanged listener establishes an owner on the moved pane after the write. The nested transaction commits immediately, but its placement events join the active delivery queue. Because c.transaction is already null, dispatchAffordance runs the handoff before those listeners establish the owner. The same drag dispatched outside a listener gives the new owner the committed placement.
- evidence: read
- severity: low
- size: line
- cause: handoff checks for an open transaction but ignores an active event delivery
- confidence: sure

## A nested custom size limit stays cached after a preferred-size change
- where: src/container-host/wire.ts:208 (wire)
- scenario: A nested custom strategy uses its typed LayoutItem hints to set its minimum width to the preferred width of its widest pane. After the outer strip has laid out, use store.setHints to change a grandchild's preferredSize.w from 120 to 240. The outer strip keeps the old floor until some unrelated invalidation, even though nestedLayoutDependency identifies the custom limits hook as a dependency. A fresh layout uses the new floor.
- evidence: read
- severity: low
- size: line
- cause: the hints invalidation allowlist is narrower than the hints passed to custom limits hooks
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/preview.bench.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 6 findings, files read: 6 -->
