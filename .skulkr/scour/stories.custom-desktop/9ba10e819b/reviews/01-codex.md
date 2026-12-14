## The custom seam accepts motion from a second pointer
- where: src/react/stories/CustomSeam.stories.tsx:136 (GripSeam.onPointerMove)
- scenario: Hold the seam with one finger and move another finger that started on the same grip. Its move uses the first finger's last X coordinate, so it can jump the seam or arm a close that releasing the first finger commits. Only motion from the pointer that began the gesture should count.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no pointer identity check for movement
- confidence: sure

## The imperative metadata button throws after its target is removed
- where: src/react/stories/DeclarativePlayground.stories.tsx:121 (MixedProvenance)
- scenario: Click “− last imperative” twice from the initial state, then click “setMeta(imp-1) (should stick)”. The control still calls setMeta on imp-1, which has been unregistered, and the store throws. The control should be unavailable when that node is absent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: metadata control assumes its node still exists
- confidence: sure

## Inactive tabs cannot be selected from the keyboard
- where: src/react/stories/DeclarativeDrop.stories.tsx:95 (Tabs)
- scenario: Stack Alpha and Bravo, then use Tab to focus the selected tab. The other tab is excluded from sequential focus, and arrow keys have no handler to reach or activate it, leaving its pane inaccessible by keyboard. The tab strip should support keyboard selection of either pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: roving tab index without keyboard navigation
- confidence: sure

## An unfinished keyboard resize blocks the next pointer drag
- where: src/react/stories/CustomSeam.stories.tsx:123 (GripSeam.onPointerDown)
- scenario: Focus a grip with Tab, tap Right once to resize, then press and drag that same grip. The keyboard gesture is still active and the grip retains focus, so begin() refuses the press and no pointer movement is tracked. The pointer press should start a drag without requiring Escape or a click elsewhere first.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer start cannot replace the keyboard gesture
- confidence: sure

## A card returning to the board can land in Later despite the stated Now rule
- where: src/react/stories/CustomStrategy.stories.tsx:58 (lanesStrategy.land)
- scenario: Drag Payroll from Later to the inbox, then drag it back to the board. The move carries its existing lane and land only fills in a missing lane, so Payroll returns to Later. The story says cards arriving from the inbox land in Now.
- evidence: read
- severity: low
- fix:
- size: line
- cause: arrival initializes only missing lane values
- confidence: sure

## A second drop can create a nested group whose panes disappear
- where: src/react/stories/DeclarativeDrop.stories.tsx:182 (Shelf.renderNested)
- scenario: Split Alpha and Bravo, then drag Charlie onto the middle of either pane inside that split. The new stack is a group child of the split, whose Container uses chrome with only a panel handler. The stack and both panes render blank instead of showing the new tabs and active pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nested chrome handles leaves only
- confidence: sure

## Stack bodies start one tab band too low
- where: src/react/stories/DeclarativeDrop.stories.tsx:179 (Shelf.renderNested)
- scenario: Stack two panes. The tab row takes 26px in normal flow before the full-height Container, and the stack strategy then reserves its own 26px band inside that Container. The active pane starts 52px below the top, leaving an extra gap and extending below the group's allocated bounds. The tab strip and the strategy band should occupy the same space.
- evidence: read
- severity: medium
- fix: src/react/stories/declarative-drop.css
- size: line
- cause: tab row pushes down the full-height layout box
- confidence: sure

## The custom resolver inserts beside the wrong tab when other tabs are withheld
- where: src/react/stories/DeclarativeDrop.stories.tsx:63 (noStackOnSlivers)
- scenario: In Custom Drop Intent, stack Alpha onto Bravo so Alpha is the second tab and the one shown. Drag Sliver onto the trailing insertion band of Alpha inside the stack. The resolver returns 1, counting only the drawn pane, so Sliver inserts before Alpha in the stored tab order. The trailing seam should map to 2, after Alpha.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raw drawn seam returned without visibleIndex conversion
- confidence: sure

## The drop story describes a preset Panel example while mounting store-owned panes
- where: src/react/stories/DeclarativeDrop.stories.tsx:244 (DropIntent)
- scenario: Follow the story's description to reproduce the shelf with JSX Panel children. The actual shelf passes no Panel children and uses store registration and renderImperative so its panes can be reparented into groups made by the store. The example should identify that ownership setup.
- evidence: read
- severity: low
- fix:
- size: line
- cause: description predates the imperative pane setup
- confidence: sure

## Panning and zooming the desktop also trigger browser wheel actions
- where: src/react/stories/Desktop.stories.tsx:586 (FitDesktop.onWheel)
- scenario: In pan mode, wheel over the desktop on a scrollable story page or use Ctrl-wheel in a browser that zooms the page. The handler updates the desktop transform while the same event can also scroll or zoom the page. The gesture should be consumed inside the pan frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wheel handler leaves the browser default enabled
- confidence: sure

## Desktop pan treats line and page wheel deltas as pixels
- where: src/react/stories/Desktop.stories.tsx:591 (FitDesktop.onWheel)
- scenario: In pan mode, use a wheel that emits DOM_DELTA_LINE events, such as a mouse wheel in Firefox. A three-line event pans three pixels and yields a much smaller zoom step than the equivalent pixel-mode event. The desktop should convert the wheel delta to pixels before applying it to the view.
- evidence: read
- severity: low
- fix:
- size: function
- cause: wheel deltaMode ignored
- confidence: sure

## The custom seam starts resizing on a secondary mouse press
- where: src/react/stories/CustomSeam.stories.tsx:122 (GripSeam.onPointerDown)
- scenario: Right-drag a grip and release. The story captures the secondary-button pointer, applies its movement and can commit a destruction on release. Resizing and closing should require a primary-button press.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pointer start accepts every mouse button
- confidence: sure

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 12 findings, files read: 5 -->
