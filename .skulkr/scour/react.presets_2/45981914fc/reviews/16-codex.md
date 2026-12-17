## Changing a preset's placement wrapper leaves its child registry bound to the old DOM
- where: src/react/presets/shell/PresetShell.tsx:205 (PresetShell)
- scenario: Mount a nested zone under a custom LayoutScope and change that scope from placed to flow with no preserveChildBoxes, clearing its placement. The shell drops its AbsoluteWrapper and React replaces the inner div. The registry effect still has the same registry and ref object, so its MutationObserver and DOM-order comparisons stay attached to the detached div. Reordering memoized children in the new div can leave the zone's store order stale.
- evidence: read
- severity: medium
- size: function
- cause: registry binding follows ref identity instead of the attached element
- confidence: likely

## A layout split preview shades the wrong rectangle for an incoming pane
- where: src/react/presets/shell/SplitPreview.tsx:17 (presetSplitShade)
- scenario: Drag a pane from one zone onto the leading edge of a pane in another zone using the default layout split preview. The target lays out both prospective halves, but its rendered placement map excludes the incoming pane because it has no local chrome. The shade falls back to taking half of the already-shrunk target pane, leaving the incoming slot blank and shading a quarter of the original slot.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/SplitPreview.tsx, src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: design
- cause: prospective shade geometry requires a local source wrapper
- confidence: sure


## A shared affordance can paint above panes with greater fractional depth
- where: src/react/presets/shell/SplitPreview.tsx:52 (presetPlacedPaint)
- scenario: A registered strategy places overlapping panes at depths 2.1 and 2.4 and a shared seam at 2.2. Both panes round to the same bucket, so the preset assigns CSS layers 2 and 3. The seam inherits the end of that bucket and also gets layer 3. As a later sibling it captures pointer presses over the higher pane, although the reported depths put the seam behind it.
- evidence: read
- severity: low
- size: function
- cause: shared affordance depth is resolved from rounded buckets
- confidence: sure

## Replacing an imperative pane under the same ID preserves the old pane's React state
- where: src/react/presets/shell/imperative-children.tsx:71 (useImperativeChildren)
- scenario: A zone renders store-owned editor panes via renderImperative. In one store transaction, unregister an editor and register and show a different editor with the same ID. The zone sees the replacement without an intermediate removal. It reuses the ID-keyed wrapper and its editor subtree, so uncontrolled inputs and component state from the destroyed editor survive into the new editor.
- evidence: read
- severity: medium
- size: function
- cause: imperative render identity tracks ID across node lifetimes
- confidence: sure

## Zone config reconciliation uses the previously declared strategy after an imperative switch
- where: src/react/presets/zone/Zone.tsx:144 (Zone)
- scenario: Declare a desktop zone wrapping a grid with config inner.cols, switch its live strategy through store.setStrategy to a page wrapper around grid, and update inner.gap through the store. Then remove the inner.cols declaration by dropping config.inner. The zone still selects desktop's flat reconciliation rules and promotes the independent gap to the top level, where page does not forward it. Grid loses its gap when the only declared change was to cols.
- evidence: read
- severity: medium
- size: line
- cause: option reconciliation reads declared strategy identity instead of live identity
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 5 findings, files read: 6 -->
