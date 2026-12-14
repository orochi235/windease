## Browser tracing can break core imports when storage access is denied

- where: src/trace.ts:107 (readInitialConfig)
- scenario: An app imports the core in an iframe sandboxed without allow-same-origin. Reading the localStorage property itself throws SecurityError before the try block, and the entire core import fails. Core startup should work without accessing DOM storage.
- evidence: read
- severity: high
- fix: src/trace.ts, CLAUDE.md
- size: design
- cause: browser storage lookup during core module initialization
- confidence: sure

## A dwell wakeup delays unrelated updates beyond their notify window

- where: src/throttle.ts:473 (Publisher.schedule)
- scenario: Configure notifyMs: 10 and lifecycle dwell: 200. Hide A at t=0. The t=10 flush parks a timer for t=200. At t=20 set metadata on B, or unregister B. Its mark reuses the parked timer, so the update or removal publishes at t=200 instead of its own t=30 notify window despite having no dwell gate.
- evidence: read
- severity: medium
- size: design
- cause: dwell wakeups share a scheduling flag with notify windows
- confidence: sure

## Published focus points to a node whose published machine is still blurred

- where: src/throttle.ts:628 (Publisher.flush)
- scenario: Configure focus dwell: 150, flush two visible panels, then move focus from A to B. The initial flush copies focusedId=B while both node records remain held. A still reports focused and B reports blurred through getNode, while focusedId names B for the duration of the dwell.
- evidence: read
- severity: medium
- size: design
- cause: global focus publishes independently of its node records
- confidence: sure

## Stagger waves publish root IDs before the matching records

- where: src/throttle.ts:628 (Publisher.flush)
- scenario: With stagger batch: 1 and ms: 40, register two roots synchronously. The first wave publishes one record and both root IDs. Subscribers iterating rootIds can encounter an ID with no getNode result for a full wave interval. The same unconditional globals update can drop a root ID while its removed record is still published.
- evidence: read
- severity: medium
- size: design
- cause: root IDs are copied from truth ahead of staggered records
- confidence: sure

## A published-event handler can restart dwell on a node that still publishes in the same wave

- where: src/throttle.ts:609 (Publisher.flush)
- scenario: A and B are both due to publish after 100 ms of lifecycle dwell. In A's throttle.published handler, call showNode(B) to reverse B's pending hide. The handler restarts B's debounce, but B is already on the wave's list and publishes immediately with forced=true before either its new dwell or the starvation cap expires.
- evidence: read
- severity: medium
- size: function
- cause: wave eligibility is computed before reentrant event handlers
- confidence: sure

## An old flush can publish a new episode after a nested flush drains its original entry

- where: src/throttle.ts:609 (Publisher.flush)
- scenario: A and B are eligible in the same wave. A's throttle.published listener calls flushNow(), which drains B. After the nested call returns, the listener starts a fresh gated transition on B. The outer wave finds B by ID and immediately publishes the new episode, bypassing its dwell. A reset drain has the same ID-reuse issue if a listener drains and then re-dirties a later ID.
- evidence: read
- severity: medium
- size: function
- cause: wave and reset snapshots track IDs instead of pending episode identity
- confidence: sure

## Workspace seam IDs collide for ordinary hyphenated root names

- where: src/workspace.ts:79 (seamId)
- scenario: Declare seams between roots left and main-top, and between left-main and top, in two separate rows. Both handles get workspace-seam-left-main-top. Dragging the second handle dispatches to the first matching seam and resizes the wrong row.
- evidence: read
- severity: medium
- size: line
- cause: ambiguous concatenation of root IDs
- confidence: sure

## A workspace seam can dispatch to a root that has already been removed

- where: src/workspace.ts:132 (resolveSeam)
- scenario: Unregister a root during a seam drag before the host replaces its measured rects. The missing node passes isHidden and resizeLocked, so the old seam still resolves. If that was the sized root, the next drag move calls setHints on its missing ID and throws. The stale seam should be ignored.
- evidence: read
- severity: medium
- size: function
- cause: seam resolution treats missing nodes as visible
- confidence: sure

## A seam can hide the opposite root when only the growing root reaches its ceiling

- where: src/workspace.ts:174 (buryFor)
- scenario: Two 200 px roots share a horizontal seam with overshoot: 'hide'. The left has maxSize.w=220 and the right has minSize.w=80. Drag right until the left reaches 220 and keep pushing 25 px. The seam arms a hide for the right root at 180 px even though it is still 100 px above its floor.
- evidence: read
- severity: medium
- size: function
- cause: overshoot treats a ceiling clamp as the opposite root's floor
- confidence: sure

## A seam can produce negative sizes when its measured roots cannot fit their minima

- where: src/workspace.ts:152 (resolveSeam)
- scenario: At a narrow workspace width the two root boxes measure 60 px and 40 px. The first has minSize.w=120 and the seam sizes the second. The clamp collapses to pos=120 against a total of 100. A drag writes a width of -20, which storedSize subsequently discards. With no feasible split, the seam should preserve a valid size.
- evidence: read
- severity: medium
- size: function
- cause: empty feasible range is collapsed outside the available extent
- confidence: sure

## Stagger can publish a moved child's parent link before either parent's child order

- where: src/throttle.ts:605 (Publisher.flush)
- scenario: After flushing two containers and a child, move the child between them with stagger batch: 1 and ms: 40. The child's record goes dirty before either parent and publishes first with the destination parentId. The source still lists the child until the second wave, then neither parent lists it until the third. Subscribers should see a consistent parent-child relationship across the move.
- evidence: read
- severity: medium
- fix: src/throttle.ts, src/store.ts
- size: design
- cause: stagger slices through the records of an atomic structural change
- confidence: sure

