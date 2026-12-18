## Replacing a flow Zone's shell leaves its keyboard reorder policy on a detached element
- where: src/react/presets/shell/PresetShell.tsx:91 (PresetShell)
- scenario: Put a flow Zone with JSX-ordered Panels under a custom LayoutScope that moves from placed to flow, as exercised by the shell-replacement case in src/react/presets-declarative.test.tsx. With a geometry provider, the original shell registers a refusal for sibling keyboard reorder. The replacement shell leaves the effect's dependencies unchanged. When a child has focus, the registry cannot match its origin or a visible element to that refusal and defaults to allowing reorder, even though the Zone still reconciles back to JSX order.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: element-scoped registration depends on the stable ref object
- confidence: sure

## Root placement validation depends on when the prop is supplied
- where: src/react/presets/zone/Zone.tsx:113 (Zone)
- scenario: Mount a root Zone without placement, then rerender it with `placement={{ size: { w: 160 } }}`. The prop is silently discarded because the reconcile path skips it for a root. The same declaration on the first render raises the root-placement invariant. The root preset should reject the unsupported placement on both paths.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: root placement invariant checked only by the factory
- confidence: sure

## Presets discard strategy controls for unplaced children
- where: src/react/presets/shell/SplitPreview.tsx:98 (presetAffordances)
- scenario: A custom tabbed strategy places the selected pane, puts the others in `unplaced`, and emits a clickable tab in its header for each child. Each control names its child through `childId`. In a Zone with `affordances` enabled, the inactive tabs are removed because their children have no drawn body rect, so the user cannot select them. The strategy's header controls have their own rects and should remain available.
- evidence: read
- severity: medium
- fix: src/react/affordance-hit.ts
- size: function
- cause: child association is treated as a dependency on a drawn pane
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 3 findings, files read: 6 -->
