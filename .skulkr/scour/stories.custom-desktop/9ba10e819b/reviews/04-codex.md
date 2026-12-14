## Enter can destroy an armed pane while the pointer is still down
- where: src/react/stories/CustomSeam.stories.tsx:152 (GripSeam)
- scenario: Focus the Files–Editor grip, hold the mouse button and push right until Editor arms, then press Enter without releasing the button. The keyboard handler commits the pointer gesture, destroying Editor before the pointer release that the story promises.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: Enter shares an unguarded release path across input modes
- confidence: sure

## Escape cancels the gesture but leaves the pointer captured
- where: src/react/stories/CustomSeam.stories.tsx:100 (GripSeam)
- scenario: Start a mouse drag on a grip, then press Escape while keeping the button down. The end handler clears the pointer ref and detaches the listeners, but the grip keeps receiving captured pointer events until the button comes up. Cancellation should release capture immediately, as the built-in affordance does.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: teardown discards the pointer ID without releasing capture
- confidence: sure

## Board reordering can move a card ahead of the card it was dropped below
- where: src/react/stories/CustomStrategy.stories.tsx:80 (makeStore)
- scenario: Flip Audit to Later, then drag Invoice and Refund from the inbox to the bottom of the board. Invoice and Refund now occupy the first and second Now rows after three Later entries in child order. Drop Refund in the bottom half of Invoice on the Now side. The default vertical midpoint scan stops at Payroll in Later before ever reaching Invoice, so Refund moves ahead of Invoice. An insertion on the Now side should follow the Now cards' midpoints.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: one-dimensional insertion over child order that spans independent columns
- confidence: sure

## Stack tabs expose no associated tab panel
- where: src/react/stories/DeclarativeDrop.stories.tsx:114 (Tabs)
- scenario: Stack Alpha with Charlie and select Alpha with the keyboard. A screen reader can announce the selected tab, but the tabs have no aria-controls and the displayed pane is a generic group with no tabpanel relationship. The tab widget should expose the selected content as its associated panel.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: tab semantics applied only to the selectors
- confidence: sure

## Mixed-provenance panels can be dragged but snap back to their declared order
- where: src/react/stories/DeclarativePlayground.stories.tsx:67 (MixedProvenance)
- scenario: Drag JSX B below the other JSX panels in the grid. The drop can write a new child order, but the zone still uses the default JSX sort and reconciles B back to the first slot because it has order 10. The story exposes draggable children without preserving the order the drop committed.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: declared sibling sorting still owns the arrangement during user reordering
- confidence: sure

## The imperative ordering example silently ignores imp-2's order
- where: src/react/stories/DeclarativePlayground.stories.tsx:52 (MixedProvenance)
- scenario: Open the mixed-provenance grid. The story assigns imp-2 order 15 and JSX B order 10, while the other nodes have no order. The preset only sorts its registered JSX children, so imp-2 comes after those unordered children and imp-1. To demonstrate numeric order across both sources the story needs a sort that includes the imperative nodes.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: the default sort receives only JSX order entries
- confidence: sure

## Keyboard navigation announces positional names instead of the visible pane names
- where: src/react/stories/DeclarativePlayground.stories.tsx:207 (KeyboardNav)
- scenario: With a screen reader, move focus through Alpha, Bravo, and Charlie using the story's arrow keys. The names are supplied only as visual headers, so the node naming logic falls back to positional names such as Panel 1. After Shift+Arrow, the positional name tracks the new slot instead of identifying the pane the user moved.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: pane titles are missing from node metadata
- confidence: sure

## Minimizing to an icon drops keyboard focus
- where: src/react/stories/Desktop.stories.tsx:121 (DesktopZone)
- scenario: Tab to a window's Minimize button in IconMinimize and press Enter. The focused button unmounts when the window switches to an icon, and the new Restore button receives no focus. Restoring by keyboard repeats the loss in reverse. Focus should follow the window's replacement control so the same keyboard user can complete the round trip.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: alternate chrome branches replace the focused control without a focus handoff
- confidence: sure

## The pan story advertises pinch zoom on touchscreens but only handles wheel events
- where: src/react/stories/Desktop.stories.tsx:592 (FitDesktop)
- scenario: Choose pan on a touchscreen and pinch on the desktop background. The story changes its view only in a wheel handler, so a touch pinch can zoom the browser page or do nothing, depending on where it starts, while the desktop view stays unchanged. A trackpad that emits Ctrl-wheel exercises the implemented path.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: gesture instructions omit the trackpad wheel-event requirement
- confidence: sure

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 9 findings, files read: 5 -->
