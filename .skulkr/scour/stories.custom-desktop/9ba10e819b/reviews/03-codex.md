## A second touch can move or arm a seam owned by the first touch
- where: src/react/stories/CustomSeam.stories.tsx:136 (GripSeam)
- scenario: Hold a seam with one finger, then place and move another finger on the same grip. The second press cannot begin a gesture, but its move still uses and overwrites the first finger’s last coordinate. Lifting the first finger can then close a pane armed by the second.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Pointer identity is checked on release only
- confidence: sure

## The custom seam announces the wrong separator orientation
- where: src/react/stories/CustomSeam.stories.tsx:171 (GripSeam)
- scenario: Tab to the divider between Files and Editor with a screen reader. The vertical line splitting two side-by-side panes is exposed as a horizontal separator, although its keyboard operation is Left and Right.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Hard-coded orientation follows the movement axis
- confidence: sure

## Returning a card to the board can contradict the advertised landing lane
- where: src/react/stories/CustomStrategy.stories.tsx:58 (lanesStrategy.land)
- scenario: Drag payroll from the later column to the inbox, then back to the board. The store carries its lane across both moves and the land hook skips cards with a lane, so payroll lands in later despite the story saying that cards dragged in from the inbox land in now.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Landing initializes only missing lanes
- confidence: sure

## A second structural drop can hide the panes it groups
- where: src/react/stories/DeclarativeDrop.stories.tsx:143 (Shelf)
- scenario: Split Alpha onto Bravo, then drop Charlie in the middle of a pane inside that split to stack them. The nested Container accepts the structural drop, but its chrome handles only panel nodes. The new group gets a layout slot with no visible panes or tabs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Group rendering is wired only at the shelf root
- confidence: sure

## Keyboard users cannot switch to an inactive tab
- where: src/react/stories/DeclarativeDrop.stories.tsx:94 (Tabs)
- scenario: Stack Alpha and Bravo, then Tab to the selected tab. Left and Right do nothing and Tab leaves the strip, so the inactive pane cannot be selected using the keyboard.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Roving tab index without tab navigation
- confidence: sure

## The imperative mutation control throws after removing both original imperative panels
- where: src/react/stories/DeclarativePlayground.stories.tsx:122 (MixedProvenance)
- scenario: Click “− last imperative” twice, then click “setMeta(imp-1) (should stick)”. The control is still enabled and targets the removed imp-1, so setMeta throws NodeNotFoundError.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Mutation control assumes its seed node still exists
- confidence: sure

## The promoted Panel restores declared order after a keyboard reorder
- where: src/react/stories/DeclarativePlayground.stories.tsx:204 (KeyboardNav)
- scenario: Focus Delta in the right column and press Shift+Down toward Echo. The store reorders the children, but the promoted Panel reconciles them in their original JSX order. The story’s documented pane move only persists in the left column.
- evidence: read
- severity: medium
- fix: src/react/presets.tsx
- size: design
- cause: The right column has no way to opt into store order as the left Zone does
- confidence: sure

## A keyboard move between columns can make the moved pane disappear
- where: src/react/stories/DeclarativePlayground.stories.tsx:204 (KeyboardNav)
- scenario: Focus a pane in the left column and press Shift+Right toward a pane in the right column. The store reparents it into the promoted Panel, but its JSX stays under the left Zone and the right Panel renders only its own JSX children. The moved pane occupies a slot without visible chrome and can retain store focus without a visible caret.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: Cross-column moves are permitted without a renderer at the destination
- confidence: likely

## The drop story describes preset Panels that it deliberately does not mount
- where: src/react/stories/DeclarativeDrop.stories.tsx:244 (DropIntent)
- scenario: Follow the displayed explanation and recreate the shelf using JSX-owned Panel children. This differs from the working example, which registers store-owned panes because the drag can move them into a newly created group and their original preset parent cannot render them there.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Explanatory text describes different node ownership
- confidence: sure

## Dropping a fitted pane onto the desktop makes its content disappear
- where: src/react/stories/Desktop.stories.tsx:610 (FitDesktop)
- scenario: Drag pane-1 out of Panes and release it over empty desktop inside the frame. The outer Container is an enabled drop target and accepts the pane, but FIT_CHROME has no handler for its kind. The pane leaves the strip and can no longer be grabbed from the desktop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: The outer target accepts children its chrome cannot render
- confidence: sure

## Turning off minimizable removes the only way to restore minimized windows
- where: src/react/stories/Desktop.stories.tsx:228 (behaviorConfig)
- scenario: Minimize a window in Behavior, then turn off minimizable in story controls. The window still has minimized placement, but the strategy removes its restore affordance and the story supplies no fallback. Re-enabling minimizable is required just to recover the current window.
- evidence: read
- severity: low
- fix:
- size: function
- cause: The control is removed without reconciling existing minimized windows
- confidence: sure

## Panning the fitted desktop leaves the same wheel gesture to the browser
- where: src/react/stories/Desktop.stories.tsx:586 (FitDesktop)
- scenario: Switch Fit to pan mode and wheel over the frame on a scrollable story page. The desktop pans and the page can scroll with it. Ctrl-wheel also leaves browser zoom eligible while the story zooms the desktop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Wheel handler updates the view without consuming the native gesture
- confidence: sure

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 12 findings, files read: 5 -->
