## Generated JSX drops initial state on an arrange-locked container
- where: src/react/stories/presetCode.tsx:39 (nodeProps)
- scenario: A preset declares a desktop-grid root with lock: { arrange: true } and saved strategy state for its inner layout. The generated Zone receives the lock at construction, then its state prop goes through reconcileContainerState, which skips arrange-locked nodes. The declarative tree starts without its saved state, while presetToStore sets it with force during initialization.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/Zone.tsx
- size: function
- cause: mount state goes through the locked update path
- confidence: sure

## Generated JSX omits window handles on wrapped desktop and floating presets
- where: src/react/stories/presetCode.tsx:58 (presetAffordances)
- scenario: The Windows 3.1 preset declares desktop-grid with drag, resize, and minimize enabled. The JSX listing creates that Zone without affordances, leaving out the built-in title drag, resize handles, and minimize controls. FancyZones likewise declares floating-grid with a 24px handle, but mounting its listing omits the floating drag handles needed to snap windows into the grid.
- evidence: read
- severity: medium
- size: function
- cause: affordance allowlist excludes wrapped window strategies
- confidence: sure

## Generated Launchpad JSX drops the page switcher
- where: src/react/stories/presetCode.tsx:58 (presetAffordances)
- scenario: Generate the full JSX for launchpad-overflow with all 40 apps retained, then mount it with the grid story registry. The page-grid Zone gets bar: 28 and lays out two pages, but gets no affordances prop. Its built-in page click targets are absent, so the user cannot open the second page using the dots specified by the preset.
- evidence: read
- severity: medium
- size: function
- cause: pager bar config is ignored when enabling affordances
- confidence: sure

## Generated GIMP JSX reapplies starting positions after a window moves
- where: src/react/stories/presetCode.tsx:47 (nodeProps)
- scenario: Mount the generated GIMP JSX and drag the photo.jpg window away from its starting point at x: 480, y: 90. When the mounted panel next renders, its placement prop reasserts those starting coordinates through reconcilePlacement. The listing uses the preset's initialization data as a continuing declaration, so the window can snap back instead of keeping the dragged position.
- evidence: read
- severity: medium
- size: design
- cause: initial placement is emitted as a reconciled prop
- confidence: sure

## A standalone leaf preset generates a Panel that requires a parent
- where: src/react/stories/presetCode.tsx:95 (presetElement), src/react/stories/presetCode.tsx:129 (presetJsx)
- scenario: Use a preset with mechanics: { id: 'preview', meta: { title: 'Preview' } } to describe a single focusable root. presetToStore can register that root, but the generated React tree and full JSX listing both use a top-level Panel. Mounting either under Provider throws because Panel requires a parent.
- evidence: read
- severity: low
- fix: src/nuts/preset.ts
- size: design
- cause: generator assumes every leaf has a container parent
- confidence: sure

## Files read

src/react/stories/presetCode.tsx
src/react/stories/rect-vars.ts
src/react/stories/share-label.ts

<!-- done: 5 findings, files read: 3 -->
