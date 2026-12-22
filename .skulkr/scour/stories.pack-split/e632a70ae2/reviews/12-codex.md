## Generated JSX drops affordances from wrapped strategies
- where: src/react/stories/presetCode.tsx:58 (presetAffordances)
- scenario: Rebuild the Photoshop preset with its registered floating-strip strategy. The strategy emits a drag handle for the floating Color panel and forwards the inner strip's seams, but the generated root Zone omits affordances, so neither handle is rendered. A fully expanded Launchpad Overflow listing also omits affordances for its page-grid Zone, hiding the page switchers supplied by the configured bar.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.tsx
- size: function
- cause: strategy-name allowlist omits affordance-producing wrappers
- confidence: sure

## A desktop preset that only enables minimize loses its minimize control in JSX
- where: src/react/stories/presetCode.tsx:61 (presetAffordances)
- scenario: Declare a desktop preset with config { minimizable: true } and a visible window with an ordinary preferred size. Desktop emits a minimize affordance for that window, but the generated Zone leaves affordances disabled because the predicate checks controls, drag and resizable only.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.tsx
- size: line
- cause: affordance detection ignores the minimizable shorthand
- confidence: sure

## Replacing the preset tree can lose initial focus when the target ID is reused
- where: src/react/stories/presetCode.tsx:108 (PresetInitialFocus)
- scenario: Render a strip preset with root 'workspace-a', sole pane 'editor' and initialFocus 'editor'. In the same Provider rerender presetElement with root 'workspace-b' and the same editor ID and initialFocus. The keyed Zone replacement unregisters the old editor and mounts a fresh one with focus cleared. PresetInitialFocus stays mounted with the same store and ID, so its effect never focuses the replacement.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.tsx
- size: function
- cause: effect tracks the target ID without tracking its mounted instance
- confidence: sure

## A valid single-leaf preset generates a Panel that cannot mount
- where: src/react/stories/presetCode.tsx:95 (presetElement)
- scenario: Load a preset with mechanics { id: 'editor' } and initialFocus 'editor' through presetToStore. It creates and focuses the parentless leaf, as allowed by the preset's node model. Render presetElement for the same preset under a Provider and the root Panel throws because it requires a parent. presetJsx emits the same unusable root Panel.
- evidence: read
- severity: low
- fix: src/react/stories/presetCode.tsx, src/nuts/preset.ts
- size: design
- cause: the JSX projection requires membership on all leaves while the preset model accepts root leaves
- confidence: sure

## Files read

src/react/stories/presetCode.tsx
src/react/stories/rect-vars.ts
src/react/stories/share-label.ts

<!-- done: 4 findings, files read: 3 -->
