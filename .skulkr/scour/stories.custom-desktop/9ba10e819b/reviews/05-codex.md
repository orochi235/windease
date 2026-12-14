## Enter commits a destructive pointer drag before the pointer is released
- where: src/react/stories/CustomSeam.stories.tsx:152 (GripSeam)
- scenario: Hold the Files–Editor grip with the mouse and push right until Editor arms. With the button still down and the grip focused, press Enter. Editor is destroyed immediately, although the pointer gesture is supposed to wait for release and still allow Escape to cancel the close.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: keyboard commit accepts pointer gestures
- confidence: sure

## Canceling a custom seam drag leaves the pointer captured
- where: src/react/stories/CustomSeam.stories.tsx:100 (GripSeam)
- scenario: Drag a grip and press Escape while holding the mouse button. The gesture ends and removes its listeners, but the grip retains pointer capture and continues receiving the pointer's events until the button is released. Cancellation should relinquish capture immediately.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: gesture cleanup drops the pointer ID without releasing capture
- confidence: sure

## The destroy-locked Terminal's seam can still arm
- where: src/react/stories/CustomSeam.stories.tsx:241 (BuryWithUseGesture)
- scenario: Start with all three panes and press Left repeatedly on the Editor–Terminal grip. It reaches Editor's floor and arms Editor for destruction. The story says that grip never arms, but Terminal's lock only prevents arming toward Terminal.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: help text treats a directional lock as a seam-wide lock
- confidence: sure

## Reordering a board card can stop at a row in the other lane
- where: src/react/stories/CustomStrategy.stories.tsx:179 (PlacementKeys)
- scenario: Append invoice and refund to the board, flip payroll and taxes to Now, and flip invoice and refund to Later. Drag invoice to the lower half of refund. The default vertical midpoint scan encounters taxes in Now's third row before it reaches refund in Later's second row, so invoice stays above refund instead of landing below it.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: two-lane layout uses a single ordered midpoint scan
- confidence: sure

## Stack tabs have no accessible association with their pane content
- where: src/react/stories/DeclarativeDrop.stories.tsx:118 (Tabs)
- scenario: Stack Alpha and Bravo and select Alpha with a screen reader. Alpha is exposed as a selected tab, but it has no aria-controls target and its content is exposed as an ordinary group with no tabpanel or label relationship. The selected tab should identify the content it controls.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: tab semantics stop at the buttons
- confidence: sure

## The mixed-provenance shelf reverts drag reordering of JSX panels
- where: src/react/stories/DeclarativePlayground.stories.tsx:63 (MixedProvenance)
- scenario: Use a draggable JSX panel to drop jsx-c ahead of jsx-a in the only registered target, the root zone. The drop can commit the changed order, but the preset's default sibling reconcile restores the declared JSX order because the zone never opts into preserving store order.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: draggable JSX children use declaration-order reconciliation
- confidence: sure

## Keyboard Nav exposes pane positions as names instead of their visible titles
- where: src/react/stories/DeclarativePlayground.stories.tsx:207 (KeyboardNav)
- scenario: Tab into Alpha or use an arrow to focus Bravo with a screen reader. The wrapper's accessible name is a generated sibling label such as “panel 1” because the story supplies visual title props but no meta.title. Reordering changes those labels even though the visible pane titles stay with the same panes.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: visible titles are omitted from node metadata
- confidence: sure

## Changing the Raise Policy control keeps the original store policy
- where: src/react/stories/Desktop.stories.tsx:469 (RaiseDesktop)
- scenario: Open Raise Policy with focus selected, then switch the live control to click. The focus adapter unmounts, and clicking a lower window no longer raises it. The provider still holds the initial store with raise set to focus, so the click handler is absent even though the story now advertises click-to-raise.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: provider retains the initial store while the story replaces its store prop
- confidence: sure

## Icon minimize and restore drop keyboard focus
- where: src/react/stories/Desktop.stories.tsx:126 (DesktopZone)
- scenario: Tab to a window's Minimize button in IconMinimize and press Enter. The focused button unmounts and the new restore button receives no focus, so the user cannot press Enter again to restore that window. Restoring by keyboard unmounts the focused icon button in the same way.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: conditional chrome replaces the focused control without a focus handoff
- confidence: sure

## The Fit desktop's advertised pinch zoom only handles wheel events
- where: src/react/stories/Desktop.stories.tsx:591 (FitDesktop)
- scenario: Select Pan on a touchscreen and pinch the desktop with two fingers. The browser handles the touch gesture itself and the desktop's view stays at the same scale. The wheel handler can handle a trackpad pinch delivered as Ctrl-wheel, but the story's instruction simply says a pinch zooms the desktop.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: pinch instructions omit the wheel-event requirement
- confidence: sure

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 10 findings, files read: 5 -->
