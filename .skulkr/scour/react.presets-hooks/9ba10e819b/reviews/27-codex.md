## A duplicate root renderer can make a pane in the active geometry unplaced
- where: src/react/focus/usePublishGeometry.ts:202 (usePublishGeometry)
- scenario: Render the same root in two Containers with different viewports, such as a wide and a narrow preview of a grid with a row cap. The wide renderer owns the registry's root and child rectangles and fits a pane that the narrow renderer lists as unplaced. Rerender just the narrow Container while its root border box stays fixed. It leaves the wide renderer's rectangles in place because it does not own the root, but still overwrites the unplaced list. The geometry source now returns the wide pane's rectangle while answering false for its placement, so focus navigation can skip it. Both answers should describe the same renderer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: eligibility writes ignore root ownership
- confidence: sure

## Published pane coordinates round away fractional borders and miscount RTL scrollbars
- where: src/react/focus/usePublishGeometry.ts:243 (usePublishGeometry)
- scenario: Give a placed Container a 1.5px computed left border, or a fractional left border and a left-side scrollbar in RTL. The origin helper uses the integer clientLeft whenever it is nonzero, discarding the fractional border even when the transform and placement preserve it. The DOM pointer mapper in src/view-dom.ts preserves the computed border fraction and adds the scrollbar separately. Pane rectangles should start at the same inner edge used by the pointer mapper.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: function
- cause: rounded client inset overrides the CSS border
- confidence: sure

`src/react/presets.tsx` is absent at frozen commit `0837f22383065a40e4e65fa70bbd57bc6d242dd5`. The React entry point uses `src/react/presets/index.ts`. The findings cover the four listed paths present at that commit.

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx

<!-- done: 2 findings, files read: 4 -->
