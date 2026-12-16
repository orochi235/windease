## Inserting between memoized panes registers the new pane at the end
- where: src/react/ParentContext.tsx:131 (useChildRegistry.snapshot)
- scenario: A zone contains a custom layout host that supplies its panes a stable LayoutScope. Insert pane B between memoized panes A and C, with their props and context values held stable. Only B observes and reports. No prior slot is observed, so snapshot appends B after A and C. The default child sort then records A, C, B.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: render observations cannot locate inserts relative to memoized siblings
- confidence: sure

## Switching between distinct chrome handlers with the same name can crash rendering
- where: src/react/NodeRenderer.tsx:43 (resolveChrome)
- scenario: Supply a hook-using handler from one module, then switch to another module's same-named handler for the same node and kind. If the new handler uses a different number of hooks, the slot calls it on the previous handler's component instance and React throws. With matching hook order the new handler can inherit the previous handler's state.
- evidence: read
- severity: medium
- fix: src/react/NodeRenderer.tsx
- size: design
- cause: function names stand in for handler identity
- confidence: sure

## Raising overlapping placed panes leaves their old paint order intact
- where: src/react/Container.tsx:643 (StoreContainer)
- scenario: Render a strip with equal-width panes in overlap mode and raise-on-click enabled. Click an exposed part of an earlier pane. The store moves that pane last and the strip repositions it, but all strip placements have z=0. Container keeps the old DOM slots and supplies no z-index to break the tie, so the raised pane still paints below later DOM siblings where they overlap.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/shell/SplitPreview.tsx
- size: function
- cause: stable DOM order replaces store paint order without a depth tie-break
- confidence: sure

## CSS flow rejects every drop when switching from a grid with required cell drops
- where: src/react/Container.tsx:501 (StoreContainer)
- scenario: Switch a grid container configured with `drop: { cell: true, fit: 'refuse' }` to `hints.render: 'flow'` for a CSS arrangement. Container still installs the required-cell resolver. ContainerHost.cellAt returns undefined explicitly in flow mode, so the resolver rejects every move before it reaches the CSS insertion hit-test.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: line
- cause: cell-only drop registration survives the switch to flow
- confidence: sure

## Keyboard confirmation can bury a replacement pane that was never armed
- where: src/react/AffordanceHandle.tsx:538 (AffordanceHandle.onKeyDown)
- scenario: Use the keyboard to arm a strip neighbor for destruction. Before Enter, the application replaces that node with a fresh node under the same ID and at the same floor. React keeps the handle keyed by the seam ID, the endpoint check still matches, and the commit checks the ID and the new live affordance. Enter destroys the replacement. The pointer path snapshots participants' lifecycle identities, but the keyboard gesture records only the armed ID.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx
- size: function
- cause: keyboard gestures do not bind arming to participant identity
- confidence: sure

## Flow drop hit-testing follows the old strategy axis after switching to CSS
- where: src/react/Container.tsx:493 (StoreContainer)
- scenario: Switch an x-axis strip to flow and give the container `display: flex; flex-direction: column`. The panes stack vertically, but Container still passes the strip's configured x axis to the drop resolver. Its insertion test compares x midpoints, so moving the cursor down the column fails to select the intended gaps.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: line
- cause: placed-mode axis overrides flow geometry
- confidence: sure

## A grid track's last pointer sample can animate after the drag ends
- where: src/react/AffordanceHandle.tsx:173 (AffordanceHandle.dispatch)
- scenario: Drag a resizable grid track with explicit track sizes and release at a new coordinate before another pointermove is delivered. The final sample updates the track config, but the write set only records pane size/share writes. The handle reports no final resize, letting the container restore its settle transition while rendering the final grid widths.
- evidence: read
- severity: low
- fix: src/container-host/strategy-calls.ts, src/layout/grid/resize.ts
- size: design
- cause: final resize detection only counts placement writes
- confidence: sure

## Independent child commits can reorder unchanged JSX siblings
- where: src/react/ParentContext.tsx:59 (useChildRegistry.settleReports)
- scenario: A and B stay in that JSX order under a zone with a custom host supplying them a stable LayoutScope. Two synchronous local updates commit B and then A within one task, for example when an application uses separate flushSync calls before measuring. Both report unchanged order values. The registry stores the combined B, A report sequence as JSX order. The parent rerender sees memoized panes with unchanged inputs and reconciles the swapped order, even though neither commit moved either pane.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: a microtask report batch merges independent commit traversals
- confidence: sure

## Fitting a Container drops its inline flex and grid item placement
- where: src/react/Container.tsx:559 (StoreContainer)
- scenario: Place a Container in a grid with `style={{ gridArea: 'editor' }}`, then add a designed viewport and `fit="contain"`. The frame becomes the grid item and is auto-placed. The grid-area declaration stays on the absolutely positioned inner box inside that frame, where it cannot place the frame in the editor area. The fitted Zone already forwards item placement styles to its frame.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: fitted frame receives no authored item styles
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 9 findings, files read: 6 -->
