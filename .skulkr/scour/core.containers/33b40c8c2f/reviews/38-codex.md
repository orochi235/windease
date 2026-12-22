## Projected collapse skips the strategy's slot replacement configuration
- where: src/collapse.ts:204 (projectCollapseNodes)
- scenario: A custom parent strategy uses renameChild to transfer a config field naming a child. An auto-unsplit promotes an empty tray, and the collapse policy uses that field to decide whether to open the tray. The projection leaves the field pointing to the removed group because it only transfers stack selection and zoom. The committed unsplit calls the strategy's renameChild through captureSlot and updates the field to the tray, changing the collapse answer.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts
- size: design
- cause: hard-coded replacement config projection
- confidence: sure

## Projected collapse can keep a stale active tab after a promotion
- where: src/collapse.ts:210 (projectCollapseNodes)
- scenario: A stack has activeId left over from a previously removed tab, which is allowed when fallback is unset. Its first visible tab is an auto-unsplit group. Dragging a pane out promotes the group's empty tray. The real stack renameChild detects that the saved id is absent, treats the group as the default tab, and writes the tray's id to activeId. The projection takes the stale id as authoritative, so a policy that opens the tray when it is named active sees the wrong config.
- evidence: read
- severity: medium
- size: function
- cause: configured tab accepted without checking membership
- confidence: sure

## Projected unsplit rewrites float sizing even when the commit has no float context
- where: src/drop-departure.ts:78 (projectPromotion)
- scenario: Restore a snapshot containing a floated auto-unsplit group under a desktop and use the store headlessly without a host or a float operation on the restored store. Removing one pane leaves a survivor. The built-in desktop strategy lets the projection rewrite the survivor's preferredSize and float size record from the group. The commit's captureRow gets no floatContext, so prepareFloatSlot does not run and the survivor keeps its own preferredSize.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts, src/tear.ts
- size: design
- cause: different float context requirements
- confidence: sure

## A published departure projection uses the grandparent's live lifecycle
- where: src/drop-departure.ts:71 (projectPromotion)
- scenario: While a throttled store still publishes a visible grandparent, group, and two children, unregister the grandparent and ask for a projected departure in the published tree before the next publication. projectPromotion uses the published state for the survivor but reads the destroyed live machine for the grandparent. It suppresses promotion even though the supplied view still shows a valid destination for the survivor.
- evidence: read
- severity: low
- size: line
- cause: lifecycle read bypasses the supplied view
- confidence: sure

## Rotated client bounds clip against the wrong edges
- where: src/element-frame.ts:82 (clientBox)
- scenario: Rotate a scroll container 90 degrees with a vertical scrollbar. Its scrollbar occupies horizontal screen space after rotation. clientBox applies clientWidth to the screen x axis and clientHeight to the screen y axis, so it instead shortens the wrong dimension. DragController uses this rectangle to clip drop targets, which can refuse a drop over visible content or accept one over the scrollbar.
- evidence: read
- severity: medium
- size: function
- cause: client bounds ignore the transform matrix
- confidence: sure

## A wrapped inline inside a 45-degree frame gets inflated layout bounds
- where: src/element-frame.ts:175 (elementFrame.rectOf)
- scenario: Measure an inline label that wraps across lines inside a rotated container. At 45 degrees, fragmentBoxSize cannot recover each fragment's aspect from its square screen bounds. The fallback inverse-transforms those bounding squares, making each fragment roughly the sum of its original width and height on both layout axes. A line of text therefore gains a large fictitious height in the measured layout rectangle.
- evidence: read
- severity: low
- size: design
- cause: inverse transform applied to flattened fragment bounds
- confidence: sure

## Element measurement and ancestor traversal perform DOM reads outside an adapter file
- where: src/element-frame.ts:96 (elementFrame)
- scenario: A headless host using the core entry point reaches the exported elementFrame, which reads getBoundingClientRect and client and scroll metrics directly. The same module's holdingAncestors reads computed styles. These browser measurements are implemented in element-frame.ts outside the React and *-dom.ts adapter boundary specified for this audit.
- evidence: read
- severity: low
- fix: src/view-dom.ts, src/index.ts
- size: design
- cause: browser measurement implemented outside the DOM adapter
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts
src/element-frame.ts

<!-- done: 7 findings, files read: 7 -->
