## Wrapped flex hit-testing merges distinct lines after CSS reorders the items
- where: src/react/dnd/useDropIntentTarget.ts:797 (flowDropResolver)
- scenario: In a wrapping horizontal flex Zone, use CSS order to put the second DOM item at the right end of line one and the first DOM item at the left end of line two. If those two items would fit side by side on an otherwise empty line, the cross-line jump in DOM order can satisfy followsMainAxis and the room check, despite their disjoint vertical boxes. The resolver merges the lines and can choose an insertion seam from the other line.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrap reconstruction assumes traversal follows CSS flex order
- confidence: likely

## Custom element names accumulate in the reorder watcher after unmount
- where: src/react/dnd/useReorderSources.ts:223 (watchUpgrades)
- scenario: A grip subtree renders unknown custom tags with distinct names over successive mounts, for example names from independently loaded widgets that never define their elements. Each name creates a registry map entry and a pending whenDefined request. Unmount removes the refresh function but leaves the name and empty set held by the document's registry indefinitely. Invalid is names that reject whenDefined also leave their entries behind.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pending name entries are released only on successful definition
- confidence: sure

## A CSS-hidden placed pane remains a stack or split target
- where: src/react/dnd/useDropIntentTarget.ts:411 (visibleDropChild)
- scenario: Hide a placed pane's wrapper with a responsive display: none rule while keeping its lifecycle visible. The wrapper still enters the painted map because the check reads visibility only, and the base-layout path supplies its full rectangle even though the DOM has no box. Hovering that empty space can preview and commit a stack or split onto the hidden pane.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: base geometry bypasses the measured box check
- confidence: sure

## The tab model inside one view can use another view's strategy
- where: src/react/dnd/useStack.ts:78 (useStack)
- scenario: Mount the same container twice under separate strategy registries, each mapping its strategy ID to a different stack wrapper. The first view can draw A as its body while the second uses a floating stack that excludes A from its tabs. The first view reads its own placements from scope but asks focusLayoutInputs for the newest attached host's strategy, so the second view's wrapper can remove A from the first view's tabs and leave its drawn body unselected.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scoped placement and tab eligibility are read from different views
- confidence: sure

## A contents grip claims touches on a nested handle that opts into scrolling
- where: src/react/dnd/useReorderSources.ts:284 (bindGripDisplay)
- scenario: Put a DragHandle with touchScroll={true} directly inside a display: contents reorder grip. The outer grip marks the inner handle as grip content, and the contents-grip CSS also matches its immediate children indiscriminately. The finger cannot scroll because the inner box gets touch-action: none, and it cannot reorder because the pointer path exempts the nested DragHandle.
- evidence: read
- severity: low
- fix: src/react/styles.css
- size: function
- cause: contents touch policy crosses nested grip ownership
- confidence: sure

## A spanning grid cell can give a drop the seam from another row
- where: src/react/dnd/useDropIntentTarget.ts:442 (drawnGridTracks)
- scenario: In a two-column placed grid with insertion drops and child order A, C, B, give the panes explicit cells. Let A span rows one and two in the left column, put B in the right cell of row one, and put C in row three. No pane starts in row two, so A extends the reconstructed first row over the second. Hover in the left half of row two's empty right cell and the resolver returns the seam before B, after C in child order. The hovered row contains only A, whose trailing seam is before C.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: track boundaries are inferred only from occupied cell starts
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts
<!-- done: 6 findings, files read: 5 -->
