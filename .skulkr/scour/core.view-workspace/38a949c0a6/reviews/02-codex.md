## Core trace initialization can abort a browser import when storage is denied
- where: src/trace.ts:107 (readInitialConfig)
- scenario: Import windease in a sandboxed iframe with an opaque origin and no WINDEASE_TRACE override. Reading the localStorage property itself throws before the try block, so the core import fails. The import should succeed with tracing off, and core should leave browser storage discovery to an adapter.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: browser storage probe outside exception guard in core
- confidence: sure

## Fit observation changes coordinate boxes after its first report
- where: src/view-dom.ts:53 (observeFit)
- scenario: Observe a 200px-wide content box with 20px padding on each side in width mode for a 200px viewport. The initial clientWidth reports 240 and scale 1.2, then the observer reports contentRect.width 200 and scale 1 without any resize. Initial and subsequent fits should use the same box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mixed padding-box and content-box measurement
- confidence: sure

## Distinct workspace seams can receive the same dispatch ID
- where: src/workspace.ts:79 (seamId)
- scenario: Declare seams for roots `left-top` and `right`, and for roots `left` and `top-right`. Both handles receive `workspace-seam-left-top-right`, so a drag of the second handle resolves the first seam and resizes the wrong root.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ambiguous concatenation of root IDs
- confidence: sure

## A dwell timer delays unrelated updates past the notify window
- where: src/throttle.ts:473 (Publisher.schedule)
- scenario: With lifecycle dwell of 300ms and notifyMs omitted, hide A and let the first microtask arm its dwell timer. Then change the title of B or register another root. The existing timer suppresses the new microtask, so B or the new root waits for A's timer instead of publishing on the normal notify schedule.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: one scheduling flag conflates dwell wakeups and notification requests
- confidence: sure

## Stagger publishes root IDs before their root records
- where: src/throttle.ts:628 (Publisher.flush)
- scenario: Register two roots in one task with stagger batch 1. The first wave installs one node but copies both truth root IDs and notifies subscribers. A subscriber enumerating published rootIds gets an ID for which getNode returns undefined until the next wave. Publish root membership alongside the records it references.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: global projection advances independently of node waves
- confidence: sure

## Published focus disagrees with the published focus machines during dwell
- where: src/throttle.ts:628 (Publisher.flush)
- scenario: With focus dwell enabled, flush a store with A focused, then focus B. The flush copies focusedId B while both records are still under dwell, so A's published machine is focused and B's is blurred. The published focus selector and machines should agree.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: focus pointer bypasses the records' dwell gates
- confidence: sure

## A publish listener can restart a later node's dwell and still have it published immediately
- where: src/throttle.ts:609 (Publisher.flush)
- scenario: Hide A and B together with lifecycle dwell. When their dwell expires, have A's throttle.published listener show B. This restarts B's dwell while B remains in the old eligible wave. The wave unconditionally publishes B's new visible state immediately and even marks it forced without a drain or starvation cap. B should wait for the restarted dwell.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: eligibility snapshot is reused after callbacks mutate entries
- confidence: sure

## A callback can make the next stagger wave run before its interval
- where: src/throttle.ts:669 (Publisher.scheduleNextWave)
- scenario: With stagger batch 1 and interval 100ms, make A and B dirty in one task and change C's title from A's throttle.published listener. The listener schedules an ordinary microtask while flush is running. The stagger rearm sees scheduled and returns, so B publishes in the next microtask instead of 100ms later.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: ordinary callback scheduling overrides stagger pacing
- confidence: sure

## Same-axis workspace seams can request fill and a fixed size for the same root
- where: src/workspace.ts:294 (arrangeWorkspace)
- scenario: Put A, B and C in a row and configure both seams to size middle root B. After setting B's width, hide A. The A–B seam marks B fill.w, but the B–C seam still sets B size.w. WorkspaceRoot applies both the fill marker and inline width, even though the fill contract says that axis's size is withheld.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: per-seam writes do not reconcile size with fill
- confidence: sure

## Workspace can write a negative size when a root's minimum exceeds the available extent
- where: src/workspace.ts:151 (resolveSeam)
- scenario: Use a horizontal seam with sizes after, a before root with minSize.w 400, and a host resized so the two measured widths total 300. A drag clamps the before extent to 400 and writes hints.size.w -100 for after. The next layout ignores that negative value. The infeasible bounds need handling before publishing or storing a size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: infeasible lower bound can exceed the full seam extent
- confidence: sure

## Workspace rendering leaks pending resize and hide locks from truth
- where: src/workspace.ts:108 (resizeLocked)
- scenario: Hide a workspace root under lifecycle dwell, set its resize lock while that record is pending, then rerender the workspace or call arrangeWorkspace again. The root still renders as published and visible, but its seam disappears immediately because resolveSeam reads the lock from truth. The same mismatch applies to buryFor when configuring a hide lock. Arrangement should read the published record consistently and dispatch should use truth.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared seam helpers bypass the caller's projection
- confidence: sure

## A deprecated trace category does not enable its stated replacement
- where: src/trace.ts:34 (configureTrace)
- scenario: Enable the documented container channel to debug container-related geometry. Root focus geometry and pixel ratio traces are still emitted as zone and are suppressed. The two names are described as aliases but are tested as independent Set entries.
- evidence: read
- severity: low
- fix:
- size: function
- cause: category alias has no runtime mapping
- confidence: sure

## Fractional CSS dimensions are mistaken for a scale transform
- where: src/view-dom.ts:13 (elementScale)
- scenario: A grid or flex box is 100.5px wide at identity scale. getBoundingClientRect returns 100.5 while offsetWidth rounds to 101, so pointer conversion treats it as scaled. Near a cell edge, layoutPointIn can place an unscaled pointer on the wrong side of the edge for useDropIntentTarget's cellAt.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fractional screen extent divided by integer layout extent
- confidence: sure

## Event names do not narrow the recorded payload type
- where: src/test-utils/record-events.ts:5 (RecordedEvent)
- scenario: Record node.moved and transaction.begin, then iterate the combined log to assert the sequence. Checking that entry.name is node.moved still leaves entry.payload typed as the union, so accessing payload.id fails to typecheck and the test has to cast or use a different API. The pair can be represented as a discriminated union.
- evidence: read
- severity: low
- fix:
- size: design
- cause: independent unions for correlated name and payload
- confidence: sure

## A stagger wave exposes a moved child between incompatible parent records
- where: src/throttle.ts:609 (Publisher.flush)
- scenario: Flush a tree with a child in A, then move it to B with stagger batch 1. The parent and child records reach the published map in separate waves. A subscriber can see A's childOrder without the child while the child's published parentId still names A, or a child naming B before B lists it. Publish the records that form one structural move together.
- evidence: read
- severity: medium
- fix: src/store.ts
- size: design
- cause: stagger batches split structural changes by node
- confidence: sure

## A cancelled flush microtask can run a newer flush ahead of the queue
- where: src/throttle.ts:569 (Publisher.runFlush)
- scenario: In a microtask-scheduled store, edit A, call flushNow, queue a user microtask, then edit B in the same task. The old flush microtask sees the scheduled flag for B and publishes B before the already queued user microtask. The newer flush should run at its own queue position.
- evidence: read
- severity: low
- fix:
- size: function
- cause: queued callbacks share a flag without a scheduling generation
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/throttle.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 16 findings, files read: 7 -->
