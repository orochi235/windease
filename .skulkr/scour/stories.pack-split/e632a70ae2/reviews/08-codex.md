## Navigation comparison pushes the custom board offscreen at ordinary viewport widths
- where: src/react/stories/NavigationPolicy.stories.tsx:101 (Board)
- scenario: Open the story with 768px available to Ladle's story canvas. Both boards render a fixed 460px box, with frame padding and a 24px gap, in a flex row that never wraps. Part of the custom board, including Delta, starts beyond the canvas edge. The reader should be able to see where Left wraps without horizontally scrolling the comparison.
- evidence: read
- severity: low
- fix: src/react/stories/policies.css
- size: function
- cause: fixed viewport in a nonwrapping comparison
- confidence: sure

## The abbreviated Chrome JSX drops the tab needed to demonstrate close fallback
- where: src/react/stories/presetCode.tsx:131 (presetJsx)
- scenario: Open JSX for Chrome with 150 tabs. The listing keeps tabs 1 through 7 and active tab 150. Rebuilding the shown tree and closing tab 150 with the story's close operation makes the stack's prev fallback choose tab 7, although the preset demonstrates a fallback to tab 149.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the selection keeps the active tab but omits its fallback neighbor
- confidence: sure

## The displayed Excel mechanics and data cannot be loaded together
- where: src/react/stories/presetCode.tsx:317 (PresetCode)
- scenario: Copy the Mechanics and Data listings for `excel-frozen-panes` into a preset. Mechanics keeps eight of the 300 cell declarations while Data retains metadata keys for all 300. `presetTree` rejects the first omitted cell's metadata as an unknown node, so the two listings cannot reconstruct even the displayed subset.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: child elision and per-node data use different sets of retained IDs
- confidence: sure

## Declarative preset pins let an implicit pin take a slot reserved by a numeric pin
- where: src/react/stories/presetCode.tsx:46 (nodeProps)
- scenario: Render the grid fixture from `src/nuts/preset.test.ts` with toolbar first and `pinned: true`, then editor with `pinned: 0`. The imperative loader reserves slot 0 for the editor first. The generated elements and unabridged JSX apply pins in sibling layout-effect order, so the toolbar claims slot 0 and the editor is routed to slot 1. Subsequent reconciliation respects the toolbar's held slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raw pin declarations are emitted in child order instead of resolved slot order
- confidence: sure

## Declarative initialization hides the active pane before its configured fallback is visible
- where: src/react/stories/presetCode.tsx:66 (presetElement)
- scenario: Render a stack with children A, B, C, `activeId: 'b'`, `fallback: 'next'`, and B marked hidden, as in the stack fallback fixture in `src/nuts/preset.test.ts`. B's layout effect shows and hides it while C is still mounted but not visible. The store falls back to the preceding visible pane A and keeps it after C becomes visible. The imperative loader shows all three before hiding B, so it selects C.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: per-child visibility reconciliation observes partially initialized siblings
- confidence: sure

## An invalid initial focus is applied after the declarative tree has mounted
- where: src/react/stories/presetCode.tsx:82 (PresetInitialFocus)
- scenario: Rename the focused view in the Dockview preset without updating `data.initialFocus`. The imperative loader identifies the stale ID before registering anything. The declarative builder mounts the tree and then throws from `focusNode` in a passive effect. If the edited target names a hidden leaf instead, the effect selects that hidden leaf even though the loader rejects it.
- evidence: read
- severity: low
- fix: src/nuts/preset.ts
- size: function
- cause: initial-focus validation is confined to the imperative loader
- confidence: sure

## The JSX tab ignores the viewport supplied for the story
- where: src/react/stories/presetCode.tsx:316 (PresetCode)
- scenario: Resize the Ladle canvas around Golden Layout or Dockview. `TreeProperties` passes the measured frame to `PresetCode`, and the map uses it. The JSX still declares the preset's saved design dimensions on the root. Copying that JSX reproduces a differently sized layout from the one shown beside it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the viewport override reaches the map only
- confidence: sure

## Files read

src/react/stories/NavigationPolicy.stories.tsx
src/react/stories/presetCode.tsx
src/react/stories/share-label.ts

<!-- done: 7 findings, files read: 3 -->
