## Composite desktop and floating presets lose their handles in the generated JSX
- where: src/react/stories/presetCode.tsx:58 (presetAffordances)
- scenario: Open the JSX tab for Windows 3.1 and mount the displayed tree with the story's strategy registry. Its desktop-grid root receives no affordances prop, so dragging, resizing, and minimizing are unavailable. FancyZones likewise loses the floating-grid drag handles needed to move its floating windows into snap zones.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: affordance detection excludes the composite strategy registry keys
- confidence: sure

## A desktop configured only with minimizable loses its minimize button
- where: src/react/stories/presetCode.tsx:61 (presetAffordances)
- scenario: Build a desktop preset with config { minimizable: true } and an ordinary window with no other controls, drag, or resize options. The desktop strategy emits a minimize control, but both the rendered Zone and its listing omit the affordances prop, so the button cannot be used.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: affordance detection ignores the minimizable shorthand
- confidence: sure

## Properties and JSX report different viewport sizes for the same story
- where: src/react/stories/presetCode.tsx:350 (PresetCode)
- scenario: Resize an Exotic Trees story so its measured viewport differs from the preset's designed viewport. The Properties map and JSX listing use the supplied viewport, but the Viewport row still prints preset.viewport. The row should identify the same viewport as the neighboring map and JSX or label it explicitly as the designed size.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the viewport override reaches the map and JSX but skips the property calculation
- confidence: sure

## The Pinterest listings elide the full-width card the preset demonstrates
- where: src/react/stories/presetCode.tsx:157 (presetJsx), src/react/stories/presetCode.tsx:235 (literal)
- scenario: Open the default Pinterest Home Feed story and inspect JSX or Data. Both listings keep the first seven entries and the last, omitting the 1200px shopping spotlight inserted at index nine. The shown inputs contain only ordinary 236px pins, so using either snippet loses the oversized item whose span the example is meant to demonstrate.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: position-based elision drops the scenario's sole wide item
- confidence: sure

## A standalone leaf preset becomes a Panel that cannot mount
- where: src/react/stories/presetCode.tsx:95 (presetElement), src/react/stories/presetCode.tsx:129 (presetJsx)
- scenario: Use a one-node preset with mechanics { id: 'editor', meta: { title: 'Editor' } }. The preset loader registers it as a focusable root, but the element and JSX builders emit a Panel with no parent. Panel throws on mount because it requires membership.
- evidence: read
- severity: low
- fix:
- size: design
- cause: declarative leaf rendering assumes every leaf has a parent
- confidence: sure

## Mechanics and Data listings can produce a preset with dangling node references
- where: src/react/stories/presetCode.tsx:235 (literal)
- scenario: Give a strip nine declared children and put the eighth child's title in data.nodes, as the preset format supports. Mechanics prints children one through seven and nine. Data still prints the eighth child's title override. Combining the displayed literals and passing them to presetToStore throws because data.nodes names a node the listings leave out. The two halves should abbreviate against the same set of nodes or keep the referenced child.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the mechanics and data halves elide independently without tracking node references
- confidence: sure

## Files read

src/react/stories/presetCode.tsx
src/react/stories/rect-vars.ts
src/react/stories/share-label.ts

<!-- done: 6 findings, files read: 3 -->
