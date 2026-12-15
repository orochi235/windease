## Importing core tracing probes browser storage
- where: src/trace.ts:107 (readInitialConfig)
- scenario: A browser imports core without an explicit trace setting → module initialization checks window and reads localStorage, including in documents where the storage getter throws. Core is supposed to leave browser reads to adapters.
- evidence: read
- severity: low
- fix: src/trace.ts
- size: design
- cause: browser trace discovery runs at core module initialization
- confidence: sure

## CSS rotate longhands are omitted from box projections
- where: src/view-dom.ts:123 (linearTransform)
- scenario: A consumer puts `rotate: 90deg` on an ancestor of a 200×100 layout shell → its measured bounds are 100×200, but the computed `transform` is `none`. The projection treats this as axis-aligned scaling and publishes pane and drop-preview bounds on the wrong side of the shell instead of rotating them.
- evidence: read
- severity: medium
- fix: src/view-dom.ts
- size: function
- cause: only transform and scale are composed
- confidence: sure

## Fit reports a different view before the first observer notification
- where: src/view-dom.ts:225 (observeFit)
- scenario: A responsive CSS frame has width 400.5px and 6.25px of padding on either side. The synchronous fit subtracts fractional padding from integer clientWidth, whereas ResizeObserver reports the fractional content width. A width-fit viewport changes scale on the first observer callback even though the frame never resized. Hosts without ResizeObserver keep the initial error.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: function
- cause: initial and observed content sizes use different measurement precision
- confidence: sure

## The exported identity view is typed as writable but throws on writes
- where: src/view.ts:20 (IDENTITY_VIEW)
- scenario: A caller initializes a view from the exported identity and pans it with `const view = IDENTITY_VIEW; view.x += 20` before passing it to the host. The assignment typechecks and throws in an ES module because the object is frozen. The declaration should expose that the shared object is read-only.
- evidence: read
- severity: low
- fix: src/view.ts
- size: design
- cause: a frozen singleton is declared as mutable
- confidence: sure

## One axis can intercept a drag addressed to the other axis
- where: src/workspace.ts:81 (seamId), src/workspace.ts:470 (dispatchWorkspaceSeam)
- scenario: A responsive workspace retains both an x seam and a y seam for the same ordered pair, with x listed first. After the host lays the roots out vertically with a gap, only the y seam has cross-axis overlap and it renders. Its ID matches the x declaration first, so dragging the visible y handle never changes either root's height.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: seam identity omits the axis
- confidence: sure

## A reveal handle can bring back a root removed from the workspace
- where: src/workspace.ts:135 (hiddenEndpoint), src/workspace.ts:423 (arrangeWorkspace)
- scenario: A host stops displaying a hidden sidebar but keeps its store node for later reuse. The sidebar drops out of roots and rects, while the host's static seam declaration still names it and the main root. The workspace still draws a reveal handle on main and accepts its commit, changing the off-workspace sidebar's lifecycle.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: reveal validation ignores current workspace membership
- confidence: sure

## A stored root size bypasses its own ceiling when a seam has no geometry
- where: src/workspace.ts:243 (workspaceSizing), src/workspace.ts:440 (arrangeWorkspace)
- scenario: A 420px sidebar with a stored drag width gains a 300px maxSize when a responsive layout stacks it above its former neighbor. The x seam loses cross-axis overlap. The layout continues to supply the old 420px width because the group ceiling stays infinite until a seam resolves, even though the sidebar's own ceiling is available.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: intrinsic ceiling is derived only from measured seam geometry
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

`src/throttle.ts` is absent from the frozen commit.

<!-- done: 7 findings, files read: 6 -->
