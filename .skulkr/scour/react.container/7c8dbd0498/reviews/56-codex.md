## Workspace arrow keys lose bury travel while the layout is waiting to publish
- where: src/react/AffordanceHandle.tsx:539 (advanceBury)
- scenario: Give a Workspace store a 500 ms notification window and hold the arrow key toward the floor of an overshoot-hide seam. The workspace dispatcher reaches the floor using truth, but subsequent repeats still subtract the travel from the old published position to the floor, and can count no overshoot at all until publication. The pointer path explicitly tracks this gap for Workspace. The earlier ruling about synchronous ContainerHost invalidation does not apply here because Workspace sizes its roots from the published view.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyboard bury uses published bounds instead of live dispatch bounds
- confidence: sure

## A controlled desktop move can land without a keyboard announcement
- where: src/react/AffordanceHandle.tsx:150 (writeStands)
- scenario: Start a controlled desktop window at x=100 and press Right on its move handle. The placement owner snaps the requested x=108 to x=110 and renders the new placement. The pane visibly moves, but the live region stays silent because writeStands requires the original proposal to match truth exactly. The move should announce x=110, the position the owner accepted.
- evidence: read
- severity: low
- fix:
- size: function
- cause: announcement compares the proposal rather than the owner's answer
- confidence: sure

## Keyboard bury leaves earlier held panes out of the restoration report
- where: src/react/AffordanceHandle.tsx:329 (reportResize)
- scenario: Use the Workspace row from the shared-sidebar test, with two sidebars saved at 200 px and drawn at 150 px. Shrink the left sidebar with separate arrow presses. The first key saves the right sidebar at its drawn size and reports it as held. Later keys resize only the left sidebar. Arm the hide and press Enter. The right sidebar's saved width is restored to 200 px, but the restoration event omits it from held because the accumulated report retains only the latest key's write set.
- evidence: read
- severity: low
- fix:
- size: line
- cause: keyboard report merges logs but replaces the accumulated write set
- confidence: sure

## A preset outside the flat tree still counts as drawn by its host
- where: src/react/ParentContext.tsx:339 (useChildRegistry.bind)
- scenario: Inside a strategy Zone, render a Panel into the light DOM of a custom element with a shadow root whose named slots do not accept that panel. The DOM ancestry still reaches the Zone, so the registry counts the panel as drawn and the preset publishes its rect as local geometry. The registry's own sorting path excludes the same element with flatTreeContains. A panel with no slot should have no local geometry, and assigning it to a slot should expose its rect again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: draw eligibility uses composed ancestry while sorting uses flat-tree containment
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 4 findings, files read: 6 -->
