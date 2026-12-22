## Element-frame DOM reads live outside the adapter boundary
- where: src/element-frame.ts:96 (elementFrame)
- scenario: The drag controller measures a registered target and this module reads its bounding client rect, client dimensions, scroll and computed styles directly. The audit's core boundary places these reads under src/react/ or in a *-dom.ts adapter. The same file reads DOM bounds in screenBox and walks computed styles in holdingAncestors.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts, src/react/workspace-measure.ts, src/react/focus/placement-scroll.ts, src/react/dnd/overlayMount.ts, src/react/element-frame.test.ts
- size: design
- cause: DOM adapter lives at a core path
- confidence: sure

## Rotated scrollports get the wrong client bounds
- where: src/element-frame.ts:82 (clientBox)
- scenario: Rotate a 200-by-100 border box 90 degrees clockwise and give it a 20px left border only. The client bounds should span all 100 screen pixels across and begin 20px below the top. clientBox instead applies clientLeft as a horizontal inset and shrinks the horizontal extent. DragController uses this rectangle to clip drop targets, so it can discard an exposed part of a target.
- evidence: read
- severity: medium
- fix: src/react/element-frame.test.ts
- size: function
- cause: client bounds discard the affine transform
- confidence: sure

## Collapse projection leaves a stale active tab in place during unsplit
- where: src/collapse.ts:212 (projectCollapseNodes)
- scenario: In a stack showing a stale activeId after a prior tab was unregistered with no fallback, put an autoUnsplit group first. Move one of its two children away, leaving an empty tray as survivor. The stack's renameChild detects the stale ID and names the promoted tray as active. The projected config keeps the stale ID because it picks any non-null activeId before checking the effective default. A collapse policy that opens the tray when the parent's activeId names it therefore gives a different extent in the projection and after the move.
- evidence: read
- severity: medium
- size: function
- cause: projection and slot replacement use different active-tab rules
- confidence: sure

## Collapse projection retains the vanished group's ID in recent tab history
- where: src/collapse.ts:230 (projectCollapseNodes)
- scenario: In a stack with fallback recent, select an autoUnsplit group and then another tab so recentIds contains the group. Move one of the group's two children away, leaving an empty tray. A collapse policy that reads the tray's parent through getNode and gives its most recently shown tray an extent sees the vanished group's ID in the projection. On commit captureSlot.transfer rewrites that history entry to the tray's ID, changing the extent.
- evidence: read
- severity: low
- size: function
- cause: replacement projection omits recentIds transfer
- confidence: sure

## Promoting a cascaded desktop window projects no coordinates
- where: src/drop-departure.ts:75 (projectPromotion)
- scenario: In a measured desktop container, give an autoUnsplit group a preferred size and let the desktop cascade it without explicit x or y. Move away one of its two children. The projection copies the group's placement without x or y, while captureSlot.transfer uses the desktop float hook to write the old rendered coordinates to the survivor. A collapse policy reading the projected placement of an empty survivor can answer differently than it does after commit.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts, src/tear.ts
- size: design
- cause: promotion projection omits float placement transfer
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts
src/element-frame.ts

<!-- done: 5 findings, files read: 7 -->
