## A sandboxed browser can fail to import core when the localStorage getter throws
- where: src/trace.ts:107 (readInitialConfig)
- scenario: Load windease in a sandboxed iframe with an opaque origin and no WINDEASE_TRACE override. Reading globalThis.localStorage throws a SecurityError before the try block, aborting module initialization. Storage denial should leave tracing disabled and core usable. The storage access also belongs outside the headless core.
- evidence: read
- severity: medium
- fix: src/trace.ts and the browser adapter entry point
- size: design
- cause: browser storage lookup outside the exception guard and inside core initialization
- confidence: sure

## Workspace seams can dispatch to a different pair when root IDs contain hyphens
- where: src/workspace.ts:79 (seamId), src/workspace.ts:324 (dispatchWorkspaceSeam)
- scenario: A workspace has seams between roots a-b and c and between roots a and b-c. Both handles have ID workspace-seam-a-b-c. Dragging the second dispatches to the first seam, changing the wrong root instead of the one beside the handle.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: ambiguous delimiter in the compound ID
- confidence: sure

## A workspace seam can write a negative extent when its neighbor's minimum exceeds the available space
- where: src/workspace.ts:151 (resolveSeam), src/workspace.ts:337 (dispatchWorkspaceSeam)
- scenario: In a 200px-wide workspace, CSS measures two 100px roots and the before root has a 240px minSize hint. With sizes set to after, any drag clamps the before extent to 240 and writes -40 as the after root's width. The workspace subsequently ignores its own stored size and the handle cannot resize. In an overconstrained viewport the seam should keep extents nonnegative and conserve the measured total.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: minimum seam position can exceed the conserved extent
- confidence: sure

## A padded fit frame changes scale between initial measurement and observer delivery
- where: src/view-dom.ts:53 (observeFit)
- scenario: Fit a 400×200 viewport into a frame with 400×200 content and 20px padding on every side. The initial clientWidth/clientHeight report yields scale 1.1, then the first ResizeObserver delivery yields scale 1 even though the frame never resized. The view should use the same box for both measurements.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: function
- cause: initial padding-box measurement followed by content-box observations
- confidence: sure

## A dwell wake-up delays unrelated eligible updates beyond their notify window
- where: src/throttle.ts:474 (schedule), src/throttle.ts:690 (scheduleRecheck)
- scenario: With notifyMs 10 and lifecycle dwell 500, hide A at time 0. The time-10 flush holds A and schedules its recheck for time 500. At time 20, update B's metadata or register a root. The new eligible entry inherits that timer and stays unpublished until time 500 instead of publishing at time 30.
- evidence: read
- severity: medium
- fix: src/throttle.ts
- size: design
- cause: scheduler uses one pending flag for both notify windows and dwell deadlines
- confidence: sure

## Published root IDs can name roots that are missing from the published map
- where: src/throttle.ts:605 (flush), src/throttle.ts:628 (flush)
- scenario: With stagger batch 1, register roots A and B before the first flush. The first wave publishes only A but copies both IDs from truth before notifying. A subscriber iterating store.rootIds encounters B with no corresponding store.getNode(B) until the next wave.
- evidence: read
- severity: medium
- fix: src/throttle.ts
- size: design
- cause: globals publish wholesale while related node records publish in waves
- confidence: sure

## Published focusedId changes while the focus transition is still dwelling
- where: src/throttle.ts:628 (flush)
- scenario: Focus B with focus dwell configured, and update an unrelated node's metadata before the next flush. The metadata publishes and wakes subscribers. They see focusedId B while B's published focus machine still reports blurred and the old focused node can still report focused. A focus indicator using focusedId moves before the dwell gate opens.
- evidence: read
- severity: medium
- fix: src/throttle.ts
- size: design
- cause: focus pointer bypasses the dwell of its related records
- confidence: sure

## A cancelled microtask can consume the next publish window
- where: src/throttle.ts:478 (schedule), src/throttle.ts:569 (runFlush)
- scenario: With microtask scheduling, change a node, call flushNow, queue a microtask to inspect the published node, then change it again within the same stack. The original callback sees scheduled set by the second mutation and publishes its value before the inspecting microtask. The new change's callback was queued after the inspection and should publish afterward.
- evidence: read
- severity: low
- fix: src/throttle.ts
- size: function
- cause: pending callbacks share a boolean with no schedule identity
- confidence: sure

## A published listener can cause a later entry in the same wave to skip its dwell
- where: src/throttle.ts:609 (flush)
- scenario: Queue eligible metadata edits for A and B in that order, with lifecycle dwell enabled. In A's throttle.published handler call hideNode(B). B's dirty entry now has a future dwell deadline, but the outer wave still publishes B hidden immediately based on the eligibility it computed before that handler ran.
- evidence: read
- severity: medium
- fix: src/throttle.ts
- size: function
- cause: eligibility snapshot is not revalidated after synchronous listeners
- confidence: sure

