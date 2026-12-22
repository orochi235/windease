## The Windows 3.1 JSX omits the controls that restore minimized windows
- where: src/react/stories/presetCode.tsx:58 (presetAffordances)
- scenario: Copy the root Zone from the Windows 3.1 minimized-icons story's JSX tab with its desktop-grid strategy registered. The listing carries drag, resizable, and minimizable in config but omits affordances, so the Zone suppresses the generated handles and clicking a minimized icon cannot restore the window.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.tsx
- size: function
- cause: affordance detection only recognizes the unwrapped desktop strategy
- confidence: sure

## The Launchpad JSX disables the page switcher
- where: src/react/stories/presetCode.tsx:58 (presetAffordances)
- scenario: Use the Launchpad overflow listing with the omitted apps restored and page-grid registered. The lp-page Zone retains the 28-pixel bar config but has no affordances prop, so the generated page switcher is never mounted and the five apps on page two cannot be reached through the dots shown in the live story.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.tsx
- size: function
- cause: affordance detection ignores page strategies
- confidence: sure

## The FancyZones JSX leaves its floating windows without drag handles
- where: src/react/stories/presetCode.tsx:58 (presetAffordances)
- scenario: Render the FancyZones priority-grid JSX with floating-grid registered. Both floating windows keep their floating placement and the root keeps snap: 'fill' and handleSize: 24, but the Zone suppresses the floating strategy's drag handles, so neither window can be dragged into a snap zone.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.tsx
- size: function
- cause: affordance detection ignores floating strategies
- confidence: sure

## A minimize-only desktop loses its minimize control in generated JSX
- where: src/react/stories/presetCode.tsx:60 (presetAffordances)
- scenario: Use the desktop configuration exercised by desktop-controls.test.ts, with minimizable: true and no drag, resize, or controls options. The desktop strategy emits a minimize button but the generated Zone omits affordances, leaving the button unmounted.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.tsx
- size: line
- cause: the feature check omits the minimizable shorthand
- confidence: sure

## Duplicate numeric pin declarations become valid JSX with different slots
- where: src/react/stories/presetCode.tsx:73 (pinnedSlots)
- scenario: Use the grid preset from the duplicate-pin case in preset.test.ts, where first and second both request slot 0. The store loader rejects the conflict, but the declarative path first resolves second around first and then supplies numeric slots 0 and 1 to both the element and the listing. An invalid preset silently renders with a pin the author never requested.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts, src/react/stories/presetCode.tsx
- size: function
- cause: resolved pin slots replace declarations before validation
- confidence: sure

## A leaf-only preset generates a Panel that cannot mount
- where: src/react/stories/presetCode.tsx:94 (presetElement)
- scenario: Render the valid root-only mechanics shape used in PresetStyle.test.tsx under a Provider. The preset store loader can create the root leaf, but the generated tree and JSX have a standalone Panel with no parent. Panel throws during registration.
- evidence: read
- severity: low
- fix: src/react/stories/presetCode.tsx
- size: design
- cause: all preset leaves are mapped to a parent-required component
- confidence: sure

## Initial focus is lost when a replacement preset reuses the focused leaf ID
- where: src/react/stories/presetCode.tsx:108 (PresetInitialFocus)
- scenario: Render a strip rooted at workspace-a with initialFocus set to editor, then render a preset rooted at workspace-b with its own editor and the same initialFocus under the same Provider. The keyed root change replaces the first tree, and unregistering its editor clears focus. The wrapper survives with the same store and focus ID, so its effect never focuses the newly mounted editor.
- evidence: read
- severity: low
- fix: src/react/stories/presetCode.tsx
- size: function
- cause: focus effect dependencies omit the identity of the mounted preset tree
- confidence: sure

## Files read

src/react/stories/presetCode.tsx
src/react/stories/rect-vars.ts
src/react/stories/share-label.ts

<!-- done: 7 findings, files read: 3 -->
