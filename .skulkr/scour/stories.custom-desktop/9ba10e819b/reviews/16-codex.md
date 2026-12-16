## Reordering a board card shows both its full chrome and its drag ghost
- where: src/react/stories/CustomStrategy.stories.tsx:55 (lanesStrategy.layout)
- scenario: Drag Taxes above Payroll and hold. The custom layout honors the proposed reorder, but it leaves its result unmarked. Container keeps rendering Taxes' real card and button in the new slot while DragProvider also renders Taxes under the cursor. A layout that honored the preview should mark isPreview so Container suppresses the source chrome until the drag ends.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing preview result flag
- confidence: sure

## A custom seam can close Editor after the adjacent seam moves it off its floor
- where: src/react/stories/CustomSeam.stories.tsx:174 (GripSeam)
- scenario: Hold the Files–Editor seam to the right until Editor arms. Keep the mouse still and use a second touch on the Editor–Terminal seam, or Tab to that seam and press Right, to widen Editor again. Release the original pointer without moving it. The release sampler skips zero delta, so the stale armed candidate survives and commitBury unregisters Editor even though it is no longer being pushed against its minimum. Release should revalidate the armed direction against the current seam bounds.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: armed target survives a change to the seam bounds
- confidence: sure

## Quick release can miss a custom seam's destroy threshold
- where: src/react/stories/CustomSeam.stories.tsx:132 (GripSeam)
- scenario: Move the Files–Editor seam 156px right, then release at 186px right before the first move's bounds commit in React. The strip consumes 156px immediately and needs only 4px more to reach Editor's floor. The release sample still uses the original 160px remaining travel for its 30px delta and records no overshoot. The resulting 26px past the floor should exceed the 24px threshold and close Editor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release sampling reuses prior render geometry
- confidence: likely

## Desktop counter buttons expose a number as their entire accessible name
- where: src/react/stories/Desktop.stories.tsx:454 (RaiseWindow)
- scenario: Tab through Raise Policy with a screen reader. Each button begins with the name “0,” which provides neither its action nor its window, and pressing it changes that name to “1.” Each control should retain an action name that identifies its window while presenting the current count.
- evidence: read
- severity: low
- fix:
- size: line
- cause: counter value doubles as the button label
- confidence: sure

## Clipped desktop windows still put invisible controls in the Tab order
- where: src/react/stories/Desktop.stories.tsx:354 (BehaviorZone)
- scenario: Switch Behavior to clip with clamp set to none, then Tab through the desktop. The initial win-3 is entirely left of the frame at x=-300 with width 200. The strategy still emits its move, resize, and minimize affordances, and the story renders them with the default tab stops. The scroller clips the window visually, but Tab still lands on its invisible handles and button. Fully clipped windows should contribute no sequential focus stops until brought back into view.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clipping affects painting but leaves controls focusable
- confidence: sure

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 5 findings, files read: 5 -->