## A nested publish can make an outer drain consume a replacement pending episode
- where: src/throttle.ts:546 (reset), src/throttle.ts:609 (flush)
- scenario: While stagger is publishing eligible A and B in one wave, A's throttle.published listener calls flushNow to drain B, then hides B with a positive lifecycle dwell. The outer wave looks up B again by ID and publishes the new hide immediately. An outer reset drain has the same ID reuse problem after a nested drain.
- evidence: read
- severity: medium
- fix: src/throttle.ts
- size: function
- cause: a snapshot of IDs cannot distinguish old episodes from replacement entries
- confidence: sure

## A listener can publish stagger-deferred nodes before the configured wave interval
- where: src/throttle.ts:640 (flush), src/throttle.ts:668 (scheduleNextWave)
- scenario: Configure stagger batch 1 and ms 40 with microtask notification. Queue changes to A and B. On A's throttle.published event, update A's metadata. That update queues a microtask, so scheduleNextWave leaves it in place. B publishes in the same event-loop turn instead of waiting 40ms for the next wave.
- evidence: read
- severity: medium
- fix: src/throttle.ts
- size: function
- cause: listener-scheduled flush overrides the stagger interval
- confidence: sure

## Stagger publishes same-tick changes in mutation order instead of registration order
- where: src/throttle.ts:588 (flush)
- scenario: Register A then B, publish both, and use batch 1 with a clock that reports the same timestamp for two subsequent writes. Write to B then A. B publishes first because the sort returns zero and retains dirty insertion order. The throttle design specifies registration order for tied timestamps.
- evidence: read
- severity: low
- fix: src/throttle.ts
- size: function
- cause: tie break uses dirty-map order
- confidence: sure

## A stale workspace handle can throw after its root is unregistered
- where: src/workspace.ts:125 (resolveSeam), src/workspace.ts:340 (dispatchWorkspaceSeam)
- scenario: Unregister the sized root while a workspace gesture is active and before the throttled render or the next measurement removes its old rect. Dispatch reads truth, but the absent root passes both the hidden and lock checks. A drag with the old ID and rect reaches setHints and throws NodeNotFoundError. The stale gesture should be ignored.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: seam resolution validates boxes without validating live endpoints
- confidence: sure

## Locking a workspace seam can change the size the seam was holding
- where: src/workspace.ts:131 (resolveSeam), src/workspace.ts:303 (arrangeWorkspace)
- scenario: The sidebar has a saved width of 300px, and the workspace has shrunk so the neighbor's minimum leaves only 200px for it. Arrangement reports 200px until either root is resize-locked. The lock makes geometry resolution return undefined, so arrangement reverts to the raw 300px and can crowd the neighbor below its floor. Locking the handle should preserve the arranged size.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: the same geometry guard controls interaction and size clamping
- confidence: sure

## The deprecated zone trace category does not act as an alias
- where: src/trace.ts:21 (TRACE_CATEGORIES), src/trace.ts:74 (trace)
- scenario: Enable the deprecated zone category from an existing debug setup and trigger a trace emitted under container. The log is discarded because only the literal zone key was enabled. Selecting container likewise leaves existing zone traces disabled, including the device pixel ratio diagnostic.
- evidence: read
- severity: low
- fix: src/trace.ts
- size: function
- cause: alias and canonical category have independent enablement
- confidence: sure

## Fractional layout widths distort the reported scale even without a transform
- where: src/view-dom.ts:15 (elementScale)
- scenario: A responsive element laid out at 100.5 CSS pixels reports an integer offsetWidth and a fractional bounding-rect width. With no transform, elementScale still reports a non-unit scale, and layoutPointIn turns a 100.5px pointer offset at the far edge into the rounded width. Fractional-width affordances and workspace measurements inherit that conversion error.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: function
- cause: fractional visual extent is divided by a rounded layout extent
- confidence: sure

## A stagger wave can publish a child without its matching parent order
- where: src/throttle.ts:605 (flush)
- scenario: Publish a container, then register a child in a store with stagger batch 1. Registration marks the child dirty before the parent. The next notification exposes the child and its parentId while the published parent still lacks it in childOrder. Lookup by ID sees the child while lookup through its parent misses it until the next wave.
- evidence: read
- severity: medium
- fix: src/throttle.ts, src/store.ts
- size: design
- cause: node-based stagger breaks publication of a structural change across records
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/throttle.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 17 findings, files read: 7 -->
