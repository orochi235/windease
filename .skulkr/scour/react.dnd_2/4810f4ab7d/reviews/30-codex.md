## A placed pane hidden with CSS still intercepts drop intents
- where: src/react/dnd/useDropIntentTarget.ts:411 (visibleDropChild)
- scenario: Hide a direct placed preset pane with an authored display:none class while leaving the node lifecycle visible. The pane passes the visibility test and the base-layout branch supplies its full former slot. Dragging another pane through that empty slot can stack or split onto the hidden pane. The slot should be excluded from the drawn hit-test.
- evidence: read
- severity: medium
- size: function
- cause: the base-layout sampler treats box suppression as visibility
- confidence: sure

## A boxless flow pane cannot be targeted by a stack or split drop
- where: src/react/dnd/useDropIntentTarget.ts:1104 (useDropIntentTarget)
- scenario: In a flow Zone with stackOnDrop, style a pane with display:contents and give it a visible element child. The wrapper has no client rects, so the resolver removes it from the hit-test and drops over its center as ordinary inserts. The documented CSS order and paint limits of boxless panes do not prevent a structural drop onto the visible content.
- evidence: read
- severity: medium
- size: function
- cause: measurement only reads the boxless wrapper
- confidence: sure

## A preset reorder pane keeps claiming touches after an imperative move lock
- where: src/react/dnd/useReorderSources.ts:572 (useReorderSources)
- scenario: Render a non-draggable Panel with an explicit parentId into an imperatively registered container with reorder:true, then lock the panel using store.setLock(childId, { move: true }). The press handler sees the live lock and refuses to drag, but the shell's subscribed values can all stay equal so its previous touch-action:none remains. Unlocking can likewise leave an initially locked pane without touch claiming. The wrapper should update its touch policy with the permission.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx
- size: design
- cause: the touch policy reads a child lock without subscribing to it
- confidence: likely

## A block slot beneath a boxless grip is restyled as inline-block
- where: src/react/dnd/useReorderSources.ts:282 (bindGripDisplay)
- scenario: A custom element used as a reorder handle has display:contents and renders a shadow slot styled display:block with a text label. The slot already has a block box that can carry touch-action. The grip watcher treats every slot as boxless and adds its inline-block override, which can shrink a full-width label rail to its text. It should apply the touch policy to the slot's existing box.
- evidence: read
- severity: low
- size: line
- cause: slot tag name overrides computed display
- confidence: sure

## The external stack tab model can lose its selection while the scoped model retains it
- where: src/react/dnd/useStack.ts:120 (useStack)
- scenario: Render a stack with a 24px header inside a container initially 24px high, or temporarily shrink it to that height, and render its tab strip outside the layout scope as in the README. The layout still assigns the active tab a body placement of height zero and the scoped model identifies it as active. The external model calls shownChildren, which suppresses subpixel bodies for focus navigation, and reports no active tab despite the visible tab band. The two models should agree about which tab is selected.
- evidence: read
- severity: medium
- size: function
- cause: navigation eligibility is used as tab selection
- confidence: sure

## A custom grid drop callback gets a different main axis from its built-in resolver
- where: src/react/dnd/useDropIntentTarget.ts:1288 (useDropIntentTarget)
- scenario: Give an ordinary two-column row-flow grid a dropIntent callback with no explicit axis. At the top center of a cell, resolve({ split: true }) sees a horizontal row and returns a vertical split. The callback receives axis:'y', so using its reported axis to interpret that same top band treats it as an insertion band instead. The callback should get the inferred main axis its built-in resolver uses.
- evidence: read
- severity: medium
- size: function
- cause: a compatibility branch reports a fixed grid axis
- confidence: sure

## Wrapped flex drops skip to the next row inside the current row's item margins
- where: src/react/dnd/useDropIntentTarget.ts:798 (flowDropResolver)
- scenario: Use a wrapping row flex Zone with align-content:start and two 40px-tall items per line, each with margin-bottom:20px. With the pointer just below an item on the first line, inside that line's bottom margin and horizontally before its first item, the track ends at the item border box. The fallback inserts before the first item of the second line instead of using the first line's horizontal seam.
- evidence: read
- severity: medium
- size: function
- cause: cross-axis tracks use border boxes and ignore item margins
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 7 findings, files read: 5 -->
