## An outer hold-to-drag source disables selection and callouts inside an independent nested grip
- where: src/react/styles.css:143 (hold grip selector)
- scenario: A handle-only sortable pane uses touchScroll: 'hold' and contains a nested handle-only sortable pane with touchScroll: true. Long-press selectable text in the inner marked grip loses normal selection and callout even though the inner reorder source leaves touch input to the page.
- evidence: read
- severity: low
- size: line
- cause: unscoped descendant selector crosses the nested reorder boundary
- confidence: sure

## A throttled store can send a preset into a synchronous render loop
- where: src/react/useNodeBinding.ts:182 (useNodeBinding)
- scenario: Mount a preset using a throttled store, or commit a preset update while its record is held by lifecycle dwell. getNode(id) returns an older published record while before is the truth record. Every layout effect forces another synchronous render even after reconcile and lifecycle become no-ops. React can reach its maximum update depth before the pending publication runs.
- evidence: read
- severity: high
- size: line
- cause: compares the published record with the truth record to detect a local write
- confidence: sure

## Moving a preset between JSX branches can report a duplicate ID during a valid remount
- where: src/react/useNodeBinding.ts:125 (useNodeBinding)
- scenario: Under the same store, render two persistent sibling branches and put a Panel with explicit parentId and id in the second branch. In one update, move that Panel to the first branch. React visits the first branch's insertion effects before the second branch's deletion, so the new Panel records a duplicate error. The second branch then unregisters the old Panel and the first branch throws from its layout effect even though the committed tree has only one owner.
- evidence: read
- severity: medium
- size: design
- cause: uniqueness check runs before insertion cleanups in later sibling branches
- confidence: sure

## A consumer's fixed numeric margin scrolls the container on mount
- where: src/react/useContainerLayout.ts:454 (useOverflowOrigin)
- scenario: Give a Container a scrollRef and style={{ marginLeft: 48 }} to leave decorative space before its contents. In a scroller with at least 48px of horizontal range, the first layout effect sets scrollLeft to 48 from an initial 0, hiding the intended leading space. The same happens with a fixed numeric marginTop.
- evidence: read
- severity: low
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: function
- cause: treats consumer margins as layout-generated overflow
- confidence: sure

## Scaled negative overflow can put a window beyond the scroller's reachable origin
- where: src/react/useContainerLayout.ts:409 (scrollExtentStyle)
- scenario: Put a desktop Container inside a horizontal scroller, set view to {x: 0, y: 0, scale: 2}, and place a 50px-wide window at x = -100. The adapter adds a 100px left margin, but the window starts 200 CSS pixels left of the transformed box's origin. At scrollLeft = 0 the window starts 100px outside the scroller and cannot be reached in normal left-to-right scrolling.
- evidence: read
- severity: medium
- size: function
- cause: negative overflow margin uses unscaled layout pixels
- confidence: sure

## Switching scroll hosts can leave a container tracking the previous element
- where: src/react/useContainerLayout.ts:103 (useElementBinding)
- scenario: A responsive wrapper has two persistent nested frames around its Container children. On a local state update it moves the shared scrollRef and overflow: auto from the inner frame to the outer frame without changing its children prop. The Container can bail out because its props did not change. Scroll tracking and viewport measurement stay on the inner frame until the Container happens to render again.
- evidence: read
- severity: medium
- size: design
- cause: observing ref identity changes depends on a render of the hook owner
- confidence: sure

## A layout effect in a child can commit a gesture using options from the previous render
- where: src/react/useGesture.ts:20 (useGesture)
- scenario: A component supplies a gesture to a child that releases it from a layout effect when a confirmation flag commits. If the update also supplies a new commit callback to the parent hook, the child's layout effect runs first and release invokes the previous callback, which can write to the previous destination.
- evidence: read
- severity: low
- size: function
- cause: gesture options are synchronized in a parent layout effect after child layout callbacks
- confidence: sure

## Content sizing measures the wrong axis in vertical writing mode
- where: src/react/styles.css:198 (measurement box rules)
- scenario: Set writing-mode: vertical-rl on a pane with hints.sizing.w = 'content'. The width-measurement class uses inline-size: max-content, which changes physical height in that writing mode. The observer reports physical width from the auto block size and height unconstrained by the pane, instead of applying content sizing to width while keeping height constrained.
- evidence: read
- severity: low
- size: line
- cause: logical CSS dimensions are used for physical layout axes
- confidence: sure

## Presets that suspend before committing leave entries in the parent's child registry
- where: src/react/useNodeBinding.ts:162 (useNodeBinding)
- scenario: A mounted Zone contains a Suspense boundary that repeatedly attempts to render a Panel with a new explicit ID and content that suspends on data. If each pending Panel is superseded before its first commit, it reports its ID during render but never installs the layout-effect cleanup that forgets it. The mounted Zone's registry keeps these IDs indefinitely, and later order reconciles scan them even though the IDs never became store children.
- evidence: read
- severity: medium
- fix: src/react/ParentContext.tsx, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: an abandoned render mutates the committed child registry
- confidence: sure

## Resize suppression can remain published after its two-frame hold expires
- where: src/react/useSettle.ts:47 (useViewportResized)
- scenario: A viewport resizes once and then stays stable. The container publishes settleMs = 0, and the two-frame timeout clears a ref without scheduling a render. A descendant using the layout scope's settle duration for its own locally triggered animations keeps receiving 0 until the container next renders.
- evidence: read
- severity: low
- size: function
- cause: clearing the hold does not update the rendered layout scope
- confidence: sure

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/strategies.tsx
src/react/styles.css
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts

<!-- done: 10 findings, files read: 8 -->
