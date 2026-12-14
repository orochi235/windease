## Clearing the keyboard step makes the seam's arrow keys stop moving it
- where: src/react/stories/AffordanceTuning.stories.tsx:117 (Tuning)
- scenario: Clear the step field, or type 0 despite the displayed minimum of 1, then focus a seam and press an arrow key. The number input's minimum only affects validity, and Number('') is 0. The story passes zero as the keyboard delta, so an otherwise movable seam stays put.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unvalidated number input
- confidence: sure

## Closing a focused pane contradicts the announcement story's focus claim
- where: src/react/stories/Announcements.stories.tsx:135 (LiveRegion)
- scenario: Focus Editor and click “close focused.” The control unregisters Editor, and the store runs its focus successor logic before destroying the node. The story says focus does not move for any of the three actions, but Editor cannot retain model focus after it is removed. The live region still serves a separate purpose by naming the pane that closed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: close described as preserving focus
- confidence: sure

## A negative hit pad can make the pointer handle disappear
- where: src/react/stories/AffordanceTuning.stories.tsx:106 (Tuning)
- scenario: Type -3 into the hit-pad field. The input's min attribute marks it invalid but the handler still applies it. The 4px gutter gets a calculated hit width of 4 + 2 × -3 = -2px, so the pointer no longer has the intended grip even though the demo still draws the gutter.
- evidence: read
- severity: low
- fix:
- size: line
- cause: invalid hit pad passed directly to renderer
- confidence: sure

## Selecting a collapse policy removes the focused select
- where: src/react/stories/CollapsePolicy.stories.tsx:151 (SidebarThatShuts)
- scenario: Tab to the policy select and change its value with the keyboard. The changed Provider key remounts the select along with the workspace, so focus is lost from the policy control and the next arrow press cannot select another policy.
- evidence: read
- severity: low
- fix:
- size: function
- cause: policy selector inside keyed workspace
- confidence: sure

## Adding rows eventually makes the content sizing story hide the rows it adds
- where: src/react/stories/ContentSizing.stories.tsx:68 (ContentSizedDock)
- scenario: Click “add a row to Palette 1” about 15 times with the pane unpinned. The dock has only 396px of usable main-axis space after padding and gaps. The measured Palette 1 plus Palettes 2 and 3 exceed that, so the default strip layout squeezes their heights and the palette's overflow:hidden clips the bottom rows. The button remains available and keeps adding inaccessible content.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded row control in a clipped, fixed-height dock
- confidence: sure

## Files read

src/react/stories/AcceptPolicy.stories.tsx
src/react/stories/AffordanceTuning.stories.tsx
src/react/stories/Announcements.stories.tsx
src/react/stories/CanvasHost.stories.tsx
src/react/stories/Channels.stories.tsx
src/react/stories/CollapsePolicy.stories.tsx
src/react/stories/ContentSizing.stories.tsx
src/react/stories/Controlled.stories.tsx
<!-- done: 5 findings, files read: 8 -->
