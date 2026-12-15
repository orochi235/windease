## Generated JSX loses Dockview's initial focus
- where: src/react/stories/presetCode.tsx:57 (presetElement), src/react/stories/presetCode.tsx:77 (presetJsx)
- scenario: Build or copy the JSX for `dockview-vscode` into a fresh store. Its active tab is configured as `util.ts`, but the store has no focused pane. Building the same preset with `presetToStore` focuses `util.ts` from `data.initialFocus`. The JSX needs to include the focus initialization to reproduce that state.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.test.tsx
- size: design
- cause: tree conversion ignores preset-level focus
- confidence: sure

## A preset with a single root pane generates a Panel that throws
- where: src/react/stories/presetCode.tsx:66 (presetElement), src/react/stories/presetCode.tsx:82 (presetJsx)
- scenario: Define a preset with `mechanics: { id: 'welcome' }` to represent a single focusable root pane. `presetToStore` registers and shows it without membership. Both JSX paths emit a parentless `Panel`, whose factory throws when mounted at the root.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.test.tsx
- size: design
- cause: every non-container is mapped to a parent-required preset
- confidence: sure

## The generated Excel grid has no resize handles
- where: src/react/stories/presetCode.tsx:30 (nodeProps)
- scenario: Mount the generated JSX for `excel-frozen-panes` with the grid strategy registered. Its grid declares `resizable: true` and tracks, but `ZoneShell` defaults its affordance renderer off. The Excel story enables affordances so users can drag the grid seams. The same omission removes title-band drag handles from desktop presets such as `cascade-200-windows`.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.test.tsx
- size: line
- cause: affordances enabled only for strip
- confidence: sure

## An arrange-locked container loses its saved strategy state in generated JSX
- where: src/react/stories/presetCode.tsx:35 (nodeProps)
- scenario: Add `lock: { arrange: true }` to a paged-grid preset with saved `state: { page: 1 }` to freeze the restored arrangement. `presetToStore` forces the saved state onto the node, so page 1 opens. In the JSX paths, Zone applies the lock before reconciling the state prop, so state initialization is skipped and the grid opens on page 0.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.test.tsx
- size: design
- cause: runtime arrange guard blocks initial state
- confidence: sure

## Abbreviated JSX rewrites explicit pins even when the pinned slot survives
- where: src/react/stories/presetCode.tsx:45 (nodeProps), src/react/stories/presetCode.tsx:111 (presetJsx)
- scenario: In a ten-pane strip declare A first with `placement: { pinned: 2 }`. The full preset moves A to index 2. The default listing retains all the panes involved in that move, but prints `pinned={0}` for A, so pasting the listing changes the first three panes' order and pins A in the wrong slot.
- evidence: read
- severity: low
- fix: src/react/stories/presetCode.test.tsx
- size: function
- cause: pin remapped from declaration index instead of resolved order
- confidence: sure

## Abbreviated JSX can omit the selected stack tab while retaining its ID
- where: src/react/stories/presetCode.tsx:103 (presetJsx)
- scenario: In a ten-tab stack with the ninth tab active, the JSX listing prints the first seven tabs and the last while retaining the ninth tab's `activeId`. Mounting the example falls back to the first tab. A selected tab declared by the preset needs to survive abbreviation for the example to reproduce its initial selection.
- evidence: read
- severity: low
- fix: src/react/stories/presetCode.test.tsx
- size: function
- cause: abbreviation ignores stack selection
- confidence: sure

## The Data listing truncates track arrays inside retained sample nodes
- where: src/react/stories/presetCode.tsx:281 (PresetDataListing)
- scenario: Supply a nested grid through `data.children` with ten explicit column tracks in its config, as allowed by `PresetData.children`. The Data tab shortens the tracks array to eight values even when the grid is the only data child. Copying the data changes the grid's track widths, while the JSX and Mechanics serializers preserve config arrays. The eight-item limit is for child lists.
- evidence: read
- severity: low
- fix: src/react/stories/presetCode.test.tsx
- size: function
- cause: Data serializer applies child limit to every array
- confidence: sure

## Generated JSX skips initial pins under an arrange-locked parent
- where: src/react/stories/presetCode.tsx:45 (nodeProps), src/react/stories/presetCode.tsx:49 (nodeProps)
- scenario: Set `lock: { arrange: true }` on a strip whose first pane declares `pinned: 2` to freeze a saved arrangement. The store builder applies the pin with force and moves the pane to slot 2. Generated JSX installs the parent's lock before its children's pin reconciliation, which skips the pin and leaves the pane in slot 0.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.test.tsx
- size: design
- cause: runtime arrange guard blocks initial pin
- confidence: sure

## Generated JSX can clear a grid cell when applying its explicit pin
- where: src/react/stories/presetCode.tsx:42 (nodeProps), src/react/stories/presetCode.tsx:45 (nodeProps)
- scenario: Declare the first child of a three-child grid with `placement: { cell: { col: 1, row: 1 }, pinned: 2 }`. The store builder passes the cell as arrival placement when reordering, preserving it while pinning the child. The generated JSX applies the placement and then reconciles the pin. Since the pin moves the child, its reorder clears the previously applied cell and the grid can place it in a different position.
- evidence: read
- severity: low
- fix: src/react/stories/presetCode.test.tsx
- size: design
- cause: pin reconciliation runs after cell placement
- confidence: sure

The listed path `src/react/stories/board-cards.ts` is absent from the frozen commit. Commit `a3f04b08` split it into modules under `src/react/stories/board-cards/`.

## Files read

src/react/stories/presetCode.tsx
src/react/stories/share-label.ts

<!-- done: 9 findings, files read: 2 -->