## A mutation from a published-event handler can skip the stagger interval

- where: src/throttle.ts:669 (Publisher.scheduleNextWave)
- scenario: With notifyMs omitted and stagger batch: 1, ms: 40, queue updates for A and B. In A's throttle.published callback update a third node. The callback queues a normal microtask flush while the first wave is still running. scheduleNextWave sees it and leaves it intact, so B publishes in the same microtask checkpoint instead of 40 ms later.
- evidence: read
- severity: medium
- size: design
- cause: a reentrant notify schedule takes precedence over the stagger deadline
- confidence: sure

## A drained microtask can consume a later update's scheduled flush

- where: src/throttle.ts:571 (Publisher.runFlush)
- scenario: Update a node, call flushNow(), queue a microtask that writes field X, and then synchronously write field Y. The old queued flush sees the scheduling flag set by Y and publishes Y before the queued X write. The valid flush for Y was queued after X and should have coalesced both writes in one notification.
- evidence: read
- severity: low
- size: function
- cause: queued flushes share a flag without a generation token
- confidence: sure

## A hidden workspace root can be revealed through a resize-locked seam

- where: src/workspace.ts:205 (revealAffordance)
- scenario: Hide the sidebar next to the main root on an overshoot: 'hide' seam, then set main's resize lock. The usual seam checks both roots' locks, but the reveal handle remains on main and Enter shows the sidebar, shrinking main. The documented resize lock freezes every seam beside main.
- evidence: read
- severity: medium
- size: line
- cause: reveal handles skip the seam's resize lock check
- confidence: sure

## Workspace render reads unpublished locks and can keep a seam hidden after the lock is cleared

- where: src/workspace.ts:133 (resolveSeam)
- scenario: In a throttled Workspace, change a root's resize lock from false to true, then rerender before the notify window with a freshly constructed seams prop. The render reads the true lock and hides the seam. Change the lock back to false before publication. The React arrangement key compares published values and sees no change, leaving the seam hidden until another layout dependency changes.
- evidence: read
- severity: medium
- size: function
- cause: arrangement mixes published node fields with live lock checks
- confidence: sure

## Narrow fractional-width handles measure a false scale

- where: src/view-dom.ts:19 (elementScale)
- scenario: Render an ordinary untransformed custom seam handle 4.5 CSS px wide. Its bounding rect is 4.5 px and offsetWidth rounds to 5 px, so elementScale reports 0.9. A 90 px pointer delta becomes 100 layout px. The built-in handles take their scale from the same helper, so fractional handle dimensions can also make a built-in seam drift away from the pointer.
- evidence: read
- severity: medium
- size: function
- cause: transformed fractional geometry is divided by rounded layout dimensions
- confidence: sure

## elementScale silently ignores scaling for SVG elements

- where: src/view-dom.ts:14 (elementScale)
- scenario: A custom affordance renderer uses an SVG rectangle inside a container with view.scale=2 and follows the README by supplying its handle element to elementScale. SVG elements have no offsetWidth or offsetHeight, so the helper reports identity and a 40 screen px drag resizes by 40 layout px instead of 20.
- evidence: read
- severity: medium
- size: design
- cause: the Element API assumes HTMLElement layout metrics
- confidence: sure

## The documented zone trace alias misses traces under the other spelling

- where: src/trace.ts:64 (isTraceEnabled)
- scenario: Enable configureTrace('container') to watch container geometry. The root-origin trace emitted by usePublishGeometry under 'zone' stays silent even though the tracing guide documents 'zone' as an alias. Enabling either spelling should enable the same channel.
- evidence: read
- severity: low
- size: function
- cause: zone and container are separate filter keys
- confidence: sure

## Overlapping event lists record the same emission twice

- where: src/test-utils/record-events.ts:29 (recordEvents)
- scenario: A store test combines common store events with specific events via two spread arrays, both including node.transitioned. One showNode call is recorded twice for that name, so an assertion on the number of lifecycle transitions fails even though the store emitted once.
- evidence: read
- severity: low
- size: line
- cause: one listener is registered per argument rather than per event name
- confidence: sure

## observeFit switches box models after the initial report

- where: src/view-dom.ts:53 (observeFit)
- scenario: Observe a frame with a 300×200 px content box and 20 px padding on all sides, fitting a 300×200 viewport. The synchronous callback fits to 340×240 through clientWidth and clientHeight. The first observer callback then fits to 300×200 through contentRect without a resize. The fitted transform jumps on initial delivery, and environments without ResizeObserver keep the first result.
- evidence: read
- severity: low
- size: function
- cause: the initial measurement includes padding and the observer measurement excludes it
- confidence: sure

## Workspace layout reports both a fixed size and fill for the same axis

- where: src/workspace.ts:294 (arrangeWorkspace)
- scenario: Lay out left, center and right roots in one row, with a seam on each side of center and both seams sizing center. Drag one seam, then hide left. The left seam adds fill.w while the right seam still adds size.w from the same hint. WorkspaceRoot applies a fixed width alongside the fill attribute, even though the layout contract says the size is withheld when fill is reported on that axis.
- evidence: read
- severity: medium
- size: design
- cause: each seam writes its size or fill independently to the same root axis
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/throttle.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 21 findings, files read: 7 -->
