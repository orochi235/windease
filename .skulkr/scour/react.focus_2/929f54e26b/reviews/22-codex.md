## Flow geometry can publish the coordinates of an inner pane wrapper
- where: src/react/focus/useFlowGeometry.ts:197 (useFlowGeometry)
- scenario: A flow-rendered node of kind panel is rendered by a chrome handler using the preset Panel for the same node ID. The outer flow wrapper and the inner preset both match the child ID. When the inner preset is inset or narrower, the later measurement overwrites the outer wrapper's rect, so directional focus scores the inner box instead of the box that participates in the flow.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: last measurement wins for a repeated pane ID
- confidence: likely

## Visibility tracking misses CSS changes driven by descendants of siblings
- where: src/react/focus/surroundings.ts:15 (watchSurroundings)
- scenario: A host uses `.sidebar:has(input[disabled]) + .workspace` to hide a focused workspace with `visibility: hidden`. Imperatively disabling the input changes a descendant attribute of a sibling of the workspace. The observer tracks only attributes on the sidebar itself, so no visibility refresh runs and the focus provider keeps its stale entry stop until another observed update.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sibling observation stops at the sibling element
- confidence: sure

## Placed geometry subtracts scroll that an absolute slot escapes
- where: src/react/focus/usePublishGeometry.ts:425 (usePublishGeometry)
- scenario: A placed overlay puts an absolutely positioned pane under a static overflow element passed as `scrollRef`. The positioned container shell is the pane's containing block. Scrolling the overflow element 30px leaves the pane in place in the browser, but the published rect moves 30px because the layout's scroll is subtracted even though the slot escaped that scroller.
- evidence: read
- severity: medium
- fix: src/react/focus/placement-scroll.ts
- size: function
- cause: projection discards whether the layout scroller holds the slot
- confidence: sure

## Text-node edits can hide a pane without refreshing its tab stop
- where: src/react/focus/surroundings.ts:3 (CONTENTS)
- scenario: Inside a FocusProvider, CSS hides pane A when a status element is nonempty, using `.status:not(:empty) + [data-node="a"]`. A host updates an existing empty Text node in the status element through `Text.data`. With `visibility: hidden` and fixed box sizes, the only notification is a character-data mutation, which the provider does not observe, so pane B does not receive the entry stop.
- evidence: read
- severity: low
- fix:
- size: line
- cause: subtree observation omits character data
- confidence: sure

## A checkbox can hide the current pane without updating the entry stop
- where: src/react/focus/visibility-watch.ts:155 (watchVisibility)
- scenario: Within a FocusProvider, an uncontrolled checkbox outside the pane wrappers controls `input:checked ~ [data-node="a"] { visibility: hidden }`. Toggling it changes the live checked property and fires input/change, without changing the checked attribute or pane size. The visibility watcher receives neither event, so it leaves the entry stop on the concealed pane instead of moving it to its visible sibling.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: visibility refresh ignores form-state events
- confidence: sure

## Files read

src/react/focus/placement-scroll.ts
src/react/focus/surroundings.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts
src/react/focus/usePublishGeometry.ts
src/react/focus/visibility-watch.ts

<!-- done: 5 findings, files read: 6 -->
