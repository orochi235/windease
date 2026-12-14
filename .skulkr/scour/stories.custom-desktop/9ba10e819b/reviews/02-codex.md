## Right-clicking a custom seam can start a destructive drag

- where: src/react/stories/CustomSeam.stories.tsx:122 (GripSeam.onPointerDown)
- scenario: Press the secondary mouse button over the Files–Editor seam, then move right while holding it. The handler captures that pointer, runs the same resize and bury logic as a primary press, and accepts the secondary button's release as confirmation. A right-click or right-button drag should leave the panes alone.
- evidence: read
- severity: medium
- fix: src/react/stories/CustomSeam.stories.tsx
- size: line
- cause: no mouse button check
- confidence: sure

## A second touch can move and arm the seam under the first finger

- where: src/react/stories/CustomSeam.stories.tsx:136 (GripSeam.onPointerMove)
- scenario: Hold a seam with one finger, then touch and move a second finger on that same grip. The second press cannot begin a gesture, but its move still updates the first finger's coordinate and dispatches a resize. Lifting the first finger can confirm a close armed by the second. Only the pointer that started the gesture should contribute deltas.
- evidence: read
- severity: medium
- fix: src/react/stories/CustomSeam.stories.tsx
- size: function
- cause: move coordinates have no pointer identity
- confidence: sure

## Keyboard resizing can block the next mouse drag on the same seam

- where: src/react/stories/CustomSeam.stories.tsx:123 (GripSeam.onPointerDown)
- scenario: Tab to a seam, press one arrow to resize without arming, then click and drag that seam. The separator keeps focus, so its blur handler does not cancel the keyboard gesture. Gesture.begin refuses the pointer press because the keyboard gesture is active. The mouse press should take over and start a pointer gesture.
- evidence: read
- severity: medium
- fix: src/react/stories/CustomSeam.stories.tsx
- size: function
- cause: keyboard and pointer share an active flag without a handoff
- confidence: sure

## A card can land back on the board in the Later lane

- where: src/react/stories/CustomStrategy.stories.tsx:56 (lanesStrategy.land)
- scenario: Drag the seeded Payroll card to Inbox, then drag it back to Board. Moving parents carries placement, so it still has lane 'later' and the landing hook skips it. The story promises that a card arriving from Inbox lands in Now.
- evidence: read
- severity: medium
- fix: src/react/stories/CustomStrategy.stories.tsx
- size: line
- cause: arrival treats carried placement as a destination lane
- confidence: sure

## A second structural drop can leave the new nested group blank

- where: src/react/stories/DeclarativeDrop.stories.tsx:143 (Shelf)
- scenario: Stack Alpha onto Bravo, then drag Charlie onto a cross-axis edge of the active pane inside the stack to split it. The nested Container enables that drop, and splitInto creates a kind 'group' inside the stack. Its chrome map only handles 'panel', so selecting the new group tab shows a blank body and neither split pane is reachable. Nested groups need the same recursive render path as top-level groups.
- evidence: read
- severity: high
- fix: src/react/stories/DeclarativeDrop.stories.tsx
- size: function
- cause: nested chrome handles leaves only
- confidence: sure

## Inactive stack tabs are unreachable from the keyboard

- where: src/react/stories/DeclarativeDrop.stories.tsx:83 (Tabs)
- scenario: Create a stack, then Tab to its selected tab. Every inactive tab has tabIndex -1, and ArrowLeft and ArrowRight have no handler. A keyboard user cannot select another pane from the tab strip.
- evidence: read
- severity: medium
- fix: src/react/stories/DeclarativeDrop.stories.tsx
- size: function
- cause: roving tab stop without keyboard navigation
- confidence: sure

## The custom resolver inserts at the wrong index when a stack withholds tabs

