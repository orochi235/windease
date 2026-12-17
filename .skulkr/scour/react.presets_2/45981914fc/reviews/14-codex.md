## A remounted shell keeps its child-order observer on the detached element
- where: src/react/presets/shell/PresetShell.tsx:205 (PresetShell)
- scenario: Use a preset under a custom `LayoutScope` and change the scope from flow without preserved boxes to placed. The shell gains an AbsoluteWrapper, which replaces the inner DOM node, but the registry binding effect still has the same registry and ref object. Subsequent DOM reorders of memoized children are invisible to the observer on the detached shell, and the registry's DOM sort still uses the old element.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: DOM observer bound to ref identity
- confidence: sure

## A split preview shades the wrong half when the dragged pane comes from another zone
- where: src/react/presets/shell/SplitPreview.tsx:17 (presetSplitShade)
- scenario: Drag a pane from a sibling zone onto the top edge of a pane in a strip zone with layout split previews. The layout returns a 50px top rect for the incoming pane and a 50px bottom rect for the target in a 100px slot. The incoming pane has no local wrapper, so it is absent from the filtered draw map. The code then shades the top 25px of the already-shrunken bottom pane instead of painting the incoming pane's top 50px on the target pane's layer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shade geometry and paint owner share the same source selection
- confidence: sure

## Replacing an imperative pane with the same ID retains the old pane's component state
- where: src/react/presets/shell/imperative-children.tsx:71 (useImperativeChildren)
- scenario: A renderer returns an uncontrolled editor for an imperative node. After typing into it, unregister the node and register a fresh visible node with the same ID in one transaction, with a different document and a new initial value. Both renders use the same wrapper key, and the wrapper and editor are reused, so the new document displays the old editor's draft.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper identity keyed only by reusable ID
- confidence: sure

## Zone config reconciliation follows the previously declared strategy after a store-side strategy change
- where: src/react/presets/zone/Zone.tsx:144 (Zone)
- scenario: Mount a zone declaring `strategyId="strip"` and `config={{ inner: { gap: 8 } }}`, then switch its store strategy to a registered pager wrapping grid without changing the strategy prop. After the host merges a live `inner.tracks` value into the store config, remove the declared `inner` bag. The stale strip lookup copies `tracks` to the top level and clears `inner`. The live pager reads grid options only from `inner`, so the grid loses its track sizes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: declared strategy used to resolve live config scope
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 4 findings, files read: 6 -->
