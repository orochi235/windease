## Reorder grips keep their touch suppression when only the child becomes move-locked
- where: src/react/dnd/useReorderSources.ts:668 (useReorderSources)
- scenario: Render a preset Panel under a parent with reorder: 'handle', then set the panel's move lock without changing the parent. The hook's store snapshots still have the same reorder mode, scroll policy and parent dragOut permission. A preset with no other subscription that changes on the lock update can retain its claim attributes and touch-action even though pointerdown now refuses the drag. Its handle should let the user scroll as soon as it becomes locked.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: child move lock read outside the subscribed snapshots
- confidence: likely

## Grip upgrade tracking retains rejected custom element names for the document lifetime
- where: src/react/dnd/useReorderSources.ts:225 (watchUpgrades)
- scenario: A renderer supplies an is attribute from a dynamic component name, including ordinary names without a hyphen such as Button. Browsers reject whenDefined for these names. The rejection callback leaves each name and its Set in the registry's map. Even after unmount removes the watchers, a long-lived document accumulates entries for distinct invalid names.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rejected custom element definitions never evict their map entry
- confidence: sure

## A quarter turn changes which edge can split a pane in a desktop container
- where: src/react/dnd/useDropIntentTarget.ts:1289 (useDropIntentTarget)
- scenario: Enable splitOnDrop on a desktop-strategy container with default drop axis and rotate its frame by 90 degrees. Approach the midpoint of a pane's local left edge. Before the rotation it is in the cross-axis split band. After the rotation it is at the midpoint of a screen top or bottom edge, and the resolver treats it as a main-axis insertion band. Desktop containers skip the quarter-turn conversion applied to row, grid and flow targets.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: quarter-turn detection gated by arrangement
- confidence: sure

## An aligned spanning CSS grid pane disappears from the insertion seams of some of its rows
- where: src/react/dnd/useDropIntentTarget.ts:697 (cssGridTracks)
- scenario: In a flow Zone with two 100px rows, put the first pane in column 1 spanning both rows, and give it align-self: start and height: 30px. Put a later pane in column 2 of row 2. Drop in row 2, column 1, to the left of the spanning pane's horizontal midpoint. The first pane contributes no seam in row 2, so the resolver inserts before the column-2 pane. The spanning grid area's seam should allow insertion before the first pane on either row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: grid area inferred from the aligned item's painted cross extent
- confidence: sure

## An external stack strip projects a layout with all hidden-child entries missing
- where: src/react/dnd/useStack.ts:118 (useStack)
- scenario: Register a stack strategy whose layout uses the supported hidden argument to choose the visible child next to a hidden slot, and render the tab strip outside the stack's layout scope. Hide a child between two visible children. The container's strategy receives the hidden slot, while useStack passes only lifecycle-visible children through layoutRow and projects with no hidden entries. The external strip can select a different tab from the pane the container actually draws.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: children filtered before constructing the layout input
- confidence: sure

## A text-only grip stops detecting changes inside its shadow root
- where: src/react/dnd/useReorderSources.ts:380 (bindGripDisplay)
- scenario: Use a display: contents custom element as a grip and have its open shadow root initially render just text. Later append an element beside that text, as a status icon. The initial text-only branch watches the text node and the host but skips addContent, the branch that observes the shadow root's child list. The grip remains forced to inline-block and groups the icon and text in one layout item until an unrelated refresh. It should switch to the element-content policy when the icon is added.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: shadow child-list observation depends on the current display branch
- confidence: sure

## A typed screen-point resolver cannot be passed directly to useDropTarget
- where: src/react/dnd/useDropTarget.ts:92 (UseDropTargetOptions)
- scenario: Share a resolver explicitly declared as (point: ScreenPoint) => DropIntent between DragController.registerDropTarget and the React hook. The controller accepts it and actually supplies a ScreenPoint to the hook's wrapper too, but the hook declares an unbranded argument, which rejects the resolver under strict function types. The insertion-index callback has the same mismatch.
- evidence: read
- severity: low
- fix:
- size: design
- cause: React callback types discard the controller's screen-space brand
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 7 findings, files read: 5 -->