- where: src/react/stories/DeclarativeDrop.stories.tsx:63 (noStackOnSlivers)
- scenario: In Custom Drop Intent, stack Alpha onto Bravo so Alpha is the second stored tab and the only one drawn. Drag Sliver onto the insertion band immediately before the visible Alpha tab's pane. The resolver returns index 0 among measured rectangles, which is interpreted as index 0 in the stack and inserts before Bravo as well. The supplied visibleIndex mapping would insert immediately before Alpha while retaining Bravo's preceding position.
- evidence: read
- severity: low
- fix: src/react/stories/DeclarativeDrop.stories.tsx
- size: function
- cause: custom resolver returns drawn seam indices as store indices
- confidence: sure

## Removing the last imperative panel leaves a button that throws

- where: src/react/stories/DeclarativePlayground.stories.tsx:122 (MixedProvenance.onMutateImperative)
- scenario: Click “− last imperative” until imp-1 is removed, then click “setMeta(imp-1) (should stick)”. The control still invokes setMeta on the deleted node, and the store throws NodeNotFoundError. The action needs to be disabled when its target is gone or applied to a surviving imperative panel.
- evidence: read
- severity: medium
- fix: src/react/stories/DeclarativePlayground.stories.tsx
- size: function
- cause: a mutation button targets a removable hard-coded id
- confidence: sure

## Disabling minimization can strand an already minimized window

- where: src/react/stories/Desktop.stories.tsx:228 (behaviorConfig)
- scenario: In Behavior, minimize a window and then turn off the minimizable control. Its minimized placement survives the config update, but the strategy withdraws the restore affordance. In icon mode the remaining chrome is a div with no restore handler. Turning off minimization should leave existing minimized windows recoverable.
- evidence: read
- severity: medium
- fix: src/react/stories/Desktop.stories.tsx
- size: function
- cause: changing control availability leaves minimized placement in effect
- confidence: sure

## Switching minimize modes resets the desktop instead of changing how its windows are minimized

- where: src/react/stories/Desktop.stories.tsx:54 (useDesktopStore)
- scenario: In Shade, roll up a window and switch the minimize radio to icon. The memo rebuilds the store because minimize changed, so the window returns to full size and any stacking changes are lost. The radio should apply the new minimization presentation to the current windows.
- evidence: read
- severity: medium
- fix: src/react/stories/Desktop.stories.tsx
- size: function
- cause: presentation argument is a store construction dependency
- confidence: sure

## The Fit demo pans or zooms while the browser also handles the same wheel event

- where: src/react/stories/Desktop.stories.tsx:586 (FitDesktop.onWheel)
- scenario: In pan mode, use Ctrl-wheel or a trackpad pinch over the desktop. The story updates the desktop scale but leaves the browser's default zoom available. Ordinary wheel panning can likewise scroll the surrounding story page. A wheel gesture consumed by the desktop should move or zoom that desktop alone.
- evidence: read
- severity: medium
- fix: src/react/stories/Desktop.stories.tsx
- size: function
- cause: desktop wheel handler never cancels the native action
- confidence: sure

## A line-mode mouse wheel barely pans or zooms the Fit demo

- where: src/react/stories/Desktop.stories.tsx:591 (FitDesktop.onWheel)
- scenario: Use a mouse and browser that deliver wheel deltas in lines, for example three lines per notch. Each notch pans by three CSS pixels, or zooms by about 1.5 percent with Ctrl held, because the story applies the raw number directly. It should convert the event's units before applying the pixel-based view math.
- evidence: read
- severity: medium
- fix: src/react/stories/Desktop.stories.tsx
- size: function
- cause: deltaMode is ignored
- confidence: sure

## Pointer-anchored zoom measures from the outside of the frame border

- where: src/react/stories/Desktop.stories.tsx:590 (FitDesktop.onWheel)
- scenario: Hold the pointer over a fixed detail and zoom several notches in pan mode. The zoom calculation treats the outer border corner as the origin, but the positioned desktop starts inside the frame's 1px border. The detail drifts by the border offset multiplied by the accumulated change in scale, instead of staying under the pointer.
- evidence: read
- severity: low
- fix: src/react/stories/Desktop.stories.tsx
- size: line
- cause: frame border is included in the zoom anchor
- confidence: sure

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 13 findings, files read: 5 -->
